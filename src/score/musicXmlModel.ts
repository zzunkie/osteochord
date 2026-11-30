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
 * A score with two staves maps staff 1 to the right hand and staff 2 to the
 * left. A one-staff score splits at middle C.
 */

import type { Hand, MidiPitch, Moment, ScoreTiming } from '../engine/types.ts';
import { DEFAULT_BPM } from '../engine/timing.ts';
import { ParseError } from './parseError.ts';
import { child, childText, elementChildren } from './xml.ts';

/** One sounded note: a single `<note>`, or a tied chain of them. */
export type SourceNote = {
  /** The `<note>` elements: the attack first, then each tied continuation. */
  pieces: Element[];
  /** Bar number as printed (see `barNumbers`). */
  bar: number;
  /** Quarter notes from the start of the bar. */
  beatOffset: number;
  /** Staff number in the document (1 when the note names none). */
  staff: number;
  voice: string;
  hand: Hand;
  pitch: MidiPitch;
  /** Quarter notes. A tied chain counts its full length. */
  durationBeats: number;
};

export type ScoreModel = {
  /** In document order of the attack. */
  notes: SourceNote[];
  timing: ScoreTiming;
  /** Number of staves the notes use (at least 1). */
  staves: number;
  /** True when the score has one staff and hands were assigned by pitch. */
  singleStaff: boolean;
};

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
    throw new ParseError(`Bar ${bar}: a note has a pitch that cannot be read.`);
  }
  const midi = (octave + 1) * 12 + STEP_SEMITONES[step]! + Math.round(alter);
  if (midi < 0 || midi > 127) {
    throw new ParseError(`Bar ${bar}: a note is outside the range a piano or MIDI file can hold.`);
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

function positiveNumber(text: string | null): number | null {
  if (text === null) return null;
  const n = Number(text);
  return Number.isFinite(n) && n > 0 ? n : null;
}

type RawNote = Omit<SourceNote, 'hand'>;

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

  measures.forEach((measure, measureIndex) => {
    const bar = bars[measureIndex]!;
    let cursor = 0;     // divisions from the start of the bar
    let lastStart = 0;  // where the previous non-chord note started
    let maxCursor = 0;  // furthest any voice has reached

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
          if (divisions === null) throw new ParseError(`Bar ${bar}: the score does not say how long a beat is (no <divisions>).`);
          const amount = Number(childText(el, 'duration') ?? '');
          if (!Number.isFinite(amount)) throw new ParseError(`Bar ${bar}: a ${el.tagName} has no duration.`);
          cursor += el.tagName === 'backup' ? -amount : amount;
          if (cursor < 0) {
            throw new ParseError(`Bar ${bar}: the voices do not line up (a backup goes past the start of the bar).`);
          }
          maxCursor = Math.max(maxCursor, cursor);
          break;
        }
        case 'note': {
          if (child(el, 'grace')) break; // takes no time, ignored for reach
          if (divisions === null) throw new ParseError(`Bar ${bar}: the score does not say how long a beat is (no <divisions>).`);
          const duration = Number(childText(el, 'duration') ?? '');
          if (!Number.isFinite(duration) || duration < 0) {
            throw new ParseError(`Bar ${bar}: a note has no usable duration.`);
          }
          const isChord = child(el, 'chord') !== null;
          const start = isChord ? lastStart : cursor;
          const pitchEl = child(el, 'pitch');

          if (pitchEl && !child(el, 'cue')) {
            const pitch = pitchToMidi(pitchEl, bar);
            const staff = Number(childText(el, 'staff') ?? '1') || 1;
            const voice = childText(el, 'voice') ?? '1';
            const durationBeats = roundBeat(duration / divisions);
            const key = `${staff}|${voice}|${pitch}`;
            const continued = hasTie(el, 'stop') ? openTies.get(key) : undefined;

            if (continued) {
              continued.pieces.push(el);
              continued.durationBeats = roundBeat(continued.durationBeats + durationBeats);
              if (!hasTie(el, 'start')) openTies.delete(key);
            } else {
              const note: RawNote = {
                pieces: [el],
                bar,
                beatOffset: roundBeat(start / divisions),
                staff,
                voice,
                pitch,
                durationBeats,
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

    const lengthBeats = divisions !== null && maxCursor > 0 ? roundBeat(maxCursor / divisions) : nominalBeats;
    timingBars.push({ bar, beats: lengthBeats });
  });

  if (raw.length === 0) throw new ParseError('This score has no notes in it.');

  const usedStaves = Math.max(1, declaredStaves, ...raw.map(n => n.staff));
  if (usedStaves > 2) {
    throw new ParseError(`This score has ${usedStaves} staves. OsteoChord reads piano scores with two.`);
  }
  const singleStaff = usedStaves === 1;

  const notes: SourceNote[] = raw.map(n => ({
    ...n,
    hand: singleStaff ? (n.pitch >= SPLIT_PITCH ? 'right' : 'left') : n.staff === 1 ? 'right' : 'left',
  }));

  const tempo = Array.from(doc.getElementsByTagName('sound'))
    .map(s => positiveNumber(s.getAttribute('tempo')))
    .find(t => t !== null);

  return {
    notes,
    timing: { bars: timingBars, bpm: tempo ?? DEFAULT_BPM },
    staves: usedStaves,
    singleStaff,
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
          notes: group.map(n => ({ pitch: n.pitch, durationBeats: n.durationBeats })),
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
