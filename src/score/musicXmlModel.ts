/**
 * Reads the sounding notes of a MusicXML score, keeping a link from each note
 * back to the `<note>` elements it came from.
 *
 * The parser turns these notes into Moments. The exporter uses the same notes
 * to find the elements a rewrite touched, so both agree on what "the note at
 * bar 3, beat 1" means.
 *
 * What the reader does with the things real scores contain:
 * - Several voices per staff. Each measure is walked with a time cursor that
 *   `<backup>` and `<forward>` move, so voices that start at the same time
 *   land at the same beat.
 * - Chords (`<chord/>`). A chord note starts where the note before it started.
 * - Ties. A tied chain is one sounded note at its first onset, with the total
 *   duration. Its continuation `<note>` elements are kept in `pieces`.
 * - A pickup (implicit) measure. Its length is what its voices fill, which
 *   is shorter than the time signature says.
 * - Grace notes are skipped. They take no time and are ignored for reach.
 * - Rests, cue notes and unpitched notes take time but add no notes.
 *
 * Hands follow voices, not the staff a note is printed on. Notation programs
 * print some notes of one hand on the other hand's staff (a cross-staff
 * note): the note keeps its `<voice>` and gets a different `<staff>`. So each
 * voice has a home staff, the staff where most of its notes and rests are
 * (rests count because a voice keeps its rests on its own staff while its
 * notes cross), and on a tie the staff where the voice starts. Every note of
 * the voice belongs to the hand of that home staff: staff 1 right, staff 2
 * left. The printed staff stays in `staff`, for drawing and export.
 *
 * Some files number voices per staff, so voice 1 on staff 1 and voice 1 on
 * staff 2 are two different lines. When one voice number has notes or rests
 * on both staves at overlapping times in a bar, it cannot be one line, and
 * that voice number is read per staff (its notes go by their printed staff).
 *
 * A one-staff score splits at middle C.
 */

import { barNameCapital } from '../engine/describe.ts';
import type { Hand, MidiPitch, Moment, ScoreTiming } from '../engine/types.ts';
import { DEFAULT_BPM } from '../engine/timing.ts';
import { ParseError } from './parseError.ts';
import { child, childText, elementChildren } from './xml.ts';

/** One sounded note: a single `<note>`, or a tied chain of them. */
export type SourceNote = {
  /** The `<note>` elements: the attack first, then each tied continuation. */
  pieces: Element[];
  /** Quarter notes each piece lasts, in the same order as `pieces`. They add up to `durationBeats`. */
  pieceBeats: number[];
  /** Bar number as printed (see `barNumbers`). */
  bar: number;
  /** Quarter notes from the start of the bar. */
  beatOffset: number;
  /** Staff the note is printed on (1 when the note names none). */
  staff: number;
  voice: string;
  /** From the home staff of the note's voice, not from the printed staff. */
  hand: Hand;
  pitch: MidiPitch;
  /** Quarter notes. A tied chain counts its full length. */
  durationBeats: number;
  /** The attack carries a staccato or staccatissimo mark and is not tied on. */
  staccato: boolean;
};

export type ScoreModel = {
  /** In document order of the attack. */
  notes: SourceNote[];
  timing: ScoreTiming;
  /** Number of staves the notes use (at least 1). */
  staves: number;
  /** True when the score has one staff and hands were assigned by pitch. */
  singleStaff: boolean;
  /**
   * The hand of every voice, keyed by `voiceHandKey(printed staff, voice)`.
   * The score viewer uses it to colour a note printed on the other staff.
   * Empty in a one-staff score.
   */
  voiceHands: VoiceHands;
};

/** Hand of each voice, keyed by `voiceHandKey(staff, voice)`. */
export type VoiceHands = Record<string, Hand>;

/** Key into VoiceHands for a note printed on `staff` in voice `voice`. */
export function voiceHandKey(staff: number, voice: string | number): string {
  return `${staff}|${voice}`;
}

/** Middle C. In a one-staff score, notes from here up are right hand. */
export const SPLIT_PITCH: MidiPitch = 60;

const STEP_SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Rounds a beat position so the same moment gets the same number every time. */
export function roundBeat(beat: number): number {
  return Math.round(beat * 1e6) / 1e6;
}

/** Key that identifies a moment inside a score. */
export function momentKey(bar: number, beatOffset: number): string {
  return `${bar}|${roundBeat(beatOffset)}`;
}

