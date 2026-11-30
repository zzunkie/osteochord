import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { keyCenterPositionCm } from '../reach/geometry.ts';
import { assessChord, computeHandReach, maxCenterToCenterCm } from '../reach/reachModel.ts';
import type { Hand, KeyboardSize } from '../engine/types.ts';
import { assignFingers, blendPose, computeHandPose, MIN_VIEW_WHITE_KEYS, viewRegion } from './handPose.ts';
import { whiteKeyWidthCm } from '../reach/geometry.ts';

const pose = (pitches: number[], hand: Hand, span: number, keyboard: KeyboardSize = 'conventional', rolled = false) => {
  const reach = computeHandReach(span, keyboard);
  return computeHandPose({ pitches, hand, reach, keyboard, status: assessChord(pitches, reach, keyboard), rolled });
};
const tip = (p: ReturnType<typeof pose>, finger: number) => p.fingers[finger]!.joints[p.fingers[finger]!.joints.length - 1]!;

describe('assignFingers', () => {
  it('fingers a chord as a teacher would', () => {
    expect(assignFingers(0, 1)).toEqual([2]);
    expect(assignFingers(4, 2)).toEqual([0, 2]);
    expect(assignFingers(12, 2)).toEqual([0, 4]);
    expect(assignFingers(7, 3)).toEqual([0, 2, 3]);
    expect(assignFingers(12, 4)).toEqual([0, 1, 3, 4]);
    expect(assignFingers(2, 5)).toEqual([0, 1, 2, 3, 4]);
  });

  it('always gives distinct fingers in order, thumb first', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 30 }), fc.integer({ min: 2, max: 5 }), (span, count) => {
        const f = assignFingers(span, count);
        expect(f).toHaveLength(count);
        expect(f[0]).toBe(0);
        for (let i = 1; i < f.length; i++) expect(f[i]!).toBeGreaterThan(f[i - 1]!);
        expect(f[f.length - 1]!).toBeLessThanOrEqual(4);
      }),
    );
  });
});

