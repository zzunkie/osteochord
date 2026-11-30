/**
 * Tests for the reach model.
 *
 * Covers calibration spot-checks, keyboard-scaling behaviour, and
 * property-based monotonicity tests.
 *
 * All numeric thresholds from:
 *   Boyle, Boyle & Booker, "Pianist hand spans: gender and ethnic differences
 *   and implications for piano playing", 12th APPCA Conference, Melbourne, 2015.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  computeHandReach,
  assessChord,
  justReachableSpanCm,
  comfortableSpanCm,
  CONVENTIONAL_JUST_REACHABLE_CM,
  CONVENTIONAL_COMFORTABLE_OCTAVE_CM,
  JUST_ALLOWANCE_INTERCEPT,
  JUST_ALLOWANCE_SLOPE,
  COMFORT_ALLOWANCE,
  maxCenterToCenterCm,
  shortfallCm,
  stretchFraction,
  intervalSpansCm,
} from './reachModel.ts';
import { centerToCenterCm } from './geometry.ts';
import type { KeyboardSize } from '../engine/types.ts';

const arbKeyboard = fc.constantFrom<KeyboardSize>('conventional', 'DS6.0', 'DS5.5');
const arbSpan = fc.float({ min: 10, max: 30, noNaN: true });

// ---------------------------------------------------------------------------
// Allowance-formula calibration pin tests
//
// These pin the exact span thresholds the paper specifies for three white-key
// intervals on the conventional keyboard.  The formula is:
//   required = c2c + JUST_ALLOWANCE_INTERCEPT + JUST_ALLOWANCE_SLOPE * c2c
// Fit is linear and exact (zero residual) for all three calibration points.
// ---------------------------------------------------------------------------

describe('calibration — just-reachable thresholds (conventional keyboard)', () => {
  // MIDI pitches: C4=60, D5=74, E5=76
  // Octave: C4–C5 (60–72), Ninth: C4–D5 (60–74), Tenth: C4–E5 (60–76)

  it('octave is unreachable at 16.9 cm and reachable at 17.0 cm', () => {
    // Paper: "just playable from 1-5 span of 6.7 in (17.0 cm)" — outer edge.
    const reach169 = computeHandReach(16.9, 'conventional');
    const reach170 = computeHandReach(17.0, 'conventional');
    expect(assessChord([60, 72], reach169, 'conventional')).toBe('unreachable');
    expect(assessChord([60, 72], reach170, 'conventional')).not.toBe('unreachable');
  });

  it('white-key ninth is unreachable at 19.2 cm and reachable at 19.3 cm', () => {
    // Paper: "just playable from 1-5 span of 7.6 in (19.3 cm)" — outer edge.
    const reach192 = computeHandReach(19.2, 'conventional');
    const reach193 = computeHandReach(19.3, 'conventional');
    expect(assessChord([60, 74], reach192, 'conventional')).toBe('unreachable');
    expect(assessChord([60, 74], reach193, 'conventional')).not.toBe('unreachable');
  });

  it('white-key tenth is unreachable at 21.5 cm and reachable at 21.6 cm', () => {
    // Paper: "just playable from 1-5 span of 8.5 in (21.6 cm)" — outer edge.
    const reach215 = computeHandReach(21.5, 'conventional');
    const reach216 = computeHandReach(21.6, 'conventional');
    expect(assessChord([60, 76], reach215, 'conventional')).toBe('unreachable');
    expect(assessChord([60, 76], reach216, 'conventional')).not.toBe('unreachable');
  });
});

describe('calibration — comfortable threshold (conventional keyboard)', () => {
  it('octave is strained at 19.2 cm and comfortable at 19.3 cm', () => {
    // Paper: "about 7.6 in [19.3 cm] is needed to move in from the outer edge
    // for octaves."  Below 19.3 cm the player must use the outer edge → strain.
    const reach192 = computeHandReach(19.2, 'conventional');
    const reach193 = computeHandReach(19.3, 'conventional');
    expect(assessChord([60, 72], reach192, 'conventional')).toBe('strain');
    expect(assessChord([60, 72], reach193, 'conventional')).toBe('comfortable');
  });
});

describe('calibration — allowance constants', () => {
  it('the linear allowance formula reproduces the paper octave threshold exactly', () => {
    const c2c = centerToCenterCm(60, 72, 'conventional'); // octave
    const required = c2c + JUST_ALLOWANCE_INTERCEPT + JUST_ALLOWANCE_SLOPE * c2c;
    expect(required).toBeCloseTo(CONVENTIONAL_JUST_REACHABLE_CM.octave, 4);
  });

  it('the linear allowance formula reproduces the paper ninth threshold exactly', () => {
    const c2c = centerToCenterCm(60, 74, 'conventional'); // ninth
    const required = c2c + JUST_ALLOWANCE_INTERCEPT + JUST_ALLOWANCE_SLOPE * c2c;
    expect(required).toBeCloseTo(CONVENTIONAL_JUST_REACHABLE_CM.ninth, 4);
  });

  it('the linear allowance formula reproduces the paper tenth threshold exactly', () => {
    const c2c = centerToCenterCm(60, 76, 'conventional'); // tenth
    const required = c2c + JUST_ALLOWANCE_INTERCEPT + JUST_ALLOWANCE_SLOPE * c2c;
    expect(required).toBeCloseTo(CONVENTIONAL_JUST_REACHABLE_CM.tenth, 4);
  });

  it('the comfort allowance produces the paper octave comfort threshold exactly', () => {
    const c2c = centerToCenterCm(60, 72, 'conventional'); // octave
    const required = c2c + COMFORT_ALLOWANCE;
    expect(required).toBeCloseTo(CONVENTIONAL_COMFORTABLE_OCTAVE_CM, 4);
  });

  it('justReachableSpanCm matches the paper for octave/ninth/tenth on conventional', () => {
    expect(justReachableSpanCm(60, 72, 'conventional')).toBeCloseTo(17.0, 4);
    expect(justReachableSpanCm(60, 74, 'conventional')).toBeCloseTo(19.3, 4);
    expect(justReachableSpanCm(60, 76, 'conventional')).toBeCloseTo(21.6, 4);
  });

  it('comfortableSpanCm matches 19.3 cm for the octave on conventional', () => {
    expect(comfortableSpanCm(60, 72, 'conventional')).toBeCloseTo(19.3, 4);
  });
});

// ---------------------------------------------------------------------------
// computeHandReach
// ---------------------------------------------------------------------------

describe('computeHandReach — conventional keyboard', () => {
  it('justReachableCm equals the user span', () => {
    const reach = computeHandReach(20.0, 'conventional');
    expect(reach.justReachableCm).toBeCloseTo(20.0, 5);
  });

  it('comfortableCm is capped at justReachableCm when span < 19.3 cm', () => {
    const reach = computeHandReach(18.0, 'conventional');
    expect(reach.comfortableCm).toBeLessThanOrEqual(reach.justReachableCm);
    expect(reach.comfortableCm).toBeCloseTo(18.0, 5);
  });

  it('comfortableCm is capped at the comfort threshold (19.3 cm) when span > 19.3 cm', () => {
    const reach = computeHandReach(22.0, 'conventional');
    expect(reach.comfortableCm).toBeCloseTo(19.3, 5);
    expect(reach.comfortableCm).toBeLessThanOrEqual(reach.justReachableCm);
  });

  it('comfortableCm equals justReachableCm at the comfort boundary (19.3 cm)', () => {
    const reach = computeHandReach(19.3, 'conventional');
    expect(reach.comfortableCm).toBeCloseTo(reach.justReachableCm, 5);
  });
});

describe('computeHandReach — keyboard scaling', () => {
  it('a smaller keyboard makes the same interval physically narrower', () => {
    // c2c for an octave on DS5.5 is proportionally smaller than on conventional.
    const c2cConventional = centerToCenterCm(60, 72, 'conventional');
    const c2cDS55         = centerToCenterCm(60, 72, 'DS5.5');
    expect(c2cDS55).toBeLessThan(c2cConventional);
  });

  it('a note pair that is unreachable conventionally may be reachable on DS5.5', () => {
    // User has a 16.9 cm span — an octave on the conventional keyboard is out
    // of reach (requires 17.0 cm), but the same C4–C5 on DS5.5 requires only
    // justReachableSpanCm(60, 72, 'DS5.5') which is proportionally smaller.
    const span   = 16.9;
    const reach  = computeHandReach(span, 'DS5.5');
    const status = assessChord([60, 72], reach, 'DS5.5');
    expect(status).not.toBe('unreachable');
  });
});

// ---------------------------------------------------------------------------
// Property: justReachableCm is monotone in span
// ---------------------------------------------------------------------------

describe('computeHandReach — monotonicity', () => {
  // Feature: score-xray, Property 7: Monotonicity
  it('a larger span always gives a larger or equal justReachableCm, on every keyboard size', () => {
    fc.assert(
      fc.property(arbSpan, arbSpan, arbKeyboard, (spanA, spanB, keyboard) => {
        const a = computeHandReach(spanA, keyboard);
        const b = computeHandReach(spanB, keyboard);
        if (spanA <= spanB) {
          return a.justReachableCm <= b.justReachableCm + 1e-9;
        }
        return a.justReachableCm >= b.justReachableCm - 1e-9;
      }),
      { numRuns: 300 },
    );
  });

  // Feature: score-xray, Property 7: Monotonicity
  it('a larger span always gives a larger or equal comfortableCm, on every keyboard size', () => {
    fc.assert(
      fc.property(arbSpan, arbSpan, arbKeyboard, (spanA, spanB, keyboard) => {
        const small = computeHandReach(Math.min(spanA, spanB), keyboard);
        const large = computeHandReach(Math.max(spanA, spanB), keyboard);
        return small.comfortableCm <= large.comfortableCm + 1e-9;
      }),
      { numRuns: 300 },
    );
  });

  // Feature: score-xray, Property 7: Monotonicity
  it('comfortableCm is never greater than justReachableCm, for all spans in [10, 30] and all keyboard sizes', () => {
    fc.assert(
      fc.property(arbSpan, arbKeyboard, (span, keyboard) => {
        const reach = computeHandReach(span, keyboard);
        return reach.comfortableCm <= reach.justReachableCm + 1e-9;
      }),
      { numRuns: 300 },
    );
  });
});

// ---------------------------------------------------------------------------
// assessChord
// ---------------------------------------------------------------------------

describe('assessChord', () => {
  // Guards the single-note case that Properties 1-3 in rewriter.test.ts rely on.
  it('a single note is always comfortable, on every keyboard size', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 21, max: 108 }),
        arbSpan,
        arbKeyboard,
        (pitch, span, keyboard) => {
          const reach = computeHandReach(span, keyboard);
          return assessChord([pitch], reach, keyboard) === 'comfortable';
        },
      ),
      { numRuns: 300 },
    );
  });

  it('an empty pitch array is always comfortable', () => {
    const reach = computeHandReach(20, 'conventional');
    expect(assessChord([], reach, 'conventional')).toBe('comfortable');
  });

  it('a wider chord is never assessed as more reachable than a narrower one', () => {
    // With identical reach, C4–C5 (octave) must not be rated more reachable
    // than C4–B4 (major seventh).
    fc.assert(
      fc.property(
        fc.float({ min: 14, max: 25, noNaN: true }),
        arbKeyboard,
        (span, keyboard) => {
          const reach     = computeHandReach(span, keyboard);
          const statusOct = assessChord([60, 72], reach, keyboard); // octave
          const statusSev = assessChord([60, 71], reach, keyboard); // maj 7th
          const rank = { comfortable: 0, strain: 1, unreachable: 2 };
          return rank[statusOct] >= rank[statusSev];
        },
      ),
    );
  });

  it('a larger span never makes the same chord harder to reach', () => {
    const rank = { comfortable: 0, strain: 1, unreachable: 2 };
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 21, max: 108 }), { minLength: 1, maxLength: 6 }),
        arbSpan,
        arbSpan,
        arbKeyboard,
        (pitches, spanA, spanB, keyboard) => {
          const small = assessChord(pitches, computeHandReach(Math.min(spanA, spanB), keyboard), keyboard);
          const large = assessChord(pitches, computeHandReach(Math.max(spanA, spanB), keyboard), keyboard);
          return rank[large] <= rank[small];
        },
      ),
      { numRuns: 300 },
    );
  });
});

// ---------------------------------------------------------------------------
// Stretch measures used by the skeleton hand
// ---------------------------------------------------------------------------

describe('maxCenterToCenterCm, shortfallCm and stretchFraction', () => {
  it('a 17.0 cm span just covers an octave on the conventional keyboard', () => {
    const reach = computeHandReach(17.0);
    expect(maxCenterToCenterCm(reach)).toBeCloseTo(centerToCenterCm(60, 72, 'conventional'), 9);
    expect(shortfallCm([60, 72], reach)).toBeCloseTo(0, 9);
    expect(stretchFraction([60, 72], reach)).toBeCloseTo(1, 9);
  });

  it('an 18.0 cm span is 1.3 cm short of a tenth (21.6 cm, Boyle et al. 2015)', () => {
    const reach = computeHandReach(18.0);
    expect(shortfallCm([60, 76], reach)).toBeCloseTo(CONVENTIONAL_JUST_REACHABLE_CM.tenth - 18.0, 9);
  });

  it('a single note asks for nothing', () => {
    const reach = computeHandReach(18.0);
    expect(shortfallCm([60], reach)).toBe(0);
    expect(stretchFraction([60], reach)).toBe(0);
  });

  it('shortfall is positive exactly when the chord is unreachable', () => {
    fc.assert(
      fc.property(arbSpan, arbKeyboard, fc.integer({ min: 21, max: 96 }), fc.integer({ min: 1, max: 24 }), (span, kb, low, width) => {
        const reach = computeHandReach(span, kb);
        const pitches = [low, low + width];
        const unreachable = assessChord(pitches, reach, kb) === 'unreachable';
        expect(shortfallCm(pitches, reach, kb) > 1e-9).toBe(unreachable);
        expect(stretchFraction(pitches, reach, kb) > 1 + 1e-9).toBe(unreachable);
      }),
      { numRuns: 300 },
    );
  });

  it('the widest reachable distance is reachable and anything wider is not', () => {
    fc.assert(
      fc.property(arbSpan, arbKeyboard, fc.integer({ min: 21, max: 96 }), fc.integer({ min: 1, max: 24 }), (span, kb, low, width) => {
        const reach = computeHandReach(span, kb);
        const fits = centerToCenterCm(low, low + width, kb) <= maxCenterToCenterCm(reach) + 1e-9;
        expect(fits).toBe(assessChord([low, low + width], reach, kb) !== 'unreachable');
      }),
      { numRuns: 300 },
    );
  });
});

describe('intervalSpansCm', () => {
  it('gives the paper thresholds on the conventional keyboard', () => {
    const spans = intervalSpansCm('conventional');
    expect(spans.octave).toBeCloseTo(CONVENTIONAL_JUST_REACHABLE_CM.octave, 6);
    expect(spans.ninth).toBeCloseTo(CONVENTIONAL_JUST_REACHABLE_CM.ninth, 6);
    expect(spans.tenth).toBeCloseTo(CONVENTIONAL_JUST_REACHABLE_CM.tenth, 6);
  });

  it('needs less span on a reduced-size keyboard', () => {
    expect(intervalSpansCm('DS5.5').tenth).toBeLessThan(intervalSpansCm('DS6.0').tenth);
    expect(intervalSpansCm('DS6.0').tenth).toBeLessThan(intervalSpansCm('conventional').tenth);
  });
});
