/**
 * How the rewrite is played: a rolled chord from the bottom up, about 40 ms per
 * note, and a lowest note taken early a sixteenth before the beat, never before
 * the hand's previous chord.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { EARLY_BASS_BEATS, performedNotes, ROLL_SECONDS_PER_NOTE } from './performance.ts';
import { resolveMoments } from './resolve.ts';
import { rewriteScore } from './rewriter.ts';
import { absoluteBeats } from './timing.ts';
import type { Chord, Hand, Moment, MidiPitch, RewriteResult, RewrittenChord, ScoreTiming } from './types.ts';
import { computeHandReach } from '../reach/reachModel.ts';
import { runs } from '../testRuns.ts';

const chord = (hand: Hand, notes: [MidiPitch, number][], beatOffset = 0): Chord => ({
  hand,
  beatOffset,
  notes: notes.map(([pitch, durationBeats]) => ({ pitch, durationBeats })),
});

const moment = (bar: number, beatOffset: number, right: Chord | null, left: Chord | null): Moment => ({
  bar,
  beatOffset,
  right: right && { ...right, beatOffset },
  left: left && { ...left, beatOffset },
});

/** A result that applies the given moves to a chord, without running the engine, so the schedule alone is tested. */
function resultOf(entries: { bar: number; beatOffset: number; hand: Hand; original: Chord; rewritten?: Chord; moves?: RewrittenChord['moves'] }[]): RewriteResult {
  const keys = [...new Set(entries.map(e => `${e.bar}|${e.beatOffset}`))];
  return {
    moments: keys.map(key => {
      const [bar, beat] = key.split('|').map(Number) as [number, number];
      const at = (hand: Hand): RewrittenChord | null => {
        const e = entries.find(x => x.bar === bar && x.beatOffset === beat && x.hand === hand);
        return e ? { original: e.original, rewritten: e.rewritten ?? e.original, moves: e.moves ?? [] } : null;
      };
      return { bar, beatOffset: beat, right: at('right'), left: at('left') };
    }),
  };
}

const bpm60: ScoreTiming = { bars: [{ bar: 1, beats: 4 }, { bar: 2, beats: 4 }], bpm: 60 };
const ROLL = { kind: 'roll' as const, reason: 'roll' };

describe('performedNotes — a rolled chord', () => {
  const original = chord('right', [[67, 2], [48, 2], [60, 2], [64, 2]]);
  const result = resultOf([{ bar: 1, beatOffset: 0, hand: 'right', original, moves: [ROLL] }]);

  it('plays from the bottom up, 40 ms apart (a fifth of a beat at 60 bpm is 0.04 beats)', () => {
    const notes = performedNotes(result, bpm60);
    expect(notes.map(n => n.pitch)).toEqual([48, 60, 64, 67]);
    notes.forEach((n, i) => expect(n.beat).toBeCloseTo(i * ROLL_SECONDS_PER_NOTE * (60 / 60), 9));
    expect(ROLL_SECONDS_PER_NOTE).toBe(0.04);
  });

  it('spaces the notes by 40 ms at any tempo', () => {
    const fast: ScoreTiming = { bars: [{ bar: 1, beats: 4 }], bpm: 120 };
    const notes = performedNotes(result, fast);
    // 120 beats a minute is 2 beats a second, so 40 ms is 0.08 beats.
    expect(notes[1]!.beat - notes[0]!.beat).toBeCloseTo(0.08, 9);
  });

  it('keeps every note ending where it was written to end', () => {
    for (const n of performedNotes(result, bpm60)) expect(n.beat + n.durationBeats).toBeCloseTo(2, 9);
  });

  it('starts the lowest note on the beat', () => {
    expect(performedNotes(result, bpm60)[0]!.beat).toBe(0);
  });

  it('a note handed to the other hand sounds on the beat, not in the roll', () => {
    const wide = chord('right', [[48, 2], [60, 2], [64, 2], [67, 2]]);
    const handed = resultOf([
      {
        bar: 1,
        beatOffset: 0,
        hand: 'right',
        original: wide,
        rewritten: chord('right', [[60, 2], [64, 2], [67, 2]]),
        moves: [{ kind: 'hand-off', pitch: 48, toHand: 'left', reason: 'x' }, ROLL],
      },
    ]);
    const notes = performedNotes(handed, bpm60);
    expect(notes.find(n => n.pitch === 48)).toEqual({ hand: 'left', pitch: 48, beat: 0, durationBeats: 2 });
    expect(notes.filter(n => n.hand === 'right').map(n => n.beat)).toEqual([0, 0.04, 0.08]);
  });

  it('a chord that is not rolled starts all its notes on the beat', () => {
    const plain = resultOf([{ bar: 1, beatOffset: 0, hand: 'right', original }]);
    expect(performedNotes(plain, bpm60).map(n => n.beat)).toEqual([0, 0, 0, 0]);
  });
});