describe('computeHandPose', () => {
  it('puts the fingertips on the key centres of a chord that fits', () => {
    const p = pose([60, 64, 67, 72], 'right', 20);
    expect(tip(p, 0).x).toBeCloseTo(keyCenterPositionCm(60, 'conventional'), 6);
    expect(tip(p, 4).x).toBeCloseTo(keyCenterPositionCm(72, 'conventional'), 6);
    expect(p.cracks).toEqual([]);
    expect(p.gap).toBeNull();
    expect(p.keys.every(k => k.state === 'pressed')).toBe(true);
  });

  it('a left hand has its thumb on the top note and little finger on the bass', () => {
    const p = pose([36, 43, 48], 'left', 20);
    expect(tip(p, 0).x).toBeCloseTo(keyCenterPositionCm(48, 'conventional'), 6);
    expect(tip(p, 4).x).toBeCloseTo(keyCenterPositionCm(36, 'conventional'), 6);
  });

  it('a chord too wide keeps the melody, stops the thumb at the limit, cracks and shows the gap', () => {
    const p = pose([61, 64, 68, 77], 'right', 18);
    const reach = computeHandReach(18);
    expect(tip(p, 4).x).toBeCloseTo(keyCenterPositionCm(77, 'conventional'), 6);
    expect(tip(p, 4).x - tip(p, 0).x).toBeCloseTo(maxCenterToCenterCm(reach), 6);
    expect(p.gap).not.toBeNull();
    expect(p.gap!.to.x).toBeCloseTo(keyCenterPositionCm(61, 'conventional'), 6);
    expect(p.cracks.length).toBeGreaterThan(0);
    expect(p.keys.find(k => k.pitch === 61)!.state).toBe('missed');
    // The dashed line starts at the reaching fingertip, which stops at the limit.
    expect(p.gap!.from.x).toBeCloseTo(tip(p, 0).x, 6);
    expect(p.gap!.from.y).toBeCloseTo(tip(p, 0).y, 6);
    // Cracks only on the stretched metacarpals: the thumb's and the little finger's.
    expect(p.crackedBones).toEqual([[0, 0], [4, 0]]);
  });

  it('pulls the web tight as the stretch nears the limit', () => {
    const rest = pose([60, 64], 'right', 20);
    const strained = pose([60, 74], 'right', 20);
    const tooWide = pose([60, 77], 'right', 20);
    expect(rest.web.sag).toBeGreaterThan(strained.web.sag);
    expect(strained.web.sag).toBeGreaterThan(tooWide.web.sag);
    expect(tooWide.web.sag).toBeCloseTo(0, 6);
  });

  it('the view holds every bone and the gap, and at least two octaves of keys', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 21, max: 108 }), { minLength: 1, maxLength: 6 }),
        fc.constantFrom<Hand>('right', 'left'),
        fc.double({ min: 14, max: 28, noNaN: true }),
        fc.constantFrom<KeyboardSize>('conventional', 'DS6.0', 'DS5.5'),
        (pitches, hand, span, kb) => {
          const p = pose(pitches, hand, span, kb);
          const r = viewRegion(p, kb, whiteKeyWidthCm(kb));
          expect(r.width).toBeGreaterThanOrEqual(MIN_VIEW_WHITE_KEYS * whiteKeyWidthCm(kb) - 1e-9);
          const pts = [...p.fingers.flatMap(f => f.joints), ...p.forearm.flat(), ...p.carpals, ...(p.gap ? [p.gap.from, p.gap.to] : [])];
          for (const q of pts) {
            expect(q.x).toBeGreaterThanOrEqual(r.x);
            expect(q.x).toBeLessThanOrEqual(r.x + r.width);
            expect(q.y).toBeLessThanOrEqual(r.y + r.height);
          }
          for (const q of p.fingers.flatMap(f => f.joints)) expect(q.y).toBeGreaterThanOrEqual(r.y);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('a left hand too wide keeps the bass and the thumb falls short above it', () => {
    const p = pose([37, 49, 56], 'left', 16);
    expect(tip(p, 4).x).toBeCloseTo(keyCenterPositionCm(37, 'conventional'), 6);
    expect(p.gap!.from.x).toBeLessThan(p.gap!.to.x);
  });

  it('a rolled chord shows no cracks and no gap', () => {
    const p = pose([61, 64, 68, 77], 'right', 16, 'conventional', true);
    expect(p.cracks).toEqual([]);
    expect(p.gap).toBeNull();
    expect(p.keys.every(k => k.state === 'rolled')).toBe(true);
  });

  it('every coordinate is a finite number, for any chord and span', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 21, max: 108 }), { minLength: 0, maxLength: 8 }),
        fc.constantFrom<Hand>('right', 'left'),
        fc.double({ min: 10, max: 30, noNaN: true }),
        fc.constantFrom<KeyboardSize>('conventional', 'DS6.0', 'DS5.5'),
        fc.boolean(),
        (pitches, hand, span, kb, rolled) => {
          const p = pose(pitches, hand, span, kb, rolled);
          const points = [...p.fingers.flatMap(f => f.joints), ...p.palm, ...p.cracks.flat(), p.web.from, p.web.to];
          for (const q of points) {
            expect(Number.isFinite(q.x)).toBe(true);
            expect(Number.isFinite(q.y)).toBe(true);
          }
          expect(p.fingers).toHaveLength(5);
        },
      ),
      { numRuns: 300 },
    );
  });

  it('blending halfway lies between the two poses and holds back the cracks', () => {
    const a = pose([60, 64, 67], 'right', 18);
    const b = pose([61, 64, 68, 77], 'right', 18);
    const half = blendPose(a, b, 0.5);
    expect(tip(half, 4).x).toBeCloseTo((tip(a, 4).x + tip(b, 4).x) / 2, 6);
    expect(half.cracks).toEqual([]);
    expect(blendPose(a, b, 1)).toBe(b);
  });
});
