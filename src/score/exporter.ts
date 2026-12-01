/**
 * Export of a rewritten score as MusicXML or MIDI.
 *
 * MusicXML export patches the original document instead of writing a new one.
 * Only the notes a rewrite touched change, so the clefs, key and time
 * signatures, slurs, dynamics, beams and layout of the original survive. Each
 * rewritten chord also gets a <words> direction with a few words per move
 * ("roll", "L.H. takes E4"); the full reasons stay in the app.
 *
 * What each move does to the XML:
 * - hand-off: hands follow voices (see musicXmlModel.ts), so the note moves
 *   into a voice of its own on the other hand's staff. That voice is a new
 *   voice number used only for handed-off notes, so its home staff is the
 *   receiving hand's. The new note is written just before the chord it left,
 *   followed by a <backup> of its length, so it sounds at the same time. Its
 *   old place becomes a hidden rest when it was alone there. In a one-staff
 *   score there is no other staff, so the note stays.
 * - drop-double, omit: the note is removed. A note that is alone at its place
 *   in a voice becomes a rest of the same length so the voice keeps its timing.
 *   If it led a chord, the next chord note takes over.
 * - octave-shift: the <octave> of the note changes.
 * - roll: every note left in the chord gets <arpeggiate/> inside <notations>.
 *   A bass-first spread (take the lowest note early) gets no sign, only its
 *   direction.
 * - release-held: the held note, struck in an earlier chord, is written
 *   shorter: it ends where the finger lets go. A hidden rest of the same
 *   length as what was cut keeps its voice in time, a tied note is cut along
 *   its whole tie, and a note that shares its chord moves to a voice of its own
 *   to be shortened. A sustain-pedal mark starts where the finger lets go
 *   (before the chord that is struck) and stops where the note used to end.
 *   Playback and MIDI keep the note's full length, which is what the pedal does.
 *   A release with `hand` (the left hand letting go of its bass to take a note
 *   from under the right hand's held melody) shortens that hand's note; the
 *   pedal goes down where the right-hand chord was struck, even when all its
 *   notes moved to the left hand.
 *
 * A tied note is edited along its whole tie.
 *
 * Browser APIs: DOMParser and XMLSerializer (jsdom provides both in tests).
 * The result is a string (MusicXML) or an ArrayBuffer (MIDI).
 */

import { Midi } from '@tonejs/midi';
import { performedNotes } from '../engine/performance.ts';
import { barStartBeats, DEFAULT_BPM } from '../engine/timing.ts';
import type {
  Hand,
  MidiPitch,
  Note,
  RewrittenChord,
  RewriteMove,
  RewriteResult,
  ScoreTiming,
} from '../engine/types.ts';
import { barName, moveLabel, spellingForFifths } from '../engine/describe.ts';
import { LEFT_HAND_TRACK_NAME, RIGHT_HAND_TRACK_NAME } from './midiParser.ts';
import { momentKey, readScoreModel, type SourceNote } from './musicXmlModel.ts';
import { child, childText, elementChildren, nextElement, parseXml, previousElement } from './xml.ts';

/** Thrown when a rewrite does not fit the score it is applied to. */
export class ExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExportError';
  }
}

// ---------------------------------------------------------------------------
// MusicXML
// ---------------------------------------------------------------------------

/** A note of the chord being edited, with the pitch it has after the moves so far. */
type Member = { source: SourceNote; pitch: MidiPitch };

const NOTE_CHILDREN_AFTER_STAFF = ['beam', 'notations', 'lyric', 'play'];
const NOTE_CHILDREN_AFTER_NOTATIONS = ['lyric', 'play'];
/** What stays when a note becomes a rest. */
const REST_KEEPS = ['duration', 'voice', 'type', 'dot', 'time-modification', 'staff'];

function isWhitespaceText(node: Node | null): node is Text {
  return node !== null && node.nodeType === 3 && /^\s*$/.test(node.nodeValue ?? '');
}

/** Inserts `el` before `ref`, copying the whitespace in front of `ref` so the file stays readable. */
function insertBeforeKeepingIndent(el: Node, ref: Node): void {
  const parent = ref.parentNode!;
  const doc = ref.ownerDocument!;
  const indent = isWhitespaceText(ref.previousSibling) ? ref.previousSibling.nodeValue! : null;
  parent.insertBefore(el, ref);
  if (indent !== null) parent.insertBefore(doc.createTextNode(indent), ref);
}