/**
 * Bar number of each measure. The printed number is used when every measure
 * has a distinct whole number (a pickup keeps its own, so it can be 0 or 1).
 * Otherwise measures are numbered 1, 2, 3 in order.
 */
export function barNumbers(measures: Element[]): number[] {
  const printed = measures.map(m => m.getAttribute('number') ?? '');
  const allWhole = printed.every(p => /^-?\d+$/.test(p));
  const numbers = allWhole ? printed.map(Number) : [];
  if (allWhole && new Set(numbers).size === numbers.length) return numbers;
  return measures.map((_, i) => i + 1);
}

function pitchToMidi(pitch: Element, bar: number): MidiPitch {
  const step = childText(pitch, 'step') ?? '';
  const octave = Number(childText(pitch, 'octave'));
  const alter = Number(childText(pitch, 'alter') ?? '0');
  if (!(step in STEP_SEMITONES) || !Number.isInteger(octave) || Number.isNaN(alter)) {
    throw new ParseError(`${barNameCapital(bar)}: a note has a pitch that cannot be read.`);
  }
  const midi = (octave + 1) * 12 + STEP_SEMITONES[step]! + Math.round(alter);
  if (midi < 0 || midi > 127) {
    throw new ParseError(`${barNameCapital(bar)}: a note is outside the range a piano or MIDI file can hold.`);
  }
  return midi;
}

function hasTie(note: Element, type: 'start' | 'stop'): boolean {
  const ties = elementChildren(note).filter(c => c.tagName === 'tie');
  if (ties.length > 0) return ties.some(t => t.getAttribute('type') === type);
  return elementChildren(note)
    .filter(c => c.tagName === 'notations')
    .some(n => elementChildren(n).some(t => t.tagName === 'tied' && t.getAttribute('type') === type));
}

/** True when the note carries a staccato or staccatissimo mark. */
function hasStaccato(note: Element): boolean {
  return elementChildren(note)
    .filter(c => c.tagName === 'notations')
    .some(n => elementChildren(n)
      .filter(a => a.tagName === 'articulations')
      .some(a => elementChildren(a).some(m => m.tagName === 'staccato' || m.tagName === 'staccatissimo')));
}

function positiveNumber(text: string | null): number | null {
  if (text === null) return null;
  const n = Number(text);
  return Number.isFinite(n) && n > 0 ? n : null;
}

type RawNote = Omit<SourceNote, 'hand'>;

/** A note or rest of one voice that moves the time cursor (not a chord member). */
type VoiceEvent = { voice: string; staff: number; start: number; end: number };

/** Where each voice's notes and rests are printed, for finding its home staff. */
class VoiceStaves {
  private readonly counts = new Map<string, Map<number, number>>();
  private readonly first = new Map<string, number>();
  /** Voice numbers that are used for two lines at once, one per staff. */
  private readonly perStaff = new Set<string>();
  private readonly seen = new Set<string>();

  /** Records one `<note>` (pitched or rest) of `voice` printed on `staff`. */
  count(voice: string, staff: number): void {
    this.seen.add(voiceHandKey(staff, voice));
    if (!this.first.has(voice)) this.first.set(voice, staff);
    const byStaff = this.counts.get(voice) ?? new Map<number, number>();
    byStaff.set(staff, (byStaff.get(staff) ?? 0) + 1);
    this.counts.set(voice, byStaff);
  }

  /** Marks voice numbers that sound on two staves at overlapping times in one bar. */
  checkBar(events: VoiceEvent[]): void {
    for (let i = 0; i < events.length; i++) {
      const a = events[i]!;
      for (let j = i + 1; j < events.length; j++) {
        const b = events[j]!;
        if (a.voice === b.voice && a.staff !== b.staff && a.start < b.end && b.start < a.end) this.perStaff.add(a.voice);
      }
    }
  }

  /** Home staff of the line a note printed on `staff` in `voice` belongs to. */
  homeStaff(staff: number, voice: string): number {
    if (this.perStaff.has(voice)) return staff;
    const byStaff = this.counts.get(voice);
    if (!byStaff) return staff;
    let best = this.first.get(voice) ?? staff;
    let bestCount = byStaff.get(best) ?? 0;
    for (const [s, c] of byStaff) {
      if (c > bestCount) {
        best = s;
        bestCount = c;
      }
    }
    return best;
  }

