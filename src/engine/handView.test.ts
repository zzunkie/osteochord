import { describe, it, expect } from 'vitest';
import { barName, barNameCapital, handOffCaption, isPickupBar } from './describe.ts';
import { defaultHand, handAtMoment, handCaption, parseChordId, shownVersion, type ShownVersion } from './handView.ts';
import { resolveMoments } from './resolve.ts';
import type { Chord, Hand, MidiPitch, Moment, RewriteMove, RewriteResult, RewrittenChord, ScoreTiming } from './types.ts';
import { assessRewrite, assessScore, withUndone } from './xray.ts';
import { computeHandReach } from '../reach/reachModel.ts';

const D5 = 74;
const FS4 = 66;
const A3 = 57;
const C3 = 48;

const chord = (hand: Hand, beatOffset: number, notes: [MidiPitch, number][]): Chord => ({
  hand,
  beatOffset,
  notes: notes.map(([pitch, durationBeats]) => ({ pitch, durationBeats })),
});
const same = (c: Chord, moves: RewriteMove[] = []): RewrittenChord => ({ original: c, rewritten: { ...c, notes: c.notes.map(n => ({ ...n })) }, moves });

const handOff: RewriteMove = { kind: 'hand-off', pitch: A3, toHand: 'left', underHeld: D5, reason: 'test' };

/**
 * Bar 1, 4/4. The right hand holds F♯4 and D5 for the whole bar and strikes A3
 * under them on beat 2; the rewrite gives A3 to the left hand, which holds C3.
 * Bar 2: the right hand strikes E5, the left hand nothing.
 */
const rewrite: RewriteResult = {
  moments: [
    { bar: 1, beatOffset: 0, right: same(chord('right', 0, [[FS4, 4], [D5, 4]])), left: same(chord('left', 0, [[C3, 4]])) },
    {
      bar: 1,
      beatOffset: 1,
      right: { original: chord('right', 1, [[A3, 1]]), rewritten: { hand: 'right', notes: [], beatOffset: 1 }, moves: [handOff] },
      left: null,
    },
    { bar: 2, beatOffset: 0, right: same(chord('right', 0, [[76, 4]])), left: null },
  ],
};
const timing: ScoreTiming = { bars: [{ bar: 1, beats: 4 }, { bar: 2, beats: 4 }], bpm: 80 };
const r = computeHandReach(18, 'conventional');
const reach = { right: r, left: r };

function stitched(result: RewriteResult = rewrite): ShownVersion {
  const played = resolveMoments(result);
  return shownVersion(played, result, assessRewrite(result, reach, 'conventional', timing), reach, 'conventional', timing);
}

function original(): ShownVersion {
  const moments: Moment[] = rewrite.moments.map(m => ({ bar: m.bar, beatOffset: m.beatOffset, right: m.right?.original ?? null, left: m.left?.original ?? null }));
  return shownVersion(moments, null, assessScore(moments, reach, 'conventional', timing), reach, 'conventional', timing);
}

describe('the hand that gives a note away, in the stitched version', () => {
  const v = stitched();
  const view = handAtMoment(v, 1, 1, 'right')!;

  it('strikes nothing but still holds the melody D5 (and F♯4), so it is drawn on them, not empty', () => {
    expect(view.struck).toEqual([]);
    expect(view.held).toEqual([FS4, D5]);
    expect(view.pitches).toEqual([FS4, D5]);
    expect(view.chord).toBeNull();
    expect(view.status).toBe('comfortable');
    expect(view.gives).toHaveLength(1);
  });

  it('says it holds the notes and which hand takes the other note, not that it has no notes', () => {
    const text = handCaption(view, 18, 'sharps', timing);
    expect(text).toBe('Right hand, bar 1, beat 2: no new notes, still holding F♯4, D5. The left hand takes A3, so the right hand can keep holding D5, the melody.');
    expect(text).not.toMatch(/no notes here/);
  });
});

describe('the hand that takes a note, in the stitched version', () => {
  const v = stitched();
  const view = handAtMoment(v, 1, 1, 'left')!;

  it('is drawn on the moved note together with the note it still holds', () => {
    expect(view.struck).toEqual([A3]);
    expect(view.held).toEqual([C3]);
    expect(view.pitches).toEqual([C3, A3]);
    expect(view.takes).toHaveLength(1);
    expect(view.chord?.id).toBe('1:1:left');
  });

  it('says that the left hand takes A3 so the right hand can keep holding D5', () => {
    const text = handCaption(view, 18, 'sharps', timing);
    expect(text).toBe('Left hand, bar 1, beat 2: A3. Still holding C3. The left hand takes A3, so the right hand can keep holding D5, the melody. Fits your 18.0 cm span comfortably.');
  });
});