/**
 * Appends `el` to `parent` as its last element, on its own line when the
 * parent's children are laid out one per line.
 */
function appendChildKeepingIndent(parent: Element, el: Node): void {
  const closing = parent.lastChild;
  if (!isWhitespaceText(closing)) {
    parent.appendChild(el);
    return;
  }
  const lastElement = elementChildren(parent).pop();
  const indent = lastElement && isWhitespaceText(lastElement.previousSibling) ? lastElement.previousSibling.nodeValue : null;
  if (indent !== null) parent.insertBefore(parent.ownerDocument!.createTextNode(indent), closing);
  parent.insertBefore(el, closing);
}

function removeWithIndent(node: Node): void {
  const parent = node.parentNode!;
  if (isWhitespaceText(node.previousSibling)) parent.removeChild(node.previousSibling);
  parent.removeChild(node);
}

/** Puts a new child into a <note> before the first child named in `before`, else last. */
function addNoteChild(note: Element, el: Element, before: string[]): void {
  const ref = elementChildren(note).find(c => before.includes(c.tagName));
  if (ref) insertBeforeKeepingIndent(el, ref);
  else appendChildKeepingIndent(note, el);
}

function createElement(doc: Document, name: string, text?: string): Element {
  const el = doc.createElement(name);
  if (text !== undefined) el.textContent = text;
  return el;
}

function setStaff(note: Element, staff: number): void {
  const existing = child(note, 'staff');
  if (existing) existing.textContent = String(staff);
  else addNoteChild(note, createElement(note.ownerDocument!, 'staff', String(staff)), NOTE_CHILDREN_AFTER_STAFF);
}

/** Children a handed-off note leaves behind: they belong to the line it came from. */
const HANDED_OFF_DROPS = ['chord', 'beam', 'stem', 'lyric'];

/**
 * Moves one `<note>` into `voice` on `staff` at the same time position.
 * A copy goes right before the chord the note belongs to, followed by a
 * <backup> of its length; the original leaves its chord, or becomes a hidden
 * rest when it was alone.
 */
function moveToVoice(note: Element, voice: string, staff: number): void {
  const doc = note.ownerDocument!;
  const copy = voiceCopy(note, voice, staff);

  const duration = child(note, 'duration')?.textContent?.trim() ?? '0';
  const backup = createElement(doc, 'backup');
  backup.appendChild(createElement(doc, 'duration', duration));
  const lead = chordLead(note);
  insertBeforeKeepingIndent(copy, lead);
  insertBeforeKeepingIndent(backup, lead);

  const following = nextElement(note);
  const alone = child(note, 'chord') === null && !(following && following.tagName === 'note' && child(following, 'chord'));
  if (alone) {
    toRest(note);
    note.setAttribute('print-object', 'no');
  } else {
    removeNote(note);
  }
}

/**
 * A copy of a `<note>` for a voice of its own on `staff`, without what belongs
 * to the line it came from (chord flag, beam, stem, lyric, tuplet bracket).
 * Ties and slurs stay, since they can join voices. The copy is not inserted.
 */
function voiceCopy(note: Element, voice: string, staff: number): Element {
  const doc = note.ownerDocument!;
  const copy = note.cloneNode(true) as Element;
  for (const c of elementChildren(copy)) {
    if (HANDED_OFF_DROPS.includes(c.tagName)) removeWithIndent(c);
  }
  const notations = child(copy, 'notations');
  if (notations) {
    for (const c of elementChildren(notations)) if (c.tagName === 'tuplet') removeWithIndent(c);
    if (elementChildren(notations).length === 0) removeWithIndent(notations);
  }
  const voiceEl = child(copy, 'voice');
  if (voiceEl) voiceEl.textContent = voice;
  else addNoteChild(copy, createElement(doc, 'voice', voice), ['type', 'dot', 'accidental', 'time-modification', 'stem', 'notehead', 'staff', ...NOTE_CHILDREN_AFTER_STAFF]);
  setStaff(copy, staff);
  return copy;
}

