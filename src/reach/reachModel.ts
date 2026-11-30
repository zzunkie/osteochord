/**
 * Per-hand reach limits and chord-reachability assessment.
 *
 * All numeric thresholds come from:
 *   Boyle, Boyle & Booker, "Pianist hand spans: gender and ethnic differences
 *   and implications for piano playing", Proceedings of the 12th Australasian
 *   Piano Pedagogy Conference, Melbourne, 2015.
 *
 * No React, no browser APIs.
 */

import { centerToCenterCm, spanPitches } from './geometry.ts';
import type { Chord, HandReach, KeyboardSize, MidiPitch, ReachStatus } from '../engine/types.ts';

// ---------------------------------------------------------------------------
// Allowance calibration — from the paper (section 7.2.2)
//
// The minimum 1-5 hand span required to reach an interval is modelled as:
//
//   required_span = centerToCenterCm(low, high) + allowance(c2c)
//
// where allowance(c2c) = JUST_ALLOWANCE_INTERCEPT + JUST_ALLOWANCE_SLOPE * c2c.
//
// This linear formula is fitted to the three calibration points from the paper:
//
//   Interval  Paper threshold  c2c (conventional)  Allowance
//   Octave    17.0 cm          16.5 cm              0.5000 cm
//   Ninth     19.3 cm          18.857 cm            0.4429 cm
//   Tenth     21.6 cm          21.214 cm            0.3857 cm
//
// The three allowances are exactly collinear (the c2c values are equally spaced
// and so are the thresholds), so the linear fit has zero residual error.
//
//   JUST_ALLOWANCE_INTERCEPT = 0.9 cm
//   JUST_ALLOWANCE_SLOPE     = -0.8/33 ≈ -0.02424
//
// (Derivation: slope = (0.3857 − 0.5) / (21.214 − 16.5) = −0.8/33;
//  intercept = 0.5 − slope × 16.5 = 0.9.)
//
// For reduced-size keyboards the key positions scale with OCTAVE_WIDTH_CM,
// so c2c shrinks proportionally. The allowance constants stay in physical cm
// (they represent the finger geometry overhead, not a keyboard measurement).
//
// ---------------------------------------------------------------------------
// Comfort threshold calibration
//
// The paper states "about 7.6 in [19.3 cm] is needed to move in from the outer
// edge [for octaves]" — meaning a 19.3 cm span is the minimum for playing
// octaves without uncomfortable outer-edge tension.
//
// Comfort allowance = 19.3 − c2c(octave, conventional) = 19.3 − 16.5 = 2.8 cm.
//
// Using a constant comfort allowance anchored to the octave (single calibration
// point):
//
//   comfort_required = centerToCenterCm(low, high) + COMFORT_ALLOWANCE
//
// The paper also states "around 8.5 in [21.6 cm] is needed to totally eliminate
// tension in fast octave playing."  That 21.6 cm figure governs fast passages,
// not individual chords; it is documented here for completeness but not used
// in single-chord assessment.
// ---------------------------------------------------------------------------

/** Just-reachable allowance intercept (cm). See calibration note above. */
const JUST_ALLOWANCE_INTERCEPT = 0.9;

/**
 * Just-reachable allowance slope (dimensionless, applied to c2c in cm).
 * Exact value: −0.8/33.
 */
const JUST_ALLOWANCE_SLOPE = -0.8 / 33;

/**
 * Comfort allowance (cm), constant, anchored to the octave.
 * comfort_required = c2c + COMFORT_ALLOWANCE.
 */
const COMFORT_ALLOWANCE = 2.8;

// ---------------------------------------------------------------------------
// Interval calibration thresholds — from the paper (section 7.2.2)
// All values are for the CONVENTIONAL keyboard.
// ---------------------------------------------------------------------------

/**
 * 1-5 span (thumb to little finger) thresholds for the conventional keyboard.
 * "Just reachable" = outer edge only, with considerable discomfort.
 *
 * Source: Boyle et al. 2015, section 7.2.2.
 */
const CONVENTIONAL_JUST_REACHABLE_CM = {
  octave: 17.0,
  ninth:  19.3,
  tenth:  21.6,
} as const;