  /** Hand of every (printed staff, voice) pair in the score. */
  hands(): VoiceHands {
    const out: VoiceHands = {};
    for (const key of this.seen) {
      const [staff, ...voice] = key.split('|');
      out[key] = this.homeStaff(Number(staff), voice.join('|')) === 1 ? 'right' : 'left';
    }
    return out;
  }
}

/** Reads a MusicXML document. Throws ParseError when it is not a usable piano score. */
export function readScoreModel(doc: Document): ScoreModel {
  const root = doc.documentElement;
  if (!root) throw new ParseError('This file is not a MusicXML score.');
  if (root.tagName === 'score-timewise') {
    throw new ParseError('This MusicXML file is organised by measure ("score-timewise"). Please export it again as "partwise".');
  }
  if (root.tagName !== 'score-partwise') throw new ParseError('This XML file is not a MusicXML score.');

  const parts = elementChildren(root).filter(e => e.tagName === 'part');
  if (parts.length === 0) throw new ParseError('This score has no music in it.');
  if (parts.length > 1) {
    throw new ParseError(
      `This score has ${parts.length} parts. OsteoChord reads piano scores with one part and two staves.`,
    );
  }
  const measures = elementChildren(parts[0]!).filter(e => e.tagName === 'measure');
  if (measures.length === 0) throw new ParseError('This score has no bars in it.');
  const bars = barNumbers(measures);

  const raw: RawNote[] = [];
  const timingBars: ScoreTiming['bars'] = [];
  const openTies = new Map<string, RawNote>();
  let divisions: number | null = null;
  let nominalBeats = 4;
  let declaredStaves = 1;
  const voiceStaves = new VoiceStaves();

  measures.forEach((measure, measureIndex) => {
    const bar = bars[measureIndex]!;
    let cursor = 0;     // divisions from the start of the bar
    let lastStart = 0;  // where the previous non-chord note started
    let maxCursor = 0;  // furthest any voice has reached
    const events: VoiceEvent[] = [];

    const rescale = (from: number, to: number) => {
      cursor = Math.round((cursor * to) / from);
      lastStart = Math.round((lastStart * to) / from);
      maxCursor = Math.round((maxCursor * to) / from);
    };

    for (const el of elementChildren(measure)) {
      switch (el.tagName) {
        case 'attributes': {
          const d = positiveNumber(childText(el, 'divisions'));
          if (d !== null) {
            if (divisions !== null && d !== divisions) rescale(divisions, d);
            divisions = d;
          }
          const staves = Number(childText(el, 'staves') ?? '');
          if (Number.isInteger(staves) && staves > declaredStaves) declaredStaves = staves;
          const time = child(el, 'time');
          if (time) {
            const beats = Number(childText(time, 'beats') ?? '');
            const beatType = Number(childText(time, 'beat-type') ?? '');
            if (beats > 0 && beatType > 0) nominalBeats = (beats * 4) / beatType;
          }
          break;
        }
        case 'backup':
        case 'forward': {
          if (divisions === null) throw new ParseError(`${barNameCapital(bar)}: the score does not say how long a beat is (no <divisions>).`);
          const amount = Number(childText(el, 'duration') ?? '');
          if (!Number.isFinite(amount)) throw new ParseError(`${barNameCapital(bar)}: a ${el.tagName} has no duration.`);
          cursor += el.tagName === 'backup' ? -amount : amount;
          if (cursor < 0) {
            throw new ParseError(`${barNameCapital(bar)}: the voices do not line up (a backup goes past the start of the bar).`);
          }
          maxCursor = Math.max(maxCursor, cursor);
          break;
        }
        case 'note': {
          if (child(el, 'grace')) break; // takes no time, ignored for reach
          if (divisions === null) throw new ParseError(`${barNameCapital(bar)}: the score does not say how long a beat is (no <divisions>).`);
          const duration = Number(childText(el, 'duration') ?? '');
          if (!Number.isFinite(duration) || duration < 0) {
            throw new ParseError(`${barNameCapital(bar)}: a note has no usable duration.`);
          }
          const isChord = child(el, 'chord') !== null;
          const start = isChord ? lastStart : cursor;
          const pitchEl = child(el, 'pitch');
          const staff = Number(childText(el, 'staff') ?? '1') || 1;
          const voice = childText(el, 'voice') ?? '1';

          if (!child(el, 'cue') && (pitchEl || child(el, 'rest'))) {
            voiceStaves.count(voice, staff);
            if (!isChord && duration > 0) events.push({ voice, staff, start, end: start + duration });
          }

          if (pitchEl && !child(el, 'cue')) {
            const pitch = pitchToMidi(pitchEl, bar);
            const durationBeats = roundBeat(duration / divisions);
            const key = `${staff}|${voice}|${pitch}`;
            const continued = hasTie(el, 'stop') ? openTies.get(key) : undefined;

            if (continued) {
              continued.pieces.push(el);
              continued.pieceBeats.push(durationBeats);
              continued.durationBeats = roundBeat(continued.durationBeats + durationBeats);
              if (!hasTie(el, 'start')) openTies.delete(key);
            } else {
              const note: RawNote = {
                pieces: [el],
                pieceBeats: [durationBeats],
                bar,
                beatOffset: roundBeat(start / divisions),
                staff,
                voice,
                pitch,
                durationBeats,
                staccato: hasStaccato(el) && !hasTie(el, 'start'),
              };
              raw.push(note);
              if (hasTie(el, 'start')) openTies.set(key, note);
            }
          }

          if (!isChord) {
            lastStart = cursor;
            cursor += duration;
          }
          maxCursor = Math.max(maxCursor, cursor);
          break;
        }
        default:
          break;
      }
    }

    voiceStaves.checkBar(events);
    const lengthBeats = divisions !== null && maxCursor > 0 ? roundBeat(maxCursor / divisions) : nominalBeats;
    timingBars.push({ bar, beats: lengthBeats });
  });

  if (raw.length === 0) throw new ParseError('This score has no notes in it.');

  const usedStaves = Math.max(1, declaredStaves, ...raw.map(n => n.staff));
  if (usedStaves > 2) {
    throw new ParseError(`This score has ${usedStaves} staves. OsteoChord reads piano scores with two.`);
  }
  const singleStaff = usedStaves === 1;

  const voiceHands: VoiceHands = singleStaff ? {} : voiceStaves.hands();
  const notes: SourceNote[] = raw.map(n => ({
    ...n,
    hand: singleStaff
      ? n.pitch >= SPLIT_PITCH ? 'right' : 'left'
      : voiceHands[voiceHandKey(n.staff, n.voice)] ?? (n.staff === 1 ? 'right' : 'left'),
  }));

  const tempo = Array.from(doc.getElementsByTagName('sound'))
    .map(s => positiveNumber(s.getAttribute('tempo')))
    .find(t => t !== null);

  return {
    notes,
    timing: { bars: timingBars, bpm: tempo ?? DEFAULT_BPM },
    staves: usedStaves,
    singleStaff,
    voiceHands,
  };
}