/** Voice numbers for notes handed to each hand: numbers the score does not use yet. */
function handOffVoices(doc: Document): Record<Hand, string> {
  const used = Array.from(doc.getElementsByTagName('voice')).map(v => Number(v.textContent?.trim()));
  const top = Math.max(0, ...used.filter(v => Number.isInteger(v)));
  return { right: String(top + 1), left: String(top + 2) };
}

function shiftOctave(note: Element, semitones: number): void {
  if (semitones % 12 !== 0) throw new ExportError(`Cannot shift a note by ${semitones} semitones: only whole octaves are supported.`);
  const octave = child(child(note, 'pitch') ?? note, 'octave');
  if (!octave) throw new ExportError('A note to shift has no octave.');
  octave.textContent = String(Number(octave.textContent) + semitones / 12);
}

function addArpeggiate(note: Element): void {
  const doc = note.ownerDocument!;
  let notations = child(note, 'notations');
  if (!notations) {
    notations = createElement(doc, 'notations');
    addNoteChild(note, notations, NOTE_CHILDREN_AFTER_NOTATIONS);
  }
  if (!child(notations, 'arpeggiate')) notations.appendChild(createElement(doc, 'arpeggiate'));
}

/** Turns a note into a rest of the same length, voice and staff. */
function toRest(note: Element): void {
  const doc = note.ownerDocument!;
  const pitch = child(note, 'pitch');
  if (pitch) note.replaceChild(createElement(doc, 'rest'), pitch);
  for (const c of elementChildren(note)) {
    if (c.tagName !== 'rest' && !REST_KEEPS.includes(c.tagName)) removeWithIndent(c);
  }
}

/** Removes one `<note>` from the score without breaking the time of its voice. */
function removeNote(note: Element): void {
  const isChordMember = child(note, 'chord') !== null;
  const following = nextElement(note);
  const follower = following && following.tagName === 'note' && child(following, 'chord') ? following : null;

  if (isChordMember) {
    removeWithIndent(note);
  } else if (follower) {
    // The next chord note becomes the one that starts the chord.
    removeWithIndent(child(follower, 'chord')!);
    removeWithIndent(note);
  } else {
    toRest(note);
  }
}

/** The first note of the chord this note belongs to. */
function chordLead(note: Element): Element {
  let lead = note;
  while (child(lead, 'chord')) {
    const before = previousElement(lead);
    if (!before || before.tagName !== 'note') break;
    lead = before;
  }
  return lead;
}

function addDirection(note: Element, text: string, staff: number | null, hand: Hand): void {
  const doc = note.ownerDocument!;
  const words = createElement(doc, 'words', text);
  words.setAttribute('font-style', 'italic');
  const type = createElement(doc, 'direction-type');
  type.appendChild(words);
  const direction = createElement(doc, 'direction');
  direction.setAttribute('placement', hand === 'right' ? 'above' : 'below');
  direction.appendChild(type);
  if (staff !== null) direction.appendChild(createElement(doc, 'staff', String(staff)));
  insertBeforeKeepingIndent(direction, chordLead(note));
}

// ---------------------------------------------------------------------------
// Release: a held note written shorter, with a pedal mark
// ---------------------------------------------------------------------------

const BEAT_TOLERANCE = 1e-6;

/** Written note values, in quarter notes (a dot adds half again, a second dot a quarter more). */
const NOTE_VALUES: [number, string][] = [
  [8, 'breve'], [4, 'whole'], [2, 'half'], [1, 'quarter'], [0.5, 'eighth'], [0.25, '16th'], [0.125, '32nd'], [0.0625, '64th'],
];

/** The note type and number of dots that write `beats` quarter notes, or null when none does. */
function noteValueFor(beats: number): { type: string; dots: number } | null {
  for (const [base, type] of NOTE_VALUES) {
    for (let dots = 0; dots <= 2; dots++) {
      if (Math.abs(base * (2 - 0.5 ** dots) - beats) < BEAT_TOLERANCE) return { type, dots };
    }
  }
  return null;
}

/** Actual notes over normal notes of a tuplet (3/2 for a triplet), 1 when the note is not in one. */
function tupletRatio(note: Element): number {
  const modification = child(note, 'time-modification');
  const actual = Number(childText(modification ?? note, 'actual-notes'));
  const normal = Number(childText(modification ?? note, 'normal-notes'));
  return modification && actual > 0 && normal > 0 ? actual / normal : 1;
}

