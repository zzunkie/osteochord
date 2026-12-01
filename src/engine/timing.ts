/**
 * Bar lengths and absolute beat positions.
 *
 * A Moment is placed by (bar, beatOffset). Playback and MIDI export need a
 * position from the start of the score, which depends on how long each earlier
 * bar is (a pickup bar is short, 3/4 bars have three beats).
 *
 * No React, no browser APIs.
 */

import type { Hand, MidiPitch, Moment, Note, ScoreTiming } from './types.ts';

/** Tolerance when comparing beat positions. */
const BEAT_EPSILON = 1e-6;

/**
 * Quarter notes a hand keeps its finger on a note: the written duration, or
 * half of it when the score marks the note staccato.
 */
export function fingerBeats(note: Pick<Note, 'durationBeats' | 'staccato'>): number {
  return note.staccato ? note.durationBeats / 2 : note.durationBeats;
}

/** Tempo used when the score does not say one. */
export const DEFAULT_BPM = 80;

/**
 * How far before the beat the lowest note of an early-bass chord is played: a
 * sixteenth note. The rewrite takes a lowest note early only when the same
 * hand has nothing sounding in that sixteenth; playback plays it there.
 */
export const EARLY_BASS_BEATS = 0.25;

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

/**
 * For every moment, the notes each hand struck at an earlier moment and still
 * holds with its fingers when this moment starts (as the moments give them:
 * a note counts until its start plus its duration, half of it for a staccato
 * note). Notes struck at this
 * moment are not included. The result lines up with `moments`.
 *
 * Pass the score as it is written: a note a rewrite lets go of for the pedal is
 * shorter there, so it is no longer held.
 */
export function heldWithFingers(moments: Moment[], timing?: ScoreTiming): Record<Hand, MidiPitch[]>[] {
  const beats = absoluteBeats(moments, timing);
  const active: Record<Hand, { pitch: MidiPitch; start: number; end: number }[]> = { right: [], left: [] };
  return moments.map((moment, i) => {
    const now = beats[i]!;
    const held: Record<Hand, MidiPitch[]> = { right: [], left: [] };
    for (const hand of ['right', 'left'] as const) {
      active[hand] = active[hand].filter(n => n.end > now + BEAT_EPSILON);
      held[hand] = active[hand].filter(n => n.start < now - BEAT_EPSILON).map(n => n.pitch);
    }
    // Notes starting here are held from the next moment on.
    for (const hand of ['right', 'left'] as const) {
      for (const n of moment[hand]?.notes ?? []) active[hand].push({ pitch: n.pitch, start: now, end: now + fingerBeats(n) });
    }
    return held;
  });
}