/**
 * Groups notes that start together into Moments: one Chord per hand per
 * moment, in score order.
 */
export function buildMoments(notes: SourceNote[], barOrder: number[]): Moment[] {
  const byMoment = new Map<string, { bar: number; beatOffset: number; right: SourceNote[]; left: SourceNote[] }>();
  for (const note of notes) {
    const key = momentKey(note.bar, note.beatOffset);
    let moment = byMoment.get(key);
    if (!moment) {
      moment = { bar: note.bar, beatOffset: note.beatOffset, right: [], left: [] };
      byMoment.set(key, moment);
    }
    moment[note.hand].push(note);
  }

  const barIndex = new Map(barOrder.map((bar, i) => [bar, i]));
  const chord = (hand: Hand, beatOffset: number, group: SourceNote[]) =>
    group.length === 0
      ? null
      : {
          hand,
          beatOffset,
          notes: group.map(n => (n.staccato ? { pitch: n.pitch, durationBeats: n.durationBeats, staccato: true } : { pitch: n.pitch, durationBeats: n.durationBeats })),
        };

  return Array.from(byMoment.values())
    .sort((a, b) => barIndex.get(a.bar)! - barIndex.get(b.bar)! || a.beatOffset - b.beatOffset)
    .map(m => ({
      bar: m.bar,
      beatOffset: m.beatOffset,
      right: chord('right', m.beatOffset, m.right),
      left: chord('left', m.beatOffset, m.left),
    }));
}