/**
 * Minimum 1-5 span for comfortable (not outer-edge) octave playing.
 * The paper also notes ~21.6 cm is needed to eliminate tension in fast octave passages,
 * but that threshold governs passages, not single chords.
 *
 * Source: Boyle et al. 2015, section 7.2.2.
 */
const CONVENTIONAL_COMFORTABLE_OCTAVE_CM = 19.3;

// ---------------------------------------------------------------------------
// Allowance helpers
// ---------------------------------------------------------------------------

/**
 * Minimum 1-5 hand span (cm) required to just reach (outer-edge, with strain)
 * the interval between two MIDI pitches on the given keyboard.
 *
 * Uses the linear allowance formula calibrated to the three paper thresholds.
 * See the calibration note at the top of this file.
 */
export function justReachableSpanCm(low: MidiPitch, high: MidiPitch, keyboard: KeyboardSize): number {
  const c2c = centerToCenterCm(low, high, keyboard);
  return c2c + JUST_ALLOWANCE_INTERCEPT + JUST_ALLOWANCE_SLOPE * c2c;
}

/**
 * Minimum 1-5 hand span (cm) required to reach the interval comfortably
 * (not outer-edge, without tension) on the given keyboard.
 */
export function comfortableSpanCm(low: MidiPitch, high: MidiPitch, keyboard: KeyboardSize): number {
  const c2c = centerToCenterCm(low, high, keyboard);
  return c2c + COMFORT_ALLOWANCE;
}

// ---------------------------------------------------------------------------
// Reach-limit computation
// ---------------------------------------------------------------------------

/**
 * Compute the two reach limits for one hand given the user's 1-5 span
 * and their chosen keyboard size.
 *
 * Both limits are stored as the minimum span required to reach an octave on
 * the chosen keyboard, so they remain in physical cm and can be compared
 * directly against justReachableSpanCm / comfortableSpanCm output.
 *
 * "Just-reachable limit" = the user's raw physical span. The engine compares
 * this against justReachableSpanCm(low, high, keyboard) for each chord.
 *
 * "Comfortable limit" = the threshold at which octave playing is no longer
 * outer-edge (19.3 cm on a conventional keyboard), capped at the user's span
 * so the two limits are always ordered.
 *
 * @param span15Cm  User's 1-5 span in centimetres.
 * @param keyboard  Keyboard size; defaults to 'conventional'.
 */
export function computeHandReach(span15Cm: number, _keyboard: KeyboardSize = 'conventional'): HandReach {
  // The user's physical span is independent of keyboard size: the same hand
  // covers fewer centimetres on a narrower keyboard but the span itself doesn't
  // change. The keyboard parameter is kept for forward compatibility and
  // documentation clarity.
  const justReachableCm = span15Cm;
  const comfortableCm   = Math.min(CONVENTIONAL_COMFORTABLE_OCTAVE_CM, span15Cm);

  return { justReachableCm, comfortableCm };
}

// ---------------------------------------------------------------------------
// Chord assessment
// ---------------------------------------------------------------------------

/**
 * Assess whether a chord (array of MIDI pitches) is within reach.
 *
 * Uses the center-to-center distance + calibrated allowance formula to compute
 * the minimum 1-5 span required for the interval, then compares that against
 * the user's reach limits.
 *
 * @param pitches   MIDI pitch numbers of the simultaneous notes.
 * @param reach     The HandReach for this hand.
 * @param keyboard  Keyboard size (affects key positions and therefore c2c).
 */
export function assessChord(
  pitches: MidiPitch[],
  reach: HandReach,
  keyboard: KeyboardSize = 'conventional',
): ReachStatus {
  if (pitches.length <= 1) return 'comfortable';

  const { low, high } = spanPitches(pitches);
  const requiredJust      = justReachableSpanCm(low, high, keyboard);
  const requiredComfort   = comfortableSpanCm(low, high, keyboard);

  // Use a 1e-9 cm tolerance to absorb floating-point rounding in the
  // allowance formula.  The physical precision of any hand measurement is
  // at best ±1 mm (0.1 cm), so sub-nanometre tolerance is irrelevant.
  const FP_EPSILON = 1e-9;
  if (reach.justReachableCm < requiredJust    - FP_EPSILON) return 'unreachable';
  if (reach.comfortableCm   < requiredComfort - FP_EPSILON) return 'strain';
  return 'comfortable';
}