describe('performedNotes — the lowest note taken early', () => {
  const upper = chord('right', [[56, 1], [60, 1], [67, 1]]);
  const early = { kind: 'roll' as const, bassFirst: 56, reason: 'early' };

  it('plays a sixteenth before the beat and ends where it was written to end', () => {
    const result = resultOf([
      { bar: 1, beatOffset: 0, hand: 'right', original: chord('right', [[72, 1]]) },
      { bar: 1, beatOffset: 2, hand: 'right', original: upper, moves: [early] },
    ]);
    const notes = performedNotes(result, bpm60);
    const bass = notes.find(n => n.pitch === 56)!;
    expect(EARLY_BASS_BEATS).toBe(0.25);
    expect(bass.beat).toBe(2 - 0.25);
    expect(bass.beat + bass.durationBeats).toBe(3);
    // The rest of the chord is on the beat.
    expect(notes.filter(n => n.pitch !== 56 && n.beat >= 2).map(n => n.beat)).toEqual([2, 2]);
  });

  it('is never before the previous chord of the same hand', () => {
    // The previous right-hand chord is 0.1 beat earlier: the note cannot go before it.
    const result = resultOf([
      { bar: 1, beatOffset: 1.9, hand: 'right', original: chord('right', [[72, 0.1]]) },
      { bar: 1, beatOffset: 2, hand: 'right', original: upper, moves: [early] },
    ]);
    expect(performedNotes(result, bpm60).find(n => n.pitch === 56)!.beat).toBeCloseTo(1.9, 9);
  });

  it('only the same hand counts: a chord of the other hand does not hold the note back', () => {
    const result = resultOf([
      { bar: 1, beatOffset: 1.9, hand: 'left', original: chord('left', [[40, 0.1]]) },
      { bar: 1, beatOffset: 2, hand: 'right', original: upper, moves: [early] },
    ]);
    expect(performedNotes(result, bpm60).find(n => n.pitch === 56)!.beat).toBe(1.75);
  });

  it('never starts before the score does', () => {
    const result = resultOf([{ bar: 1, beatOffset: 0, hand: 'right', original: upper, moves: [early] }]);
    expect(performedNotes(result, bpm60).find(n => n.pitch === 56)!.beat).toBe(0);
  });

  it('follows the bar lengths: a chord on the first beat of a bar follows the previous bar', () => {
    const waltz: ScoreTiming = { bars: [{ bar: 1, beats: 3 }, { bar: 2, beats: 3 }], bpm: 60 };
    const result = resultOf([
      { bar: 1, beatOffset: 2, hand: 'right', original: chord('right', [[72, 1]]) },
      { bar: 2, beatOffset: 0, hand: 'right', original: upper, moves: [early] },
    ]);
    // Bar 2 begins at beat 3; the note goes at beat 2.75.
    expect(performedNotes(result, waltz).find(n => n.pitch === 56)!.beat).toBe(2.75);
  });
});

