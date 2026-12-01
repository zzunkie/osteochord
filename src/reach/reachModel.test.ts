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
  EDGE_OF_REACH_CM,
  formatCm,
} from './reachModel.ts';
import { centerToCenterCm } from './geometry.ts';
import type { KeyboardSize } from '../engine/types.ts';
import { runs } from '../testRuns.ts';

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

  // The paper reports spans to 0.1 inch (0.25 cm), so a chord up to 0.25 cm past the
  // threshold is at the edge of reach ("strain"), not too wide. Thresholds below are
  // each tested 0.3 cm below (too wide), 0.2 cm below (edge) and at the threshold.
  it('octave is too wide at 16.7 cm, at the edge at 16.8 cm and reachable at 17.0 cm', () => {
    // Paper: "just playable from 1-5 span of 6.7 in (17.0 cm)" — outer edge.
    expect(assessChord([60, 72], computeHandReach(16.7, 'conventional'), 'conventional')).toBe('unreachable');
    expect(assessChord([60, 72], computeHandReach(16.8, 'conventional'), 'conventional')).toBe('strain');
    expect(assessChord([60, 72], computeHandReach(17.0, 'conventional'), 'conventional')).toBe('strain');
  });

  it('white-key ninth is too wide at 19.0 cm, at the edge at 19.1 cm and reachable at 19.3 cm', () => {
    // Paper: "just playable from 1-5 span of 7.6 in (19.3 cm)" — outer edge.
    expect(assessChord([60, 74], computeHandReach(19.0, 'conventional'), 'conventional')).toBe('unreachable');
    expect(assessChord([60, 74], computeHandReach(19.1, 'conventional'), 'conventional')).toBe('strain');
    expect(assessChord([60, 74], computeHandReach(19.3, 'conventional'), 'conventional')).toBe('strain');
  });

  it('white-key tenth is too wide at 21.3 cm, at the edge at 21.4 cm and reachable at 21.6 cm', () => {
    // Paper: "just playable from 1-5 span of 8.5 in (21.6 cm)" — outer edge.
    expect(assessChord([60, 76], computeHandReach(21.3, 'conventional'), 'conventional')).toBe('unreachable');
    expect(assessChord([60, 76], computeHandReach(21.4, 'conventional'), 'conventional')).toBe('strain');
    expect(assessChord([60, 76], computeHandReach(21.6, 'conventional'), 'conventional')).toBe('strain');
  });
});

describe('measurement precision — the edge of reach', () => {
  it('a shortfall of exactly 0.25 cm is "strain"; just over it is "too wide"', () => {
    const need = justReachableSpanCm(60, 72, 'conventional'); // 17.0
    expect(assessChord([60, 72], computeHandReach(need - EDGE_OF_REACH_CM, 'conventional'), 'conventional')).toBe('strain');
    expect(assessChord([60, 72], computeHandReach(need - EDGE_OF_REACH_CM - 0.01, 'conventional'), 'conventional')).toBe('unreachable');
  });

  it('the tolerance is 0.1 inch, the precision of the paper (0.25 cm)', () => {
    expect(EDGE_OF_REACH_CM).toBe(0.25);
  });

  it('a chord at most 0.25 cm short is strain on every keyboard size, otherwise too wide', () => {
    fc.assert(
      fc.property(arbKeyboard, fc.integer({ min: 21, max: 96 }), fc.integer({ min: 1, max: 24 }), fc.float({ min: -1, max: 1, noNaN: true }), (kb, low, width, off) => {
        const need = justReachableSpanCm(low, low + width, kb);
        const status = assessChord([low, low + width], computeHandReach(need + off, kb), kb);
        // Keep clear of the exact boundary, where floating point decides.
        if (Math.abs(off + EDGE_OF_REACH_CM) < 1e-6) return true;
        return (status === 'unreachable') === (off < -EDGE_OF_REACH_CM);
      }),
      { numRuns: runs(300) },
    );
  });
});

describe('formatCm — one rounding for every centimetre value on screen', () => {
  it('rounds half up to one decimal: 2.65 is 2.7', () => {
    expect(formatCm(2.65)).toBe('2.7');
    expect(formatCm(0.05)).toBe('0.1');
    expect(formatCm(1.25)).toBe('1.3');
    expect(formatCm(2.649)).toBe('2.6');
    expect(formatCm(0)).toBe('0.0');
    expect(formatCm(19.3)).toBe('19.3');
    expect(formatCm(20.1)).toBe('20.1');
  });

  it('gives the nearest tenth for every hundredth, a tie going up', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5000 }), hundredths => {
        const expected = (Math.floor((hundredths + 5) / 10) / 10).toFixed(1);
        return formatCm(hundredths / 100) === expected;
      }),
      { numRuns: runs(500) },
    );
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

  it('comfortableCm is the user span, whatever the span', () => {
    for (const span of [14, 18.0, 19.3, 22.0, 24, 30]) {
      const reach = computeHandReach(span, 'conventional');
      expect(reach.comfortableCm).toBe(span);
      expect(reach.comfortableCm).toBe(reach.justReachableCm);
    }
  });
});

