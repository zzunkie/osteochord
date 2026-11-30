/**
 * Bar lengths and absolute beat positions.
 *
 * A Moment is placed by (bar, beatOffset). Playback and MIDI export need a
 * position from the start of the score, which depends on how long each earlier
 * bar is (a pickup bar is short, 3/4 bars have three beats).
 *
 * No React, no browser APIs.
 */

import type { Moment, ScoreTiming } from './types.ts';

/** Tempo used when the score does not say one. */
export const DEFAULT_BPM = 80;

/** Bar length in quarter notes assumed when a score gives no timing (4/4). */
export const DEFAULT_BAR_BEATS = 4;

/**
 * Beat position (quarter notes from the start of the score) where each bar
 * begins.
 *
 * With `timing`, bars are laid out in the order the timing lists them. A bar
 * that is not listed continues after the last listed bar at the default 4/4
 * length. Without `timing`, bars are numbered consecutively from the lowest bar
 * in `bars`, each 4/4.
 */
export function barStartBeats(timing: ScoreTiming | undefined, bars: number[]): Map<number, number> {
  const starts = new Map<number, number>();

  if (timing && timing.bars.length > 0) {
    let beat = 0;
    for (const b of timing.bars) {
      if (!starts.has(b.bar)) starts.set(b.bar, beat);
      beat += b.beats;
    }
    // Bars missing from the timing follow the last listed bar.
    const missing = [...new Set(bars)].filter(b => !starts.has(b)).sort((a, b) => a - b);
    for (const b of missing) {
      starts.set(b, beat);
      beat += DEFAULT_BAR_BEATS;
    }
    return starts;
  }

  if (bars.length === 0) return starts;
  const first = Math.min(...bars);
  for (const b of new Set(bars)) starts.set(b, (b - first) * DEFAULT_BAR_BEATS);
  return starts;
}

/** Beat position from the start of the score for every moment, in the same order. */
export function absoluteBeats(moments: Moment[], timing?: ScoreTiming): number[] {
  const starts = barStartBeats(timing, moments.map(m => m.bar));
  return moments.map(m => starts.get(m.bar)! + m.beatOffset);
}
