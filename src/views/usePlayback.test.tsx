// @vitest-environment jsdom
import { afterEach, describe, it, expect } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { createFakePlayer } from '../audio/fakePlayer.ts';
import { resolveMoments } from '../engine/resolve.ts';
import { rewriteScore } from '../engine/rewriter.ts';
import type { Moment, ScoreTiming } from '../engine/types.ts';
import { computeHandReach } from '../reach/reachModel.ts';
import { usePlayback } from './usePlayback.ts';

afterEach(cleanup);

const timing: ScoreTiming = { bars: [{ bar: 1, beats: 4 }], bpm: 60 };
const moments: Moment[] = [
  {
    bar: 1,
    beatOffset: 0,
    right: { hand: 'right', beatOffset: 0, notes: [{ pitch: 66, durationBeats: 2 }, { pitch: 81, durationBeats: 2 }] },
    left: { hand: 'left', beatOffset: 0, notes: [{ pitch: 33, durationBeats: 2 }] },
  },
];
const reach = computeHandReach(15);
const rewrite = rewriteScore(moments, reach, reach, 'conventional', timing);
const played = resolveMoments(rewrite);

describe('usePlayback', () => {
  it('gives the player the rewrite when the stitched version plays, so the roll is played as a roll', async () => {
    const player = createFakePlayer();
    const { result } = renderHook(() =>
      usePlayback({
        momentsFor: v => (v === 'stitched' ? played : moments),
        rewriteFor: v => (v === 'stitched' ? rewrite : null),
        timing,
        onBeat: () => undefined,
        onVersion: () => undefined,
        player,
      }),
    );
    await act(async () => result.current.play('stitched'));
    expect(player.score!.rewrite).toBe(rewrite);
    expect(player.schedule!.notes.filter(n => n.hand === 'right').map(n => n.beat)).toEqual([0, 0.04]);
  });

  it('plays the original as written, all at once', async () => {
    const player = createFakePlayer();
    const { result } = renderHook(() =>
      usePlayback({
        momentsFor: v => (v === 'stitched' ? played : moments),
        rewriteFor: v => (v === 'stitched' ? rewrite : null),
        timing,
        onBeat: () => undefined,
        onVersion: () => undefined,
        player,
      }),
    );
    await act(async () => result.current.play('original'));
    expect(player.score!.rewrite).toBeUndefined();
    expect(player.schedule!.notes.map(n => n.beat)).toEqual([0, 0, 0]);
  });
});
