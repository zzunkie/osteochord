/**
 * A staccato note is under the finger for half its written length, so the
 * hand is not holding it when the next chord starts half-way through.
 *
 * The case is Rachmaninoff, Prelude Op. 3 No. 2, bar 3: the right hand plays
 * A3 as a staccato quarter on beat 3 and an eighth chord D4 A4 D5 on beat 3.5.
 */

import { describe, it, expect } from 'vitest';
import { rewriteScore } from './rewriter.ts';
import { fingerBeats, heldWithFingers } from './timing.ts';
import type { Chord, Hand, Moment, MidiPitch } from './types.ts';
import { assessScore } from './xray.ts';
import { computeHandReach } from '../reach/reachModel.ts';

const chord = (hand: Hand, notes: { pitch: MidiPitch; durationBeats: number; staccato?: boolean }[], beatOffset: number): Chord => ({ hand, beatOffset, notes });
const moment = (beatOffset: number, right: Chord | null): Moment => ({ bar: 3, beatOffset, right, left: null });

const bar = (staccato: boolean): Moment[] => [
  moment(2, chord('right', [{ pitch: 57, durationBeats: 1, ...(staccato ? { staccato } : {}) }], 2)),
  moment(2.5, chord('right', [{ pitch: 62, durationBeats: 0.5 }, { pitch: 69, durationBeats: 0.5 }, { pitch: 74, durationBeats: 0.5 }], 2.5)),
];

describe('staccato notes and the hand that holds them', () => {
  it('fingerBeats is the written length, or half of it for a staccato note', () => {
    expect(fingerBeats({ durationBeats: 1 })).toBe(1);
    expect(fingerBeats({ durationBeats: 1, staccato: true })).toBe(0.5);
    expect(fingerBeats({ durationBeats: 2, staccato: false })).toBe(2);
  });

  it('a staccato quarter is not held at the next eighth; a plain quarter is', () => {
    expect(heldWithFingers(bar(true))[1]!.right).toEqual([]);
    expect(heldWithFingers(bar(false))[1]!.right).toEqual([57]);
  });

  it('the eighth chord D4 A4 D5 is no problem after a staccato A3, and too wide at 18 cm after a plain one', () => {
    const reach = computeHandReach(18, 'conventional');
    const hands = { right: reach, left: reach };
    expect(assessScore(bar(true), hands, 'conventional')[1]!.status).not.toBe('unreachable');
    expect(assessScore(bar(false), hands, 'conventional')[1]!.status).toBe('unreachable');
  });

  it('the rewrite leaves the chord alone after a staccato note, and releases the plain one', () => {
    const reach = computeHandReach(18, 'conventional');
    const staccato = rewriteScore(bar(true), reach, reach, 'conventional');
    expect(staccato.moments[1]!.right!.moves).toEqual([]);
    const plain = rewriteScore(bar(false), reach, reach, 'conventional');
    expect(plain.moments[1]!.right!.moves.map(m => m.kind)).toEqual(['release-held']);
  });

  it('a staccato note that goes on past the next chord is still held', () => {
    const moments = [
      moment(0, chord('right', [{ pitch: 57, durationBeats: 4, staccato: true }], 0)),
      moment(1, chord('right', [{ pitch: 62, durationBeats: 1 }], 1)),
      moment(2, chord('right', [{ pitch: 62, durationBeats: 1 }], 2)),
    ];
    const held = heldWithFingers(moments);
    expect(held[1]!.right).toEqual([57]);
    expect(held[2]!.right).toEqual([]);
  });
});