/** Writes `beats` into a `<note>`: its duration in the divisions of its own bar, and its type and dots. */
function setNoteLength(note: Element, beats: number, wasBeats: number): void {
  const duration = child(note, 'duration');
  const was = Number(duration?.textContent);
  if (!duration || !Number.isFinite(was)) throw new ExportError('A note to shorten has no duration.');
  const next = (was * beats) / wasBeats;
  if (Math.abs(next - Math.round(next)) > BEAT_TOLERANCE || Math.round(next) <= 0) {
    throw new ExportError('A held note cannot be shortened to where the finger lets go, since that is not a whole number of divisions.');
  }
  duration.textContent = String(Math.round(next));

  const doc = note.ownerDocument!;
  for (const dot of elementChildren(note).filter(c => c.tagName === 'dot')) removeWithIndent(dot);
  const value = noteValueFor(beats * tupletRatio(note));
  const typeEl = child(note, 'type');
  if (!value) {
    // A length with no single note value (rare): keep the duration and let the reader work out the shape.
    if (typeEl) removeWithIndent(typeEl);
    return;
  }
  if (typeEl) typeEl.textContent = value.type;
  else addNoteChild(note, createElement(doc, 'type', value.type), ['dot', 'accidental', 'time-modification', 'stem', 'notehead', 'staff', ...NOTE_CHILDREN_AFTER_STAFF]);
  let after: Element = child(note, 'type')!;
  for (let i = 0; i < value.dots; i++) {
    const dot = createElement(doc, 'dot');
    insertAfterKeepingIndent(dot, after);
    after = dot;
  }
}

/** Inserts `el` right after `ref` among its siblings, laid out like the line `ref` is on. */
function insertAfterKeepingIndent(el: Node, ref: Element): void {
  const next = nextElement(ref);
  if (next) insertBeforeKeepingIndent(el, next);
  else appendChildKeepingIndent(ref.parentNode as Element, el);
}

/** A rest that takes `duration` divisions in `voice` and is not drawn, to keep the voice in time. */
function hiddenRest(doc: Document, duration: number, beats: number, voice: string, staff: number | null): Element {
  const rest = createElement(doc, 'note');
  rest.setAttribute('print-object', 'no');
  rest.appendChild(createElement(doc, 'rest'));
  rest.appendChild(createElement(doc, 'duration', String(duration)));
  rest.appendChild(createElement(doc, 'voice', voice));
  const value = noteValueFor(beats);
  if (value) {
    rest.appendChild(createElement(doc, 'type', value.type));
    for (let i = 0; i < value.dots; i++) rest.appendChild(createElement(doc, 'dot'));
  }
  if (staff !== null) rest.appendChild(createElement(doc, 'staff', String(staff)));
  return rest;
}

/** Takes the "this note goes on" marks off a note: it now ends here. */
function endTie(note: Element): void {
  for (const c of elementChildren(note)) {
    if (c.tagName === 'tie' && c.getAttribute('type') === 'start') removeWithIndent(c);
    if (c.tagName === 'notations') {
      for (const t of elementChildren(c)) if (t.tagName === 'tied' && t.getAttribute('type') === 'start') removeWithIndent(t);
      if (elementChildren(c).length === 0) removeWithIndent(c);
    }
  }
}

function pedalDirection(doc: Document, type: 'start' | 'stop', staff: number | null): Element {
  const pedal = createElement(doc, 'pedal');
  pedal.setAttribute('type', type);
  pedal.setAttribute('line', 'no');
  pedal.setAttribute('sign', 'yes');
  const directionType = createElement(doc, 'direction-type');
  directionType.appendChild(pedal);
  const direction = createElement(doc, 'direction');
  direction.setAttribute('placement', 'below');
  direction.appendChild(directionType);
  if (staff !== null) direction.appendChild(createElement(doc, 'staff', String(staff)));
  return direction;
}

/** The note shares its chord with another note, so it cannot change length where it stands. */
function sharesChord(piece: Element): boolean {
  const following = nextElement(piece);
  return child(piece, 'chord') !== null || (following !== null && following.tagName === 'note' && child(following, 'chord') !== null);
}

