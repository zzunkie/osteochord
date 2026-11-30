import { describe, it, expect } from 'vitest';
import { absoluteBeats, barStartBeats, DEFAULT_BAR_BEATS } from './timing.ts';
import type { Moment, ScoreTiming } from './types.ts';

const at = (bar: number, beatOffset: number): Moment => ({ bar, beatOffset, right: null, left: null });

describe('barStartBeats', () => {
  it('adds up the bars before each one, so a pickup shifts the rest', () => {
    const timing: ScoreTiming = { bars: [{ bar: 0, beats: 1 }, { bar: 1, beats: 3 }, { bar: 2, beats: 3 }], bpm: 80 };
    expect([...barStartBeats(timing, [0, 1, 2])]).toEqual([[0, 0], [1, 1], [2, 4]]);
  });

  it('follows changes of bar length', () => {
    const timing: ScoreTiming = { bars: [{ bar: 1, beats: 4 }, { bar: 2, beats: 3 }, { bar: 3, beats: 3 }], bpm: 80 };
    expect(barStartBeats(timing, [3]).get(3)).toBe(7);
  });

  it('puts a bar the timing does not list after the last listed bar, in 4/4', () => {
    const timing: ScoreTiming = { bars: [{ bar: 1, beats: 3 }], bpm: 80 };
    const starts = barStartBeats(timing, [1, 2, 3]);
    expect(starts.get(2)).toBe(3);
    expect(starts.get(3)).toBe(3 + DEFAULT_BAR_BEATS);
  });

  it('numbers bars from the lowest one in 4/4 when there is no timing', () => {
    expect([...barStartBeats(undefined, [3, 4, 6])]).toEqual([[3, 0], [4, 4], [6, 12]]);
    expect(barStartBeats(undefined, []).size).toBe(0);
  });
});

describe('absoluteBeats', () => {
  it('adds the offset inside the bar', () => {
    const timing: ScoreTiming = { bars: [{ bar: 1, beats: 3 }, { bar: 2, beats: 3 }], bpm: 80 };
    expect(absoluteBeats([at(1, 0), at(1, 2.5), at(2, 1)], timing)).toEqual([0, 2.5, 4]);
  });
});
