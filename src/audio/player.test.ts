/**
 * Tests for the playback schedule, the sample list, and the fake player.
 * The Tone.js player needs a browser audio context and is not run here.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFakePlayer } from './fakePlayer.ts';
import { AudioContextSuspendedError, SALAMANDER_PATH, SALAMANDER_SAMPLES, salamanderBaseUrl, schedulePlayback } from './player.ts';
import type { PlayerAPI } from './player.ts';
import type { Chord, Hand, Moment, RewriteResult, ScoreTiming } from '../engine/types.ts';
import { resolveMoments } from '../engine/resolve.ts';
import { rewriteScore } from '../engine/rewriter.ts';
import { computeHandReach } from '../reach/reachModel.ts';

const chord = (hand: Hand, beatOffset: number, pitches: number[], durationBeats = 1): Chord => ({
  hand,
  beatOffset,
  notes: pitches.map(pitch => ({ pitch, durationBeats })),
});

const moments: Moment[] = [
  { bar: 1, beatOffset: 0, right: chord('right', 0, [72, 76], 2), left: chord('left', 0, [48], 4) },
  { bar: 1, beatOffset: 2, right: chord('right', 2, [74], 0.5), left: null },
  { bar: 2, beatOffset: 1, right: null, left: chord('left', 1, [43]) },
];

// ---------------------------------------------------------------------------
// Schedule
// ---------------------------------------------------------------------------

describe('schedulePlayback', () => {
  it('places each note at its bar start plus its beat offset', () => {
    const timing: ScoreTiming = { bars: [{ bar: 1, beats: 3 }, { bar: 2, beats: 3 }], bpm: 100 };
    const s = schedulePlayback(moments, timing);
    expect(s.notes.map(n => [n.beat, n.pitch, n.hand])).toEqual([
      [0, 48, 'left'],
      [0, 72, 'right'],
      [0, 76, 'right'],
      [2, 74, 'right'],
      [4, 43, 'left'],
    ]);
    expect(s.bpm).toBe(100);
  });

  it('lists one beat per moment, with the bar and offset to report', () => {
    const s = schedulePlayback(moments, { bars: [{ bar: 1, beats: 3 }, { bar: 2, beats: 3 }], bpm: 90 });
    expect(s.beats).toEqual([
      { beat: 0, bar: 1, beatOffset: 0 },
      { beat: 2, bar: 1, beatOffset: 2 },
      { beat: 4, bar: 2, beatOffset: 1 },
    ]);
  });

  it('ends where the last note ends', () => {
    expect(schedulePlayback(moments, { bars: [{ bar: 1, beats: 3 }, { bar: 2, beats: 3 }], bpm: 90 }).endBeat).toBe(5);
    expect(schedulePlayback(moments).endBeat).toBe(6); // 4/4: bar 2 starts at beat 4
  });

  it('counts a short pickup bar', () => {
    const pickup: Moment[] = [
      { bar: 0, beatOffset: 0, right: chord('right', 0, [67]), left: null },
      { bar: 1, beatOffset: 0, right: chord('right', 0, [72]), left: null },
    ];
    const s = schedulePlayback(pickup, { bars: [{ bar: 0, beats: 1 }, { bar: 1, beats: 3 }], bpm: 80 });
    expect(s.beats.map(b => b.beat)).toEqual([0, 1]);
  });

  it('assumes 4/4 bars and 80 beats per minute without timing', () => {
    const s = schedulePlayback(moments);
    expect(s.beats.map(b => b.beat)).toEqual([0, 2, 5]);
    expect(s.bpm).toBe(80);
  });

  it('keeps a note that is handed to the same moment from either hand', () => {
    const both: Moment[] = [{ bar: 1, beatOffset: 0, right: chord('right', 0, [60]), left: chord('left', 0, [60]) }];
    expect(schedulePlayback(both).notes).toHaveLength(2);
    expect(schedulePlayback(both).beats).toHaveLength(1);
  });

  it('has an empty schedule for an empty score', () => {
    expect(schedulePlayback([])).toEqual({ notes: [], beats: [], endBeat: 0, bpm: 80 });
  });

  it('puts every note of every chord in the schedule, in order of onset', () => {
    const arbChord = (hand: Hand) =>
      fc.option(fc.uniqueArray(fc.integer({ min: 21, max: 108 }), { minLength: 1, maxLength: 5 }), { nil: null })
        .map(p => (p ? chord(hand, 0, p) : null));
    fc.assert(
      fc.property(
        fc.uniqueArray(
          fc.record({ bar: fc.integer({ min: 1, max: 8 }), beatOffset: fc.constantFrom(0, 1, 2, 3), right: arbChord('right'), left: arbChord('left') }),
          { selector: m => `${m.bar}|${m.beatOffset}`, maxLength: 12 },
        ),
        generated => {
          const sorted = [...generated].sort((a, b) => a.bar - b.bar || a.beatOffset - b.beatOffset);
          const s = schedulePlayback(sorted);
          const total = sorted.reduce((n, m) => n + (m.right?.notes.length ?? 0) + (m.left?.notes.length ?? 0), 0);
          return s.notes.length === total
            && s.beats.length === sorted.length
            && s.notes.every((n, i) => i === 0 || s.notes[i - 1]!.beat <= n.beat);
        },
      ),
      { numRuns: 200 },
    );
  });
});

// ---------------------------------------------------------------------------
// The schedule of a rewrite: rolls, early notes and pedal-held notes
// ---------------------------------------------------------------------------

describe('schedulePlayback of a rewrite', () => {
  const timing: ScoreTiming = { bars: [{ bar: 1, beats: 4 }, { bar: 2, beats: 4 }], bpm: 60 };
  const reach = computeHandReach(15);
  const rewriteOf = (score: Moment[]): { result: RewriteResult; played: Moment[] } => {
    const result = rewriteScore(score, reach, reach, 'conventional', timing);
    return { result, played: resolveMoments(result) };
  };

  // Brahms Op. 118 No. 2, bar 2: a half-note tenth F#4 A5 over a held A1, rolled at 15 cm.
  const rolled = (): Moment[] => [
    { bar: 1, beatOffset: 0, right: chord('right', 0, [66, 81], 2), left: chord('left', 0, [33], 2) },
  ];

  it('plays a rolled chord bottom to top, about 40 ms per note', () => {
    const { result, played } = rewriteOf(rolled());
    const s = schedulePlayback(played, timing, result);
    const right = s.notes.filter(n => n.hand === 'right');
    expect(right.map(n => n.pitch)).toEqual([66, 81]);
    expect(right.map(n => n.beat)).toEqual([0, 0.04]); // 40 ms at 60 bpm is 0.04 beats
    // The notes still end together, where the written half note ends.
    expect(right.map(n => n.beat + n.durationBeats)).toEqual([2, 2]);
    expect(s.notes.find(n => n.hand === 'left')!.beat).toBe(0);
  });

  it('without the rewrite the same moments play all at once, as before', () => {
    const { played } = rewriteOf(rolled());
    expect(schedulePlayback(played, timing).notes.map(n => n.beat)).toEqual([0, 0, 0]);
  });

  it('keeps the beats the screen follows on the written beats', () => {
    const { result, played } = rewriteOf(rolled());
    expect(schedulePlayback(played, timing, result).beats).toEqual(schedulePlayback(played, timing).beats);
  });

  it('plays an early lowest note a sixteenth before the beat; a chord whose hand still sounds just before the beat is rolled instead', () => {
    const score: Moment[] = [
      { bar: 1, beatOffset: 0, right: chord('right', 0, [84], 1), left: chord('left', 0, [29], 1) },
      { bar: 1, beatOffset: 2, right: chord('right', 2, [56, 60, 67], 1), left: chord('left', 2, [29, 41], 1) },
    ];
    const { result, played } = rewriteOf(score);
    expect(result.moments[1]!.right!.moves).toEqual([expect.objectContaining({ kind: 'roll', bassFirst: 56 })]);
    const s = schedulePlayback(played, timing, result);
    const right = s.notes.filter(n => n.hand === 'right' && n.beat >= 1);
    expect(right.map(n => [n.pitch, n.beat])).toEqual([[56, 1.75], [60, 2], [67, 2]]);
    const bass = s.notes.find(n => n.pitch === 56)!;
    expect(bass.beat + bass.durationBeats).toBe(3);

    // A previous chord only 0.1 beat before, still sounding up to the beat: the lowest note is not taken
    // early onto it (a teacher's rule), so the chord is rolled on the beat from its lowest note.
    const close: Moment[] = [
      { bar: 1, beatOffset: 1.9, right: chord('right', 1.9, [84], 0.1), left: null },
      { bar: 1, beatOffset: 2, right: chord('right', 2, [56, 60, 67], 1), left: chord('left', 2, [29, 41], 1) },
    ];
    const second = rewriteOf(close);
    expect(second.result.moments[1]!.right!.moves).toEqual([expect.objectContaining({ kind: 'roll' })]);
    expect(second.result.moments[1]!.right!.moves[0]).not.toHaveProperty('bassFirst');
    const notes = schedulePlayback(second.played, timing, second.result).notes.filter(n => n.hand === 'right' && n.beat >= 1.95);
    expect(notes.map(n => n.pitch)).toEqual([56, 60, 67]);
    expect(notes[0]!.beat).toBeCloseTo(2, 9);
  });

  it('keeps a pitch let go of for the pedal sounding for its full length', () => {
    const score: Moment[] = [
      { bar: 1, beatOffset: 0, right: null, left: chord('left', 0, [48], 4) },
      { bar: 1, beatOffset: 1, right: null, left: chord('left', 1, [62], 1) },
    ];
    const strong = computeHandReach(18);
    const result = rewriteScore(score, strong, strong, 'conventional', timing);
    expect(result.moments[1]!.left!.moves.map(m => m.kind)).toEqual(['release-held']);
    const s = schedulePlayback(resolveMoments(result), timing, result);
    expect(s.notes.find(n => n.pitch === 48)).toEqual({ beat: 0, durationBeats: 4, pitch: 48, hand: 'left' });
    expect(s.endBeat).toBe(4);
  });

  it('the fake player keeps the rewrite it was given and schedules from it', () => {
    const { result, played } = rewriteOf(rolled());
    const fake = createFakePlayer();
    fake.setScore(played, timing, result);
    expect(fake.score!.rewrite).toBe(result);
    expect(fake.schedule!.notes.filter(n => n.hand === 'right').map(n => n.beat)).toEqual([0, 0.04]);
  });
});

// ---------------------------------------------------------------------------
// Salamander samples
// ---------------------------------------------------------------------------

describe('Salamander samples', () => {
  it('are found under the base path the site is served from', () => {
    expect(salamanderBaseUrl('/')).toBe('/samples/audio/salamander/');
    expect(salamanderBaseUrl('/osteochord/')).toBe('/osteochord/samples/audio/salamander/');
    expect(salamanderBaseUrl('/osteochord')).toBe('/osteochord/samples/audio/salamander/');
  });

  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../../public', SALAMANDER_PATH);
  const files = new Set(readdirSync(dir));

  it('lists 30 samples, from A0 to C8', () => {
    expect(Object.keys(SALAMANDER_SAMPLES)).toHaveLength(30);
    expect(SALAMANDER_SAMPLES['A0']).toBe('A0.mp3');
    expect(SALAMANDER_SAMPLES['D#4']).toBe('Ds4.mp3');
    expect(SALAMANDER_SAMPLES['F#7']).toBe('Fs7.mp3');
    expect(SALAMANDER_SAMPLES['C8']).toBe('C8.mp3');
  });

  it('has every listed file in public/ so the app serves them itself', () => {
    for (const file of Object.values(SALAMANDER_SAMPLES)) expect(files.has(file)).toBe(true);
    expect(files.size).toBe(30);
  });
});

// ---------------------------------------------------------------------------
// Fake player: the interface as the views use it
// ---------------------------------------------------------------------------

describe('fake player', () => {
  it('can be used wherever a PlayerAPI is expected', () => {
    const player: PlayerAPI = createFakePlayer();
    player.setScore(moments);
    expect(player.isReady).toBe(true);
  });

  it('refuses to play before a score is set', async () => {
    await expect(createFakePlayer().play()).rejects.toThrow(/setScore/);
  });

  it('reports each moment through onBeat as the test advances it, then stops', async () => {
    const player = createFakePlayer();
    player.setScore(moments);
    const heard: [number, number][] = [];
    await player.play((bar, beat) => heard.push([bar, beat]));
    expect(player.playing).toBe(true);
    expect(player.advance()).toBe(true);
    expect(player.advance()).toBe(true);
    expect(player.advance()).toBe(true);
    expect(player.advance()).toBe(false);
    expect(heard).toEqual([[1, 0], [1, 2], [2, 1]]);
    expect(player.playing).toBe(false);
  });

  it('stops, and does not report beats after stop', async () => {
    const player = createFakePlayer();
    player.setScore(moments);
    const heard: number[] = [];
    await player.play(bar => heard.push(bar));
    player.advance();
    player.stop();
    expect(player.advance()).toBe(false);
    expect(heard).toEqual([1]);
  });

  it('starts again from the first moment', async () => {
    const player = createFakePlayer();
    player.setScore(moments);
    const heard: number[] = [];
    await player.play((_bar, beat) => heard.push(beat));
    player.advance();
    player.advance();
    await player.play((_bar, beat) => heard.push(beat));
    player.advance();
    expect(heard).toEqual([0, 2, 0]);
  });

  it('rejects with AudioContextSuspendedError until audio is allowed', async () => {
    const player = createFakePlayer({ suspended: true });
    player.setScore(moments);
    expect(player.isReady).toBe(false);
    await expect(player.play()).rejects.toBeInstanceOf(AudioContextSuspendedError);
    player.allowAudio();
    await expect(player.play()).resolves.toBeUndefined();
    expect(player.isReady).toBe(true);
  });

  it('records what it was asked, in order', async () => {
    const player = createFakePlayer();
    player.setScore(moments, { bars: [{ bar: 1, beats: 3 }], bpm: 60 });
    await player.play();
    player.stop();
    expect(player.calls).toEqual(['setScore', 'play', 'stop']);
    expect(player.score!.timing!.bpm).toBe(60);
    expect(player.schedule!.bpm).toBe(60);
  });

  it('stops playback when a new score is set', async () => {
    const player = createFakePlayer();
    player.setScore(moments);
    await player.play();
    player.setScore([]);
    expect(player.playing).toBe(false);
  });
});

describe('AudioContextSuspendedError', () => {
  it('is an Error with its own name and a message a person can read', () => {
    const error = new AudioContextSuspendedError();
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('AudioContextSuspendedError');
    expect(error.message).toMatch(/tap or click/i);
  });
});