/**
 * True when every chord in the given array fits within the hand's just-reachable limit.
 */
export function chordFits(chord: Chord, reach: HandReach, keyboard: KeyboardSize = 'conventional'): boolean {
  return assessChord(chord.notes.map(n => n.pitch), reach, keyboard) !== 'unreachable';
}

/**
 * Physical center-to-center width in cm of a chord on the given keyboard.
 * Returns 0 for a chord with 0 or 1 notes.
 */
export function chordWidthCm(chord: Chord, keyboard: KeyboardSize = 'conventional'): number {
  const pitches = chord.notes.map(n => n.pitch);
  if (pitches.length <= 1) return 0;
  const { low, high } = spanPitches(pitches);
  return centerToCenterCm(low, high, keyboard);
}

// ---------------------------------------------------------------------------
// Stretch measures for the skeleton hand
// ---------------------------------------------------------------------------

/**
 * Widest key-centre to key-centre distance (cm) the hand can just cover.
 * This inverts the just-reachable formula above:
 *   span = c2c + INTERCEPT + SLOPE * c2c  ⇒  c2c = (span − INTERCEPT) / (1 + SLOPE).
 * The allowances are in physical cm, so the result holds on every keyboard size.
 */
export function maxCenterToCenterCm(reach: HandReach): number {
  return Math.max(0, (reach.justReachableCm - JUST_ALLOWANCE_INTERCEPT) / (1 + JUST_ALLOWANCE_SLOPE));
}

/**
 * How many cm of 1-5 span the chord needs beyond the hand's just-reachable
 * limit. 0 when the chord can be reached (or has one note).
 */
export function shortfallCm(pitches: MidiPitch[], reach: HandReach, keyboard: KeyboardSize = 'conventional'): number {
  if (pitches.length <= 1) return 0;
  const { low, high } = spanPitches(pitches);
  return Math.max(0, justReachableSpanCm(low, high, keyboard) - reach.justReachableCm);
}

/**
 * The span the chord asks for, as a fraction of the hand's just-reachable
 * limit: 0 for one note, 1 at the limit, above 1 when it is out of reach.
 */
export function stretchFraction(pitches: MidiPitch[], reach: HandReach, keyboard: KeyboardSize = 'conventional'): number {
  if (pitches.length <= 1 || reach.justReachableCm <= 0) return 0;
  const { low, high } = spanPitches(pitches);
  return justReachableSpanCm(low, high, keyboard) / reach.justReachableCm;
}

/**
 * The 1-5 span needed to just reach an octave, a ninth and a tenth on the
 * given keyboard (white-key intervals from C). On the conventional keyboard
 * these are the paper's 17.0, 19.3 and 21.6 cm (Boyle et al. 2015, 7.2.2); on
 * a reduced-size keyboard the key positions shrink, so less span is needed.
 */
export function intervalSpansCm(keyboard: KeyboardSize = 'conventional'): { octave: number; ninth: number; tenth: number } {
  return {
    octave: justReachableSpanCm(60, 72, keyboard),
    ninth: justReachableSpanCm(60, 74, keyboard),
    tenth: justReachableSpanCm(60, 76, keyboard),
  };
}

// ---------------------------------------------------------------------------
// Average spans — from the paper (473 adult pianists)
// ---------------------------------------------------------------------------

/**
 * Mean 1-5 span of the adult pianists measured: females 7.9 in (20.1 cm),
 * males 8.9 in (22.6 cm).
 *
 * Source: Boyle et al. 2015 (docs/research/hand-span.md, "Who is affected").
 */
export const AVERAGE_SPAN_CM = {
  woman: 20.1,
  man: 22.6,
} as const;

// ---------------------------------------------------------------------------
// Re-export calibration constants for use in tests and UI copy
// ---------------------------------------------------------------------------
export {
  CONVENTIONAL_JUST_REACHABLE_CM,
  CONVENTIONAL_COMFORTABLE_OCTAVE_CM,
  JUST_ALLOWANCE_INTERCEPT,
  JUST_ALLOWANCE_SLOPE,
  COMFORT_ALLOWANCE,
};
