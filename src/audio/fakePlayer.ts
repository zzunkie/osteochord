/**
 * A stand-in for the real player, for tests of views and components.
 * It makes no sound and needs no audio context. Tests move it forward by
 * hand with `advance()`.
 */

import type { Moment, RewriteResult, ScoreTiming } from '../engine/types.ts';
import { AudioContextSuspendedError, schedulePlayback } from './player.ts';
import type { PlayerAPI, PlaybackSchedule } from './player.ts';

export interface FakePlayer extends PlayerAPI {
  /** What was called, in order: 'setScore', 'play', 'stop'. */
  readonly calls: readonly string[];
  /** What the player was last given by `setScore`. */
  readonly score: { moments: Moment[]; timing?: ScoreTiming; rewrite?: RewriteResult } | null;
  /** The schedule built from that score, or null before `setScore`. */
  readonly schedule: PlaybackSchedule | null;
  readonly playing: boolean;
  /** Moves to the next moment and calls `onBeat` for it. Returns false when playback is not running. */
  advance(): boolean;
  /** Pretends the person tapped the page, so the next `play()` can start. */
  allowAudio(): void;
}

export type FakePlayerOptions = {
  /** Start with audio blocked, as a browser does before the first tap. Default: false. */
  suspended?: boolean;
};

export function createFakePlayer(options: FakePlayerOptions = {}): FakePlayer {
  let suspended = options.suspended ?? false;
  let score: FakePlayer['score'] = null;
  let schedule: PlaybackSchedule | null = null;
  let playing = false;
  let next = 0;
  let onBeat: ((bar: number, beat: number) => void) | undefined;
  const calls: string[] = [];

  return {
    get calls() { return calls; },
    get score() { return score; },
    get schedule() { return schedule; },
    get playing() { return playing; },
    get isReady() { return !suspended && schedule !== null; },

    setScore(moments, timing, rewrite) {
      calls.push('setScore');
      playing = false;
      score = { moments, timing, rewrite };
      schedule = schedulePlayback(moments, timing, rewrite);
    },

    async play(callback) {
      calls.push('play');
      if (!schedule) throw new Error('setScore() must be called before play().');
      if (suspended) throw new AudioContextSuspendedError();
      playing = true;
      next = 0;
      onBeat = callback;
    },

    stop() {
      calls.push('stop');
      playing = false;
    },

    advance() {
      if (!playing || !schedule) return false;
      const beat = schedule.beats[next];
      if (!beat) {
        playing = false;
        return false;
      }
      next += 1;
      onBeat?.(beat.bar, beat.beatOffset);
      return true;
    },

    allowAudio() {
      suspended = false;
    },
  };
}