/**
 * Writes a held note shorter, so it ends `keptBeats` after it began. Returns
 * the element that fills the end of the note's old length (a hidden rest), or
 * null when no element marks that place.
 *
 * A tied note is cut piece by piece: pieces that end before the cut stay,
 * the piece that holds the cut is shortened, and later pieces become hidden
 * rests. Every cut leaves a hidden rest of the same length, so the voice keeps
 * its time. When a piece up to the cut shares its chord with other notes, it
 * cannot change length where it stands, so the whole note moves to a voice of
 * its own (all its pieces together, so the ties still join) and is cut there.
 *
 * `voice` is the voice number for that case and `staff` its staff (null in a
 * one-staff score).
 */
function releaseNote(held: SourceNote, keptBeats: number, voice: string, staff: number | null): Element | null {
  const doc = held.pieces[0]!.ownerDocument!;
  // How many beats of each piece are held: all of it, part of it, or none.
  let remaining = keptBeats;
  const kept = held.pieceBeats.map(beats => {
    const k = Math.min(beats, Math.max(0, remaining));
    remaining -= k;
    return k < BEAT_TOLERANCE ? 0 : k;
  });
  const lastHeld = kept.reduce((last, k, i) => (k > 0 ? i : last), 0);
  const moveAll = held.pieces.some((piece, i) => kept[i]! > 0 && sharesChord(piece));
  let end: Element | null = null;

  held.pieces.forEach((piece, i) => {
    const beats = held.pieceBeats[i]!;
    const keep = kept[i]!;
    const cut = keep < beats - BEAT_TOLERANCE;
    const pieceDuration = Number(childText(piece, 'duration'));
    const pieceVoice = childText(piece, 'voice') ?? '1';
    const pieceStaff = child(piece, 'staff') ? Number(childText(piece, 'staff')) : null;

    if (keep === 0) {
      // Nothing of this piece is held: it becomes silence (or leaves its chord).
      if (sharesChord(piece)) removeNote(piece);
      else {
        toRest(piece);
        piece.setAttribute('print-object', 'no');
        end = piece;
      }
      return;
    }

    if (!moveAll) {
      if (!cut) return; // held in full, where it stands
      setNoteLength(piece, keep, beats);
      const rest = hiddenRest(doc, pieceDuration - Number(childText(piece, 'duration')), beats - keep, pieceVoice, pieceStaff);
      insertAfterKeepingIndent(rest, piece);
      end = rest;
    } else {
      // A copy goes into the voice of its own before the chord, then silence for what was cut,
      // then a backup to the start of the chord, so the original voices keep their time.
      const copy = voiceCopy(piece, voice, staff ?? (pieceStaff ?? 1));
      if (staff === null) removeStaff(copy);
      if (cut) setNoteLength(copy, keep, beats);
      const lead = chordLead(piece);
      insertBeforeKeepingIndent(copy, lead);
      if (cut) {
        const rest = hiddenRest(doc, pieceDuration - Number(childText(copy, 'duration')), beats - keep, voice, staff);
        insertBeforeKeepingIndent(rest, lead);
        end = rest;
      }
      const backup = createElement(doc, 'backup');
      backup.appendChild(createElement(doc, 'duration', String(pieceDuration)));
      insertBeforeKeepingIndent(backup, lead);
      if (i === lastHeld) endTie(copy);
      if (sharesChord(piece)) removeNote(piece);
      else {
        toRest(piece);
        piece.setAttribute('print-object', 'no');
      }
      return;
    }
    // In place: the piece that now ends the note does not go on to a next one.
    if (i === lastHeld) endTie(piece);
  });

  // A note cut exactly at the end of a piece: the last piece held in full ends the tie.
  if (!moveAll) {
    const last = held.pieces[lastHeld]!;
    if (kept[lastHeld]! >= held.pieceBeats[lastHeld]! - BEAT_TOLERANCE) endTie(last);
  }
  return end;
}

function removeStaff(note: Element): void {
  const staff = child(note, 'staff');
  if (staff) removeWithIndent(staff);
}

function signature(notes: Pick<Note, 'pitch' | 'durationBeats'>[]): string {
  return [...notes]
    .sort((a, b) => a.pitch - b.pitch || a.durationBeats - b.durationBeats)
    .map(n => `${n.pitch}/${n.durationBeats}`)
    .join(' ');
}

function where(bar: number, beatOffset: number, hand: Hand): string {
  return `${barName(bar)}, beat ${beatOffset + 1}, ${hand} hand`;
}

