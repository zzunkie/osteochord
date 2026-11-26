/**
 * Keyboard geometry and span-to-interval mapping.
 *
 * All numeric thresholds come from:
 *   Boyle, Boyle & Booker, "Pianist hand spans: gender and ethnic differences
 *   and implications for piano playing", Proceedings of the 12th Australasian
 *   Piano Pedagogy Conference, Melbourne, 2015.
 *   https://paskpiano.org/wp-content/uploads/2023/10/Boyle-Boyle-Booker-_APPCA-2015_Dec-2015.pdf
 *
 * No React, no browser APIs.
 */

import type { KeyboardSize, MidiPitch } from '../engine/types.ts';

// ---------------------------------------------------------------------------
// Octave widths (cm) — from the paper
// ---------------------------------------------------------------------------

/** Width of one octave (7 white keys) for each keyboard size, in cm. */
export const OCTAVE_WIDTH_CM: Record<KeyboardSize, number> = {
  'conventional': 16.5,  // 6.5 in
  'DS6.0':        15.2,  // 6.0 in
  'DS5.5':        14.1,  // 5.5 in
};

// ---------------------------------------------------------------------------
// White-key widths
// ---------------------------------------------------------------------------

/**
 * Width of a single white key for a given keyboard size, in cm.
 * One octave spans 7 white keys.
 */
export function whiteKeyWidthCm(keyboard: KeyboardSize): number {
  return OCTAVE_WIDTH_CM[keyboard] / 7;
}

// ---------------------------------------------------------------------------
// Chromatic helpers
// ---------------------------------------------------------------------------

/**
 * Chromatic pitch class (0–11, C=0).
 */
export function pitchClass(midi: MidiPitch): number {
  return ((midi % 12) + 12) % 12;
}

/** True if this pitch class is a white key. */
export function isWhiteKey(midi: MidiPitch): boolean {
  // White keys: C D E F G A B → pitch classes 0 2 4 5 7 9 11
  return [0, 2, 4, 5, 7, 9, 11].includes(pitchClass(midi));
}

/**
 * Number of white-key widths spanned between two MIDI pitches.
 *
 * This equals (number of distinct white keys in [low, high]) − 1, which is
 * the count used in the Boyle et al. table: an octave C–C covers 7 white-key
 * widths (not 8 inclusive keys), matching the table entry "7 → 16.5 cm".
 *
 * Returns 0 for a unison or when low === high.
 */
export function whiteKeySpan(low: MidiPitch, high: MidiPitch): number {
  if (low > high) return whiteKeySpan(high, low);
  if (low === high) return 0;
  let count = 0;
  for (let p = low; p <= high; p++) {
    if (isWhiteKey(p)) count++;
  }
  // Subtract 1: the table counts widths (gaps between keys), not inclusive endpoints.
  return Math.max(0, count - 1);
}

/**
 * Physical distance in cm between the outer edges of two keys on the
 * conventional keyboard, scaled to the chosen keyboard size.
 *
 * Uses the flat-span white-key table from the paper for white-key counts
 * 5–12; outside that range falls back to linear interpolation from the
 * per-white-key width.
 *
 * The paper explicitly notes these flat measures "do not equate to comfortable
 * playing".  Use centerToCenterCm + the calibrated allowances in reachModel.ts
 * for all reachability decisions.
 */
export function flatSpanCm(low: MidiPitch, high: MidiPitch, keyboard: KeyboardSize): number {
  const wk = whiteKeySpan(low, high);
  // Conventional-keyboard table from the paper (white keys → cm):
  // 5→11.7, 6→14.0, 7→16.5, 8→18.8, 9→21.2, 10→23.5, 11→25.9, 12→28.3
  const TABLE: Record<number, number> = {
    5: 11.7, 6: 14.0, 7: 16.5, 8: 18.8,
    9: 21.2, 10: 23.5, 11: 25.9, 12: 28.3,
  };
  const conventionalCm = TABLE[wk] ?? wk * whiteKeyWidthCm('conventional');
  // Scale proportionally for other keyboard sizes
  return conventionalCm * (OCTAVE_WIDTH_CM[keyboard] / OCTAVE_WIDTH_CM['conventional']);
}

// ---------------------------------------------------------------------------
// Key-centre positions and center-to-center distance
// ---------------------------------------------------------------------------

/**
 * Key centre positions within one octave, in units of white-key widths.
 *
 * White keys occupy sequential slots; black keys are placed midway between
 * their flanking white keys.  Pitch class 0 (C) has its centre at 0.5 wkw
 * from the left edge of the octave.
 *
 *   C=0, C#=1, D=2, D#=3, E=4, F=5, F#=6, G=7, G#=8, A=9, A#=10, B=11
 */
const KEY_CENTER_IN_WKW: Readonly<[number, number, number, number, number, number, number, number, number, number, number, number]> = [
  0.5,   // C  (0)
  1.0,   // C# (1) — midpoint between C and D white keys
  1.5,   // D  (2)
  2.0,   // D# (3) — midpoint between D and E white keys
  2.5,   // E  (4)
  3.5,   // F  (5)
  4.0,   // F# (6) — midpoint between F and G white keys
  4.5,   // G  (7)
  5.0,   // G# (8) — midpoint between G and A white keys
  5.5,   // A  (9)
  6.0,   // A# (10) — midpoint between A and B white keys
  6.5,   // B  (11)
];

/**
 * Physical position of the centre of a key, in cm, measured from the
 * left edge of MIDI pitch 0 (C-1), on the given keyboard.
 */
export function keyCenterPositionCm(midi: MidiPitch, keyboard: KeyboardSize): number {
  const wkw    = whiteKeyWidthCm(keyboard);
  const pc     = pitchClass(midi);
  const octave = Math.floor(midi / 12);
  return (octave * 7 + KEY_CENTER_IN_WKW[pc]) * wkw;
}

/**
 * Physical center-to-center distance in cm between two keys on the given keyboard.
 *
 * This is the primary distance measure used by the reach model.  It represents
 * the physical span a hand must cover when the fingers contact the centres of
 * the keys, and is calibrated against the Boyle et al. thresholds via the
 * allowance constants in reachModel.ts.
 *
 * Returns 0 for a unison.
 */
export function centerToCenterCm(low: MidiPitch, high: MidiPitch, keyboard: KeyboardSize): number {
  if (low > high) return centerToCenterCm(high, low, keyboard);
  return keyCenterPositionCm(high, keyboard) - keyCenterPositionCm(low, keyboard);
}

/**
 * Returns the MIDI pitches in a collection sorted ascending.
 */
export function sortedPitches(pitches: MidiPitch[]): MidiPitch[] {
  return [...pitches].sort((a, b) => a - b);
}

/**
 * Lowest and highest MIDI pitch in an array. Throws if the array is empty.
 */
export function spanPitches(pitches: MidiPitch[]): { low: MidiPitch; high: MidiPitch } {
  if (pitches.length === 0) throw new RangeError('spanPitches called with empty array');
  const sorted = sortedPitches(pitches);
  return { low: sorted[0]!, high: sorted[sorted.length - 1]! };
}
