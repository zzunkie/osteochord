/**
 * Task 22.1, Property 13 (integration): for any Moment[], the problem bars the
 * screen lists, from `assessScore` and `problemBars`, are exactly the bars
 * that hold a chord with strain or one that is too wide.
 *
 * The expected bars are worked out here straight from `assessChord`, apart
 * from `assessScore`, so a wrong status or a lost chord shows up.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { problemBars } from '../components/ProblemList.tsx';
import { assessScore } from '../engine/xray.ts';
import type { Hand, KeyboardSize, Moment } from '../engine/types.ts';
import { assessChord, computeHandReach } from '../reach/reachModel.ts';

const arbKeyboard = fc.constantFrom<KeyboardSize>('conventional', 'DS6.0', 'DS5.5');
const arbSpanCm = fc.double({ min: 14, max: 28, noNaN: true });

const arbChord = (hand: Hand, low: number, high: number) =>
  fc.option(
    fc
      .uniqueArray(fc.integer({ min: low, max: high }), { minLength: 1, maxLength: 6 })
      .map(pitches => ({ hand, beatOffset: 0, notes: pitches.map(pitch => ({ pitch, durationBeats: 1 })) })),
    { nil: null },
  );

const arbMoments: fc.Arbitrary<Moment[]> = fc
  .uniqueArray(
    fc.record({
      bar: fc.integer({ min: 0, max: 12 }),
      beatOffset: fc.constantFrom(0, 1, 2, 3),
      right: arbChord('right', 48, 96),
      left: arbChord('left', 24, 72),
    }),
    { maxLength: 30, selector: m => `${m.bar}|${m.beatOffset}` },
  )
  .map(ms =>
    ms
      .map(m => ({
        ...m,
        right: m.right && { ...m.right, beatOffset: m.beatOffset },
        left: m.left && { ...m.left, beatOffset: m.beatOffset },
      }))
      .sort((a, b) => a.bar - b.bar || a.beatOffset - b.beatOffset),
  );

describe('Property 13 (integration): problem list completeness for a whole score', () => {
  // Feature: score-xray, Property 13: Problem list completeness
  it('the problem bars are exactly the bars with a chord that is a stretch or too wide', () => {
    fc.assert(
      fc.property(arbMoments, arbSpanCm, arbSpanCm, arbKeyboard, (moments, rightSpan, leftSpan, keyboard) => {
        const reach = { right: computeHandReach(rightSpan, keyboard), left: computeHandReach(leftSpan, keyboard) };
        const listed = problemBars(assessScore(moments, reach, keyboard));

        const expected = new Map<string, number>();
        for (const m of moments) {
          for (const hand of ['right', 'left'] as const) {
            const chord = m[hand];
            if (!chord) continue;
            const status = assessChord(chord.notes.map(n => n.pitch), reach[hand], keyboard);
            if (status === 'comfortable') continue;
            const key = `${m.bar}|${hand}|${status}`;
            expected.set(key, (expected.get(key) ?? 0) + 1);
          }
        }

        const got = new Map(listed.map(p => [`${p.bar}|${p.hand}|${p.status}`, p.chordCount]));
        expect(got).toEqual(expected);
        expect(listed).toHaveLength(expected.size);
        // No bar that only has comfortable chords is listed.
        const comfortableOnly = (bar: number, hand: Hand) =>
          moments.filter(m => m.bar === bar).every(m => {
            const chord = m[hand];
            return !chord || assessChord(chord.notes.map(n => n.pitch), reach[hand], keyboard) === 'comfortable';
          });
        expect(listed.some(p => comfortableOnly(p.bar, p.hand))).toBe(false);
      }),
      { numRuns: 300 },
    );
  });
});