describe('comfortable limit — the 19.3 cm comfortable octave is not a cap', () => {
  // C4–D5 is a ninth: it needs comfortableSpanCm = 18.857 + 2.8 = 21.66 cm.
  it('a 24 cm and a 30 cm hand play a ninth (C4–D5) comfortably', () => {
    expect(comfortableSpanCm(60, 74, 'conventional')).toBeCloseTo(21.657, 3);
    for (const span of [22, 24, 30]) {
      expect(assessChord([60, 74], computeHandReach(span, 'conventional'), 'conventional')).toBe('comfortable');
    }
  });

  it('a 21.5 cm hand still strains on that ninth, since it needs 21.66 cm', () => {
    expect(assessChord([60, 74], computeHandReach(21.5, 'conventional'), 'conventional')).toBe('strain');
  });

  it('a 30 cm hand plays any interval of the keyboard that fits in 30 cm comfortably, including a tenth and a twelfth', () => {
    const reach = computeHandReach(30, 'conventional');
    expect(assessChord([60, 76], reach, 'conventional')).toBe('comfortable');
    expect(assessChord([60, 79], reach, 'conventional')).toBe('comfortable');
  });

  // Feature: reach-fixes, Property: comfort grows with span
  it('a larger span is never less comfortable than a smaller one for the same chord', () => {
    const rank = { comfortable: 0, strain: 1, unreachable: 2 };
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 21, max: 108 }), { minLength: 1, maxLength: 6 }),
        arbSpan,
        arbSpan,
        arbKeyboard,
        (pitches, a, b, keyboard) => {
          const small = assessChord(pitches, computeHandReach(Math.min(a, b), keyboard), keyboard);
          const large = assessChord(pitches, computeHandReach(Math.max(a, b), keyboard), keyboard);
          // Comfortable stays comfortable, and the order of the three statuses never gets worse.
          return rank[large] <= rank[small] && (small !== 'comfortable' || large === 'comfortable');
        },
      ),
      { numRuns: runs(500) },
    );
  });

  // Feature: reach-fixes, Property: every chord has a span at which it is comfortable
  it('for any chord there is a span at which it is comfortable (its comfortable span), and any larger span too', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 21, max: 108 }), { minLength: 1, maxLength: 8 }),
        fc.float({ min: 0, max: 15, noNaN: true }),
        arbKeyboard,
        (pitches, extra, keyboard) => {
          const low = Math.min(...pitches);
          const high = Math.max(...pitches);
          const needed = pitches.length < 2 ? 0 : comfortableSpanCm(low, high, keyboard);
          return assessChord(pitches, computeHandReach(needed, keyboard), keyboard) === 'comfortable'
            && assessChord(pitches, computeHandReach(needed + extra, keyboard), keyboard) === 'comfortable';
        },
      ),
      { numRuns: runs(500) },
    );
  });

  it('a comfortable chord is never worse than reachable (the two limits stay ordered)', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 21, max: 108 }), { minLength: 2, maxLength: 6 }),
        arbSpan,
        arbKeyboard,
        (pitches, span, keyboard) => {
          const reach = computeHandReach(span, keyboard);
          const { low, high } = { low: Math.min(...pitches), high: Math.max(...pitches) };
          // comfortable needs more span than just reachable, so comfortable implies reachable.
          return comfortableSpanCm(low, high, keyboard) >= justReachableSpanCm(low, high, keyboard)
            && (assessChord(pitches, reach, keyboard) !== 'comfortable' || reach.justReachableCm >= justReachableSpanCm(low, high, keyboard) - EDGE_OF_REACH_CM);
        },
      ),
      { numRuns: runs(300) },
    );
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
      { numRuns: runs(300) },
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
      { numRuns: runs(300) },
    );
  });

  // Feature: score-xray, Property 7: Monotonicity
  it('comfortableCm is never greater than justReachableCm, for all spans in [10, 30] and all keyboard sizes', () => {
    fc.assert(
      fc.property(arbSpan, arbKeyboard, (span, keyboard) => {
        const reach = computeHandReach(span, keyboard);
        return reach.comfortableCm <= reach.justReachableCm + 1e-9;
      }),
      { numRuns: runs(300) },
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
      { numRuns: runs(300) },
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
      { numRuns: runs(100) },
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
      { numRuns: runs(300) },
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

  it('a chord is too wide exactly when its shortfall is more than the edge-of-reach tolerance', () => {
    fc.assert(
      fc.property(arbSpan, arbKeyboard, fc.integer({ min: 21, max: 96 }), fc.integer({ min: 1, max: 24 }), (span, kb, low, width) => {
        const reach = computeHandReach(span, kb);
        const pitches = [low, low + width];
        const unreachable = assessChord(pitches, reach, kb) === 'unreachable';
        const shortfall = shortfallCm(pitches, reach, kb);
        // The exact boundary is decided by floating point; keep clear of it.
        if (Math.abs(shortfall - EDGE_OF_REACH_CM) < 1e-6) return;
        expect(shortfall > EDGE_OF_REACH_CM).toBe(unreachable);
        // The span asked for is more than the span the hand has exactly when the shortfall is positive.
        expect(stretchFraction(pitches, reach, kb) > 1 + 1e-9).toBe(shortfall > 1e-9);
      }),
      { numRuns: runs(300) },
    );
  });

  it('a distance within the widest distance the span covers is reachable, and a too-wide chord is beyond it', () => {
    fc.assert(
      fc.property(arbSpan, arbKeyboard, fc.integer({ min: 21, max: 96 }), fc.integer({ min: 1, max: 24 }), (span, kb, low, width) => {
        const reach = computeHandReach(span, kb);
        const status = assessChord([low, low + width], reach, kb);
        if (centerToCenterCm(low, low + width, kb) <= maxCenterToCenterCm(reach) + 1e-9) expect(status).not.toBe('unreachable');
        if (status === 'unreachable') expect(centerToCenterCm(low, low + width, kb)).toBeGreaterThan(maxCenterToCenterCm(reach));
      }),
      { numRuns: runs(300) },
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
