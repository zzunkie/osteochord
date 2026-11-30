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
 *
 * A tied note is edited along its whole tie.
 *
 * Browser APIs: DOMParser and XMLSerializer (jsdom provides both in tests).
 * Nothing leaves the browser: the result is a string or an ArrayBuffer.
 */

import { Midi } from '@tonejs/midi';
import { resolveMoments } from '../engine/resolve.ts';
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
import { moveLabel, spellingForFifths } from '../engine/describe.ts';
import { LEFT_HAND_TRACK_NAME, RIGHT_HAND_TRACK_NAME } from './midiParser.ts';
import { momentKey, readScoreModel, type SourceNote } from './musicXmlModel.ts';
import { child, elementChildren, nextElement, parseXml, previousElement } from './xml.ts';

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
  const copy = note.cloneNode(true) as Element;
  for (const c of elementChildren(copy)) {
    if (HANDED_OFF_DROPS.includes(c.tagName)) removeWithIndent(c);
  }
  // A tuplet bracket belongs to the old line; ties and slurs can join voices.
  const notations = child(copy, 'notations');
  if (notations) {
    for (const c of elementChildren(notations)) if (c.tagName === 'tuplet') removeWithIndent(c);
    if (elementChildren(notations).length === 0) removeWithIndent(notations);
  }
  const voiceEl = child(copy, 'voice');
  if (voiceEl) voiceEl.textContent = voice;
  else addNoteChild(copy, createElement(doc, 'voice', voice), ['type', 'dot', 'accidental', 'time-modification', 'stem', 'notehead', 'staff', ...NOTE_CHILDREN_AFTER_STAFF]);
  setStaff(copy, staff);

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

function signature(notes: Pick<Note, 'pitch' | 'durationBeats'>[]): string {
  return [...notes]
    .sort((a, b) => a.pitch - b.pitch || a.durationBeats - b.durationBeats)
    .map(n => `${n.pitch}/${n.durationBeats}`)
    .join(' ');
}

function where(bar: number, beatOffset: number, hand: Hand): string {
  return `bar ${bar}, beat ${beatOffset + 1}, ${hand} hand`;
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
  for (const plan of plans) applyMoves(plan, model.staves >= 2 ? voices : null);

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
 * on track 1, note lengths as in the score. A note handed to the other hand is
 * written on that hand's track. A pitch that is struck again while it still
 * sounds in the same hand is cut short (see `withoutOverlaps`).
 *
 * `timing` gives the bar lengths and tempo (the parsers return it). Without
 * it, bars are 4/4 and the tempo is 80.
 */
export function exportMidi(result: RewriteResult, timing?: ScoreTiming): ArrayBuffer {
  const moments = resolveMoments(result);
  const starts = barStartBeats(timing, moments.map(m => m.bar));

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
  for (const moment of moments) {
    const ticks = Math.round((starts.get(moment.bar)! + moment.beatOffset) * ppq);
    for (const [chord, into] of [[moment.right, right], [moment.left, left]] as const) {
      for (const note of chord?.notes ?? []) {
        into.push({ midi: note.pitch, ticks, durationTicks: Math.max(1, Math.round(note.durationBeats * ppq)) });
      }
    }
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
