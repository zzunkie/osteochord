/**
 * chord_reach: reach status of one hand's chord, from src/reach/.
 * Thresholds: Boyle, Boyle & Booker (2015), see docs/research/hand-span.md.
 */

import {
  assessChord,
  comfortableSpanCm,
  computeHandReach,
  justReachableSpanCm,
  shortfallCm,
} from '../../../../src/reach/reachModel.ts';
import { centerToCenterCm, spanPitches } from '../../../../src/reach/geometry.ts';

export const KEYBOARDS = ['conventional', 'DS6.0', 'DS5.5'] as const;
export type Keyboard = (typeof KEYBOARDS)[number];

export type ReachInput = {
  /** MIDI numbers (60 = middle C) or note names such as "C4", "F#3", "Bb2". */
  notes: Array<number | string>;
  /** The hand's 1-5 span (thumb tip to little finger tip), in cm. */
  spanCm: number;
  keyboard?: Keyboard;
};

export type ReachResult = {
  status: 'comfortable' | 'strain' | 'unreachable';
  keyboard: Keyboard;
  spanCm: number;
  /** Parsed notes, as MIDI numbers in the order given. */
  midi: number[];
  lowest: number;
  highest: number;
  /** Key-centre to key-centre distance between the lowest and highest note. */
  chordWidthCm: number;
  /** 1-5 span the chord needs to be just reachable (outer edge, with strain). */
  requiredJustCm: number;
  /** 1-5 span the chord needs to be reached without tension. */
  requiredComfortCm: number;
  /** cm of span still missing to just reach the chord; 0 when it can be reached. */
  missingToReachCm: number;
  /** cm of span still missing to play it comfortably; 0 when it is comfortable. */
  missingToComfortCm: number;
  /** The distance to quote: missingToReachCm when unreachable, missingToComfortCm when strained, else 0. */
  missingCm: number;
  source: string;
};

const SOURCE = 'Boyle, Boyle & Booker (2015), Pianist hand spans, 12th Australasian Piano Pedagogy Conference';
const STEP_SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C4" -> 60, "F#3" -> 54, "Bb2" -> 46. Octave numbering: C4 is middle C. */
export function parseNote(note: number | string): number {
  if (typeof note === 'number') {
    if (!Number.isInteger(note) || note < 0 || note > 127) throw new Error(`MIDI number out of range 0-127: ${note}`);
    return note;
  }
  const m = /^([A-Ga-g])([#♯b♭]{0,2})(-?\d)$/.exec(note.trim());
  if (!m) throw new Error(`Cannot read note "${note}". Use a MIDI number or a name like C4, F#3, Bb2.`);
  const alter = [...m[2]!].reduce((sum, ch) => sum + (ch === '#' || ch === '♯' ? 1 : -1), 0);
  const value = (Number(m[3]) + 1) * 12 + STEP_SEMITONES[m[1]!.toUpperCase()]! + alter;
  if (value < 0 || value > 127) throw new Error(`Note "${note}" is outside the MIDI range 0-127.`);
  return value;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

export function chordReach(input: ReachInput): ReachResult {
  if (input.notes.length === 0) throw new Error('notes must contain at least one note.');
  if (!Number.isFinite(input.spanCm) || input.spanCm <= 0 || input.spanCm > 40) {
    throw new Error('spanCm must be a number of centimetres between 0 and 40.');
  }
  const keyboard = input.keyboard ?? 'conventional';
  const midi = input.notes.map(parseNote);
  const reach = computeHandReach(input.spanCm, keyboard);
  const { low, high } = spanPitches(midi);
  const requiredJust = midi.length > 1 ? justReachableSpanCm(low, high, keyboard) : 0;
  const requiredComfort = midi.length > 1 ? comfortableSpanCm(low, high, keyboard) : 0;
  const missingToReach = shortfallCm(midi, reach, keyboard);
  const missingToComfort = Math.max(0, requiredComfort - reach.comfortableCm);
  const status = assessChord(midi, reach, keyboard);
  return {
    status,
    keyboard,
    spanCm: input.spanCm,
    midi,
    lowest: low,
    highest: high,
    chordWidthCm: round(centerToCenterCm(low, high, keyboard)),
    requiredJustCm: round(requiredJust),
    requiredComfortCm: round(requiredComfort),
    missingToReachCm: round(missingToReach),
    missingToComfortCm: round(status === 'comfortable' ? 0 : missingToComfort),
    missingCm: round(status === 'unreachable' ? missingToReach : status === 'strain' ? missingToComfort : 0),
    source: SOURCE,
  };
}

export function formatReach(r: ReachResult): string {
  const lines = [
    `${r.status.toUpperCase()} for a ${r.spanCm} cm span on the ${r.keyboard} keyboard`,
    `Notes (MIDI): ${r.midi.join(', ')}; width ${r.chordWidthCm} cm key centre to key centre`,
    `Needs ${r.requiredJustCm} cm to just reach, ${r.requiredComfortCm} cm to play comfortably`,
  ];
  if (r.status === 'unreachable') lines.push(`Missing ${r.missingCm} cm of span to reach it`);
  if (r.status === 'strain') lines.push(`Reachable with strain; missing ${r.missingCm} cm of span to play it comfortably`);
  lines.push(`Source: ${r.source}`);
  return lines.join('\n');
}