/** The staff a hand's notes are on in a two-staff score. */
const staffOf = (hand: Hand): number => (hand === 'right' ? 1 : 2);

type ChordPlan = {
  where: string;
  hand: Hand;
  members: Member[];
  chord: RewrittenChord;
};

export type MusicXmlExportOptions = {
  /**
   * Add a <words> direction before each rewritten chord. Default true. The app
   * turns it off for the score it shows, which marks changes itself.
   */
  directions?: boolean;
};

/** The first key signature in the document, as MusicXML `<fifths>`. */
function keyFifths(doc: Document): number | null {
  const text = doc.getElementsByTagName('fifths')[0]?.textContent?.trim();
  const value = text ? Number(text) : NaN;
  return Number.isFinite(value) ? value : null;
}

/**
 * Applies a rewrite to the original MusicXML and returns the patched document
 * as text. Returns `originalXml` unchanged when the rewrite changed nothing.
 *
 * Throws ExportError when the rewrite does not belong to this score (a chord
 * that is not in the file, or notes that differ).
 */
export function exportMusicXml(
  result: RewriteResult,
  originalXml: string,
  options: MusicXmlExportOptions = {},
): string {
  const touched = result.moments.flatMap(m =>
    (['right', 'left'] as const).flatMap(hand => {
      const chord = m[hand];
      return chord && chord.moves.length > 0 ? [{ moment: m, hand, chord }] : [];
    }),
  );
  if (touched.length === 0) return originalXml;

  const doc = parseXml(originalXml);
  const model = readScoreModel(doc);

  const byChord = new Map<string, SourceNote[]>();
  for (const note of model.notes) {
    const key = `${note.hand}|${momentKey(note.bar, note.beatOffset)}`;
    byChord.set(key, [...(byChord.get(key) ?? []), note]);
  }

  // Match every rewritten chord with its notes in the document before changing anything.
  const plans: ChordPlan[] = touched.map(({ moment, hand, chord }) => {
    const place = where(moment.bar, moment.beatOffset, hand);
    const sources = byChord.get(`${hand}|${momentKey(moment.bar, moment.beatOffset)}`);
    if (!sources) throw new ExportError(`The rewrite has a chord at ${place} that is not in this score.`);
    const found = signature(sources.map(s => ({ pitch: s.pitch, durationBeats: s.durationBeats })));
    if (found !== signature(chord.original.notes)) {
      throw new ExportError(`The rewrite does not match this score at ${place}.`);
    }
    return {
      where: place,
      hand,
      members: sources.map(source => ({ source, pitch: source.pitch })),
      chord,
    };
  });

  // Directions first, so each is placed before a note that still has its place in the file.
  if (options.directions ?? true) {
    const spelling = spellingForFifths(keyFifths(doc));
    for (const plan of plans) {
      const first = plan.members[0]!.source.pieces[0]!;
      const labels = plan.chord.moves.map(m => moveLabel(m, spelling));
      addDirection(first, labels.join(', '), model.staves >= 2 ? staffOf(plan.hand) : null, plan.hand);
    }
  }

  const voices = handOffVoices(doc);
  // The pitch each note of an edited chord has afterwards (-1 when it left the chord), so a held note
  // that an earlier move shifted by an octave can still be found by the pitch the release names.
  const finalPitch = new Map<SourceNote, number>();
  // Where each chord is struck, marked before its notes move: a chord that hands all its notes to the other
  // hand still marks where the pedal goes down. The markers are removed below.
  const strikeAt = new Map<ChordPlan, Comment>();
  for (const plan of plans) {
    const first = plan.members[0]?.source.pieces[0];
    if (!first || !plan.chord.moves.some(m => m.kind === 'release-held')) continue;
    const marker = doc.createComment('strike');
    const lead = chordLead(first);
    insertBeforeKeepingIndent(marker, lead);
    strikeAt.set(plan, marker);
  }
  for (const plan of plans) {
    const before = [...plan.members];
    applyMoves(plan, model.staves >= 2 ? voices : null);
    for (const m of before) finalPitch.set(m.source, plan.members.includes(m) ? m.pitch : -1);
  }

  // Held notes let go of for the pedal. A release whose note is not in the score any more (the chord
  // that struck it was put back, so it has another pitch) changes nothing. The pedal goes down once
  // for the chord, just before it is struck, and up where the last of its released notes used to end.
  const releaseVoices = handOffVoices(doc);
  const barStarts = barStartBeats(model.timing, model.notes.map(n => n.bar));
  for (const plan of plans) {
    let lastEnd: { beat: number; rest: Element | null } | null = null;
    let any = false;
    for (const move of plan.chord.moves) {
      if (move.kind !== 'release-held') continue;
      // The hand that lets go: the other hand's, when this chord hands it a note from under a held melody.
      const hand = move.hand ?? plan.hand;
      const struck = byChord.get(`${hand}|${momentKey(move.fromBar, move.fromBeatOffset)}`) ?? [];
      const held = struck.find(n => (finalPitch.get(n) ?? n.pitch) === move.pitch && n.durationBeats > move.keptBeats + BEAT_TOLERANCE);
      if (!held) continue;
      any = true;
      const rest = releaseNote(held, move.keptBeats, releaseVoices[hand], model.staves >= 2 ? staffOf(hand) : null);
      const beat = barStarts.get(held.bar)! + held.beatOffset + held.durationBeats;
      if (!lastEnd || beat > lastEnd.beat + BEAT_TOLERANCE || (rest && !lastEnd.rest)) lastEnd = { beat, rest };
    }
    const at = strikeAt.get(plan);
    if (!any || !at) continue;
    const pedalStaff = model.staves >= 2 ? 2 : null;
    insertBeforeKeepingIndent(pedalDirection(doc, 'start', pedalStaff), at);
    if (lastEnd?.rest) insertAfterKeepingIndent(pedalDirection(doc, 'stop', pedalStaff), lastEnd.rest);
  }

  for (const marker of strikeAt.values()) removeWithIndent(marker);

  // Chrome's XMLSerializer writes the document's XML declaration and jsdom's does not; drop it so there is exactly one.
  const serialized = new XMLSerializer().serializeToString(doc).replace(/^\s*<\?xml[^?]*\?>\s*/, '');
  const declaration = originalXml.match(/^\s*(<\?xml[^?]*\?>)/)?.[1] ?? '<?xml version="1.0" encoding="UTF-8"?>';
  return `${declaration}\n${serialized.replace(/^(<!DOCTYPE[^>]*>)\s*/, '$1\n')}`;
}