describe('performedNotes — a chord the engine rolls', () => {
  it('plays the Brahms-style half-note tenth bottom to top', () => {
    const moments = [moment(1, 0, chord('right', [[66, 2], [81, 2]]), chord('left', [[33, 2]]))];
    const reach = computeHandReach(15);
    const result = rewriteScore(moments, reach, reach);
    expect(result.moments[0]!.right!.moves.map(m => m.kind)).toEqual(['roll']);
    const notes = performedNotes(result, bpm60);
    expect(notes.filter(n => n.hand === 'right').map(n => [n.pitch, n.beat])).toEqual([[66, 0], [81, 0.04]]);
  });

  it('plays a short chord with its lowest note taken early a sixteenth before the beat', () => {
    // Ab3 C4 G4 over L.H. F1 F2, a quarter-note chord in the Chopin C minor prelude.
    const moments = [
      moment(1, 0, chord('right', [[84, 1]]), chord('left', [[29, 1]])),
      moment(1, 2, chord('right', [[56, 1], [60, 1], [67, 1]]), chord('left', [[29, 1], [41, 1]])),
    ];
    const reach = computeHandReach(15);
    const result = rewriteScore(moments, reach, reach);
    const moves = result.moments[1]!.right!.moves;
    expect(moves).toEqual([expect.objectContaining({ kind: 'roll', bassFirst: 56 })]);
    const notes = performedNotes(result, bpm60).filter(n => n.hand === 'right');
    expect(notes.find(n => n.pitch === 56)!.beat).toBe(1.75);
    expect(notes.find(n => n.pitch === 60)!.beat).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Properties over random scores
// ---------------------------------------------------------------------------

const arbSpan = fc.float({ min: 14, max: 26, noNaN: true });
const arbChord = (hand: Hand): fc.Arbitrary<Chord> => {
  const [min, max] = hand === 'right' ? [48, 88] : [24, 66];
  return fc
    .uniqueArray(fc.tuple(fc.integer({ min, max }), fc.constantFrom(0.25, 0.5, 1, 2, 4)), { minLength: 1, maxLength: 6, selector: ([p]) => p })
    .map(pairs => ({ hand, beatOffset: 0, notes: pairs.map(([pitch, durationBeats]) => ({ pitch, durationBeats })) }));
};
const arbScore: fc.Arbitrary<Moment[]> = fc
  .array(
    fc.record({ step: fc.constantFrom(0.5, 1, 2), right: fc.option(arbChord('right'), { nil: null }), left: fc.option(arbChord('left'), { nil: null }) }),
    { minLength: 1, maxLength: 12 },
  )
  .map(items => {
    let beat = 0;
    return items.map(({ step, right, left }) => {
      const m = moment(Math.floor(beat / 4) + 1, beat % 4, right, left);
      beat += step;
      return m;
    });
  });
const arbBpm = fc.integer({ min: 40, max: 200 });

describe('performedNotes — properties over random scores', () => {
  const play = (moments: Moment[], span: number, bpm: number) => {
    const reach = computeHandReach(span);
    const timing: ScoreTiming = { bars: Array.from({ length: 6 }, (_, i) => ({ bar: i + 1, beats: 4 })), bpm };
    const result = rewriteScore(moments, reach, reach, 'conventional', timing);
    return { result, timing, notes: performedNotes(result, timing), moments: resolveMoments(result) };
  };

  // Feature: reach-fixes, Property: playing the rewrite keeps every note and its end
  it('plays every note of the rewrite once, and every note ends where it was written to end', () => {
    fc.assert(
      fc.property(arbScore, arbSpan, arbBpm, (score, span, bpm) => {
        const { notes, moments, timing } = play(score, span, bpm);
        const at = absoluteBeats(moments, timing);
        const written = moments.flatMap((m, i) =>
          (['right', 'left'] as const).flatMap(hand =>
            (m[hand]?.notes ?? []).map(n => ({ hand, pitch: n.pitch, end: at[i]! + n.durationBeats })),
          ),
        );
        const played = notes.map(n => ({ hand: n.hand, pitch: n.pitch, end: n.beat + n.durationBeats }));
        const key = (x: { hand: string; pitch: number; end: number }) => `${x.hand}|${x.pitch}|${x.end.toFixed(6)}`;
        // A roll never leaves a note shorter than 0.02 beat, so a note that short may end slightly later.
        const lenient = (list: typeof written) => list.map(key).sort();
        return played.length === written.length && JSON.stringify(lenient(played)) === JSON.stringify(lenient(written));
      }),
      { numRuns: runs(300) },
    );
  });

  // Feature: reach-fixes, Property: rolls go bottom to top, about 40 ms per note
  it('the notes of a rolled chord start in order of pitch, one roll step apart', () => {
    fc.assert(
      fc.property(arbScore, arbSpan, arbBpm, (score, span, bpm) => {
        const { result, timing, notes } = play(score, span, bpm);
        const at = absoluteBeats(resolveMoments(result), timing);
        const step = (ROLL_SECONDS_PER_NOTE * bpm) / 60;
        return result.moments.every((m, i) =>
          (['right', 'left'] as const).every(hand => {
            const c = m[hand];
            if (!c || !c.moves.some(mv => mv.kind === 'roll' && mv.bassFirst === undefined)) return true;
            const own = [...c.rewritten.notes].sort((a, b) => a.pitch - b.pitch);
            // A note too short to wait its turn starts as late as it can instead (see MIN_BEATS in performance.ts).
            if (own.some((n, r) => n.durationBeats - 0.02 < r * step)) return true;
            return own.every((n, r) =>
              notes.some(p => p.hand === hand && p.pitch === n.pitch && Math.abs(p.beat - (at[i]! + r * step)) < 1e-9),
            );
          }),
        );
      }),
      { numRuns: runs(300) },
    );
  });

  // Feature: reach-fixes, Property: the early note is a sixteenth early at most, and not before the previous chord
  it('an early lowest note starts at most a sixteenth before the beat and never before the hand\'s previous chord', () => {
    fc.assert(
      fc.property(arbScore, arbSpan, arbBpm, (score, span, bpm) => {
        const { result, timing, notes, moments } = play(score, span, bpm);
        const at = absoluteBeats(moments, timing);
        return result.moments.every((m, i) =>
          (['right', 'left'] as const).every(hand => {
            const early = m[hand]?.moves.find(mv => mv.kind === 'roll' && mv.bassFirst !== undefined);
            if (!early || early.kind !== 'roll') return true;
            const pitch = early.bassFirst!;
            const previous = moments.slice(0, i).map((x, j) => (x[hand] ? at[j]! : -Infinity)).reduce((a, b) => Math.max(a, b), 0);
            // The note's start is the earliest start among the hand's notes with this pitch at or after the previous chord.
            const candidates = notes.filter(p => p.hand === hand && p.pitch === pitch && p.beat >= previous - 1e-9 && p.beat <= at[i]! + 1e-9);
            return candidates.some(p => p.beat >= at[i]! - EARLY_BASS_BEATS - 1e-9 && p.beat >= previous - 1e-9);
          }),
        );
      }),
      { numRuns: runs(300) },
    );
  });

  // Feature: reach-fixes, Property: chords that are not rolled are played on the beat
  it('notes of chords with no roll move start on the beat', () => {
    fc.assert(
      fc.property(arbScore, arbSpan, arbBpm, (score, span, bpm) => {
        const { result, timing, notes, moments } = play(score, span, bpm);
        const at = absoluteBeats(moments, timing);
        const onBeats = new Set(
          result.moments.flatMap((m, i) =>
            (['right', 'left'] as const)
              .filter(hand => !m[hand]?.moves.some(mv => mv.kind === 'roll'))
              .flatMap(hand => (moments[i]![hand]?.notes ?? []).map(n => `${hand}|${n.pitch}|${at[i]!.toFixed(6)}`)),
          ),
        );
        // Every such note is among the played notes at its written start.
        const startedBy = new Set(notes.map(n => `${n.hand}|${n.pitch}|${n.beat.toFixed(6)}`));
        return [...onBeats].every(k => startedBy.has(k));
      }),
      { numRuns: runs(200) },
    );
  });
});
