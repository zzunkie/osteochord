import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioContextSuspendedError, createPlayer, schedulePlayback, type PlayerAPI } from '../audio/player.ts';
import type { Moment, RewriteResult, ScoreTiming } from '../engine/types.ts';
import type { Version } from './version.ts';

export type PlaybackState = {
  version: Version;
  /** Play the original and then the stitched version. */
  both: boolean;
  position: { bar: number; beat: number } | null;
};

type Options = {
  momentsFor: (version: Version) => Moment[] | null;
  /** The rewrite the stitched moments were made from, so rolls and early notes are played as asked. */
  rewriteFor?: (version: Version) => RewriteResult | null;
  timing: ScoreTiming | undefined;
  /** Called at each moment as it sounds. */
  onBeat: (version: Version, bar: number, beat: number) => void;
  /** Called when playback moves to a version, so the score can show it. */
  onVersion: (version: Version) => void;
  /** For tests: a player that makes no sound. */
  player?: PlayerAPI;
};

/** Seconds a score lasts, with a little room for the last notes to ring. */
function durationMs(moments: Moment[], timing: ScoreTiming | undefined, rewrite?: RewriteResult): number {
  const schedule = schedulePlayback(moments, timing, rewrite);
  return (schedule.endBeat * 60 * 1000) / schedule.bpm + 400;
}

/** Plays the original or stitched score, or both in turn, and reports where it is. */
export function usePlayback({ momentsFor, rewriteFor, timing, onBeat, onVersion, player }: Options) {
  const playerRef = useRef<PlayerAPI | null>(player ?? null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [state, setState] = useState<PlaybackState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef({ momentsFor, rewriteFor, timing, onBeat, onVersion });
  latest.current = { momentsFor, rewriteFor, timing, onBeat, onVersion };

  const getPlayer = (): PlayerAPI => (playerRef.current ??= createPlayer());

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    playerRef.current?.stop();
    setState(null);
  }, []);

  const start = useCallback((version: Version, both: boolean) => {
    const { momentsFor: get, rewriteFor: getRewrite, timing: t } = latest.current;
    const moments = get(version);
    const rewrite = getRewrite?.(version) ?? undefined;
    if (!moments || moments.length === 0) return;
    clearTimeout(timer.current);
    setError(null);
    const p = getPlayer();
    latest.current.onVersion(version);
    setState({ version, both, position: null });
    p.setScore(moments, t, rewrite);
    // play() must start inside the click, so nothing is awaited before it.
    p.play((bar, beat) => {
      setState(s => (s && s.version === version ? { ...s, position: { bar, beat } } : s));
      latest.current.onBeat(version, bar, beat);
    }).then(
      () => {
        timer.current = setTimeout(() => {
          if (both && version === 'original') start('stitched', true);
          else setState(null);
        }, durationMs(moments, t, rewrite));
      },
      (err: unknown) => {
        setState(null);
        if (err instanceof AudioContextSuspendedError) setError('Your browser has kept sound off. Press play again to allow it.');
        else setError(err instanceof Error ? err.message : 'Playback could not start.');
      },
    );
  }, []);

  const play = useCallback((version: Version) => start(version, false), [start]);
  const playBoth = useCallback(() => start('original', true), [start]);

  useEffect(() => () => {
    clearTimeout(timer.current);
    playerRef.current?.stop();
  }, []);

  return { state, error, play, playBoth, stop };
}