/** `handOffVoices` is null in a one-staff score, where a hand-off leaves the note in place. */
function applyMoves(plan: ChordPlan, handOffVoices: Record<Hand, string> | null): void {
  const { members, chord } = plan;
  const first = (pitch: MidiPitch, move: RewriteMove): number => {
    const index = members.findIndex(m => m.pitch === pitch);
    if (index === -1) throw new ExportError(`The rewrite moves a note (${move.kind}) that is not in the chord at ${plan.where}.`);
    return index;
  };
  let rolled = false;

  for (const move of chord.moves) {
    switch (move.kind) {
      case 'hand-off': {
        const [member] = members.splice(first(move.pitch, move), 1);
        if (handOffVoices) {
          for (const piece of member!.source.pieces) moveToVoice(piece, handOffVoices[move.toHand], staffOf(move.toHand));
        }
        break;
      }
      case 'drop-double':
      case 'omit': {
        const [member] = members.splice(first(move.pitch, move), 1);
        for (const piece of member!.source.pieces) removeNote(piece);
        break;
      }
      case 'octave-shift': {
        const member = members[first(move.pitch, move)]!;
        for (const piece of member.source.pieces) shiftOctave(piece, move.semitones);
        member.pitch += move.semitones;
        break;
      }
      case 'release-held':
        // The chord itself does not change; the held note is shortened afterwards (see releaseNote).
        break;
      case 'roll':
        // A bass-first spread has no arpeggio sign; its direction ("Ab3 early") says what to do.
        if (move.bassFirst === undefined) rolled = true;
        break;
    }
  }

  const remaining = signature(members.map(m => ({ pitch: m.pitch, durationBeats: m.source.durationBeats })));
  if (remaining !== signature(chord.rewritten.notes)) {
    throw new ExportError(`The moves do not give the rewritten chord at ${plan.where}.`);
  }
  if (rolled) for (const member of members) addArpeggiate(member.source.pieces[0]!);
}