describe('which hand a chosen chord shows first', () => {
  it('is the hand that takes the notes, whichever way the chord is named', () => {
    const v = stitched();
    expect(defaultHand(v, 1, 1, 'right')).toBe('left');
    expect(defaultHand(v, 1, 1, 'left')).toBe('left');
  });

  it('is the chord’s own hand when it hands nothing off', () => {
    const v = stitched();
    expect(defaultHand(v, 1, 0, 'right')).toBe('right');
    expect(defaultHand(v, 2, 0, 'right')).toBe('right');
  });

  it('is the chord’s own hand in the original version and after the change is undone', () => {
    expect(defaultHand(original(), 1, 1, 'right')).toBe('right');
    expect(defaultHand(stitched(withUndone(rewrite, new Set(['1:1:right']))), 1, 1, 'right')).toBe('right');
  });
});

describe('the original version and an undone change show the chord as written', () => {
  it('original: the right hand strikes A3 with D5 held, and nothing is handed off', () => {
    const view = handAtMoment(original(), 1, 1, 'right')!;
    expect(view.struck).toEqual([A3]);
    expect(view.gives).toEqual([]);
    // As before: the chord and the held note that widens it, with the reason it is too wide.
    expect(handCaption(view, 18, 'sharps', timing)).toBe('Right hand, bar 1, beat 2: A3, D5. This chord is too wide while D5 is still held. Your span of 18.0 cm is 5.9 cm short.');
  });

  it('undone: the left hand takes nothing and the right hand strikes A3 again', () => {
    const v = stitched(withUndone(rewrite, new Set(['1:1:right'])));
    expect(handAtMoment(v, 1, 1, 'right')!.struck).toEqual([A3]);
    expect(handAtMoment(v, 1, 1, 'left')!.struck).toEqual([]);
    expect(handAtMoment(v, 1, 1, 'left')!.takes).toEqual([]);
  });
});

describe('a hand with nothing to play or hold', () => {
  it('says so, with the bar and the beat', () => {
    const view = handAtMoment(stitched(), 2, 0, 'left')!;
    expect(view.pitches).toEqual([]);
    expect(handCaption(view, 18, 'sharps', timing)).toBe('Left hand, bar 2, beat 1: no notes here in this version.');
  });

  it('there is no hand view at a moment the score does not have', () => {
    expect(handAtMoment(stitched(), 9, 0, 'left')).toBeNull();
  });

  it('names the pickup, not bar 0', () => {
    const pickup: ScoreTiming = { bars: [{ bar: 0, beats: 1 }, { bar: 1, beats: 3 }], bpm: 80 };
    const view = { ...handAtMoment(stitched(), 2, 0, 'left')!, bar: 0 };
    expect(handCaption(view, 18, 'sharps', pickup)).toBe('Left hand, pickup, beat 1: no notes here in this version.');
  });
});

describe('parseChordId', () => {
  it('reads bar, beat and hand, and refuses anything else', () => {
    expect(parseChordId('1:1.5:left')).toEqual({ bar: 1, beatOffset: 1.5, hand: 'left' });
    expect(parseChordId('0:0:right')).toEqual({ bar: 0, beatOffset: 0, hand: 'right' });
    expect(parseChordId(null)).toBeNull();
    expect(parseChordId('1:2:middle')).toBeNull();
    expect(parseChordId('x:2:left')).toBeNull();
  });
});

describe('bar names', () => {
  it('writes "pickup" for bar 0 and for a first bar shorter than the next, otherwise "bar N"', () => {
    expect(barName(0)).toBe('pickup');
    expect(barNameCapital(0)).toBe('Pickup');
    expect(barName(3)).toBe('bar 3');
    expect(barNameCapital(3)).toBe('Bar 3');
    const rach: ScoreTiming = { bars: [{ bar: 1, beats: 1 }, { bar: 2, beats: 4 }], bpm: 60 };
    expect(isPickupBar(1, rach)).toBe(true);
    expect(isPickupBar(2, rach)).toBe(false);
    expect(isPickupBar(1, timing)).toBe(false);
    expect(isPickupBar(1)).toBe(false);
  });
});

describe('handOffCaption', () => {
  it('names notes handed off for the same reason together', () => {
    const moves: RewriteMove[] = [
      { kind: 'hand-off', pitch: 54, toHand: 'left', underHeld: D5, reason: '' },
      { kind: 'hand-off', pitch: A3, toHand: 'left', underHeld: D5, reason: '' },
    ];
    expect(handOffCaption(moves)).toBe('The left hand takes F♯3 and A3, so the right hand can keep holding D5, the melody.');
  });

  it('gives the plain reason when no melody is held', () => {
    expect(handOffCaption([{ kind: 'hand-off', pitch: 64, toHand: 'right', reason: '' }])).toBe('The right hand takes E4, since it is free here and can reach it.');
  });

  it('is empty without hand-offs', () => {
    expect(handOffCaption([{ kind: 'roll', reason: '' }])).toBe('');
  });
});