// ---------------------------------------------------------------------------
// MIDI
// ---------------------------------------------------------------------------

const MIDI_VELOCITY = 0.7;

type TickNote = { midi: MidiPitch; ticks: number; durationTicks: number };

/**
 * A MIDI track cannot hold the same pitch twice at once: a note-off ends
 * whichever note of that pitch is sounding, so the lengths of overlapping
 * copies would be ambiguous when read back. A pianist cannot play it either.
 * Two copies that start together become one note (the longer). A copy that is
 * struck again while it still sounds ends where the new one begins. This
 * happens when two voices share a pitch, as in the Brahms sample.
 */
function withoutOverlaps(notes: TickNote[]): TickNote[] {
  const byPitch = new Map<MidiPitch, TickNote[]>();
  for (const note of notes) byPitch.set(note.midi, [...(byPitch.get(note.midi) ?? []), { ...note }]);

  const kept: TickNote[] = [];
  for (const sameP of byPitch.values()) {
    sameP.sort((a, b) => a.ticks - b.ticks || b.durationTicks - a.durationTicks);
    const merged = sameP.filter((note, i) => i === 0 || note.ticks !== sameP[i - 1]!.ticks);
    merged.forEach((note, i) => {
      const next = merged[i + 1];
      if (next && next.ticks < note.ticks + note.durationTicks) note.durationTicks = next.ticks - note.ticks;
      kept.push(note);
    });
  }
  return kept.sort((a, b) => a.ticks - b.ticks || a.midi - b.midi);
}

/** A time signature that holds `beats` quarter notes per bar. */
function timeSignatureFor(beats: number): [number, number] {
  if (Number.isInteger(beats)) return [beats, 4];
  if (Number.isInteger(beats * 2)) return [beats * 2, 8];
  return [Math.max(1, Math.round(beats * 4)), 16];
}

/**
 * Writes the rewritten score as a MIDI file: right hand on track 0, left hand
 * on track 1. A note handed to the other hand is written on that hand's track.
 * A pitch that is struck again while it still sounds in the same hand is cut
 * short (see `withoutOverlaps`).
 *
 * The notes are written as they are played (engine/performance.ts), not on
 * the written beat: a rolled chord goes from the bottom up, about 40 ms per
 * note, and a lowest note taken early starts a sixteenth before the beat, never
 * before the hand's previous chord. Each of those notes still ends where it was
 * written to end. A held note let go of for the pedal keeps its full length,
 * which is the sound the pedal makes.
 *
 * `timing` gives the bar lengths and tempo (the parsers return it). Without
 * it, bars are 4/4 and the tempo is 80.
 */
export function exportMidi(result: RewriteResult, timing?: ScoreTiming): ArrayBuffer {
  const midi = new Midi();
  const ppq = midi.header.ppq;
  midi.header.setTempo(timing?.bpm ?? DEFAULT_BPM);

  // One time-signature event wherever the bar length changes.
  const lengths = timing && timing.bars.length > 0 ? timing.bars.map(b => b.beats) : [4];
  let atBeat = 0;
  let previous: number | null = null;
  for (const beats of lengths) {
    if (beats !== previous) {
      midi.header.timeSignatures.push({ ticks: Math.round(atBeat * ppq), timeSignature: timeSignatureFor(beats) });
      previous = beats;
    }
    atBeat += beats;
  }
  midi.header.update();

  const right: TickNote[] = [];
  const left: TickNote[] = [];
  for (const note of performedNotes(result, timing)) {
    (note.hand === 'right' ? right : left).push({
      midi: note.pitch,
      ticks: Math.round(note.beat * ppq),
      durationTicks: Math.max(1, Math.round(note.durationBeats * ppq)),
    });
  }

  const rightTrack = midi.addTrack();
  rightTrack.name = RIGHT_HAND_TRACK_NAME;
  rightTrack.channel = 0;
  const leftTrack = midi.addTrack();
  leftTrack.name = LEFT_HAND_TRACK_NAME;
  leftTrack.channel = 1;
  for (const [notes, track] of [[right, rightTrack], [left, leftTrack]] as const) {
    for (const note of withoutOverlaps(notes)) track.addNote({ ...note, velocity: MIDI_VELOCITY });
  }

  const bytes = midi.toArray();
  const out = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(out).set(bytes);
  return out;
}
