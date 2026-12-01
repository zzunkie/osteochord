/**
 * Property-based and example tests for the rewrite engine.
 *
 * Property numbers follow the design document (Properties 1-9). The steering
 * file music-engine.md lists the same invariants as 1-7, with melody and bass
 * as one property and third/seventh protection folded into conservation.
 *
 * Each property runs on single chords and, where the property is about a whole
 * score, on random scores through `rewriteScore` and `resolveMoments` (which
 * puts handed-off notes into the receiving hand).
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { rewriteChord, rewriteScore, samePitchClasses } from './rewriter.ts';
import { resolveMoments, writtenMoments } from './resolve.ts';
import { assessScore } from './xray.ts';
import { absoluteBeats, heldWithFingers } from './timing.ts';
import { computeHandReach, chordFits } from '../reach/reachModel.ts';
import type {
  Chord,
  Hand,
  KeyboardSize,
  Moment,
  MidiPitch,
  Note,
  RewriteMove,
  RewrittenChord,
} from './types.ts';
import { runs } from '../testRuns.ts';

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/** A set of 1–6 distinct pitches within one hand's plausible range. */
function arbPitches(min: number, max: number): fc.Arbitrary<MidiPitch[]> {
  return fc
    .uniqueArray(fc.integer({ min, max }), { minLength: 1, maxLength: 6 })
    .map(ps => ps.sort((a, b) => a - b));
}

function makeNote(pitch: MidiPitch): Note {
  return { pitch, durationBeats: 1 };
}

function makeChord(pitches: MidiPitch[], hand: Hand = 'right'): Chord {
  return { hand, notes: pitches.map(makeNote), beatOffset: 0 };
}

/** A hand span between 14 and 28 cm (covers the full research range). */
const arbSpanCm = fc.float({ min: 14.0, max: 28.0, noNaN: true });

const arbKeyboard = fc.constantFrom<KeyboardSize>('conventional', 'DS6.0', 'DS5.5');

const arbDuration = fc.constantFrom(0.25, 0.5, 1.0, 2.0);

/** Two spans, smaller first. */
const arbSpanPair = fc.tuple(arbSpanCm, arbSpanCm).map(([a, b]) =>
  a <= b ? [a, b] as [number, number] : [b, a] as [number, number],
);

/** A chord of 1–6 distinct pitches, each with its own duration. */
function arbChord(hand: Hand): fc.Arbitrary<Chord> {
  const [min, max] = hand === 'right' ? [48, 84] : [28, 72];
  return fc
    .uniqueArray(fc.tuple(fc.integer({ min, max }), arbDuration), {
      minLength: 1,
      maxLength: 6,
      selector: ([pitch]) => pitch,
    })
    .map(pairs => ({
      hand,
      notes: pairs.map(([pitch, durationBeats]) => ({ pitch, durationBeats })),
      beatOffset: 0,
    }));
}

const arbBeatOffset = fc.constantFrom(0, 0.5, 1, 1.5, 2, 2.5, 3);

/** A moment with a right-hand and/or left-hand chord. */
const arbMoment: fc.Arbitrary<Moment> = fc
  .record({
    bar: fc.integer({ min: 1, max: 20 }),
    beatOffset: arbBeatOffset,
    right: fc.option(arbChord('right'), { nil: null }),
    left: fc.option(arbChord('left'), { nil: null }),
  })
  .map(m => ({
    ...m,
    right: m.right && { ...m.right, beatOffset: m.beatOffset },
    left: m.left && { ...m.left, beatOffset: m.beatOffset },
  }));

/**
 * A score of 1–20 moments, in score order with one moment per bar and beat, as
 * the MusicXML and MIDI readers produce them. (A hand holds notes from earlier
 * moments, so a score whose moments run backwards in time has no meaning.)
 */
const arbMoments: fc.Arbitrary<Moment[]> = fc.array(arbMoment, { minLength: 1, maxLength: 20 }).map(ms => {
  const ordered = [...ms].sort((a, b) => a.bar - b.bar || a.beatOffset - b.beatOffset);
  return ordered.filter((m, i) => i === 0 || m.bar !== ordered[i - 1]!.bar || m.beatOffset !== ordered[i - 1]!.beatOffset);
});

function makeMoment(rhPitches: MidiPitch[], lhPitches: MidiPitch[] = []): Moment {
  return {
    bar: 1,
    beatOffset: 0,
    right: rhPitches.length > 0 ? makeChord(rhPitches, 'right') : null,
    left:  lhPitches.length > 0 ? makeChord(lhPitches, 'left')  : null,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const pcOf = (p: MidiPitch): number => ((p % 12) + 12) % 12;
const pitchesOf = (c: Chord | null): MidiPitch[] => (c ? c.notes.map(n => n.pitch) : []);

/** True when a chord's outermost two notes already exceed the reach: no move can help. */
function widestPairFits(pitches: MidiPitch[], span: number, keyboard: KeyboardSize): boolean {
  if (pitches.length < 2) return true;
  const sorted = [...pitches].sort((a, b) => a - b);
  return chordFits(makeChord([sorted[0]!, sorted[sorted.length - 1]!]), computeHandReach(span, keyboard), keyboard);
}

/**
 * Replays a chord's moves to see which notes stay, which go to the other hand
 * and which are dropped. Follows the engine's rule of acting on the first note
 * with the named pitch.
 */
function replay(chord: Chord, moves: RewriteMove[]): {
  kept: Note[];
  handed: Note[];
  dropped: Note[];
  stateBefore: MidiPitch[][];
} {
  let kept = chord.notes.map(n => ({ ...n }));
  const handed: Note[] = [];
  const dropped: Note[] = [];
  const stateBefore: MidiPitch[][] = [];
  for (const move of moves) {
    stateBefore.push(kept.map(n => n.pitch));
    if (move.kind === 'roll' || move.kind === 'release-held') continue;
    const idx = kept.findIndex(n => n.pitch === move.pitch);
    if (idx === -1) throw new Error(`move names pitch ${move.pitch} that the chord does not have`);
    const note = kept[idx]!;
    if (move.kind === 'octave-shift') {
      kept = kept.map((n, i) => (i === idx ? { ...n, pitch: n.pitch + move.semitones } : n));
    } else {
      kept = kept.filter((_, i) => i !== idx);
      (move.kind === 'hand-off' ? handed : dropped).push(note);
    }
  }
  return { kept, handed, dropped, stateBefore };
}

// ---------------------------------------------------------------------------
// Property 1: Reach after rewriting
// ---------------------------------------------------------------------------

describe('Property 1 — reach after rewriting', () => {
  // Feature: score-xray, Property 1: Reach after rewriting
  it('the rewritten chord fits when a fit was achievable', () => {
    fc.assert(
      fc.property(
        arbPitches(48, 84),
        arbSpanCm,
        arbKeyboard,
        (pitches, span, keyboard) => {
          const chord   = makeChord(pitches, 'right');
          const reach   = computeHandReach(span, keyboard);
          const result  = rewriteChord(chord, reach, null, reach, keyboard);

          // If even the outermost two notes exceed reach, the engine cannot help.
          if (!widestPairFits(pitches, span, keyboard)) return true;

          return chordFits(result.rewritten, reach, keyboard);
        },
      ),
      { numRuns: runs(500) },
    );
  });

  // Feature: score-xray, Property 1: Reach after rewriting
  it('every chord of a rewritten score fits in the hand that plays it, handed-off notes included', () => {
    fc.assert(
      fc.property(arbMoments, arbSpanCm, arbSpanCm, arbKeyboard, (moments, rightSpan, leftSpan, keyboard) => {
        const rightReach = computeHandReach(rightSpan, keyboard);
        const leftReach  = computeHandReach(leftSpan, keyboard);
        const resolved   = resolveMoments(rewriteScore(moments, rightReach, leftReach, keyboard));

        return moments.every((original, i) => {
          const after = resolved[i]!;
          const rightOk = !original.right || !widestPairFits(pitchesOf(original.right), rightSpan, keyboard)
            || !after.right || chordFits(after.right, rightReach, keyboard);
          const leftOk = !original.left || !widestPairFits(pitchesOf(original.left), leftSpan, keyboard)
            || !after.left || chordFits(after.left, leftReach, keyboard);
          return rightOk && leftOk;
        });
      }),
      { numRuns: runs(500) },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 2: Melody preservation
// ---------------------------------------------------------------------------

describe('Property 2 — melody preservation', () => {
  // Feature: score-xray, Property 2: Melody preservation
  it('the highest RH note is preserved when it fits alone', () => {
    fc.assert(
      fc.property(
        arbPitches(48, 84),
        arbSpanCm,
        arbKeyboard,
        (pitches, span, keyboard) => {
          const melody  = Math.max(...pitches);
          const chord   = makeChord(pitches, 'right');
          const reach   = computeHandReach(span, keyboard);

          // Skip if even a single note somehow can't fit (degenerate reach).
          if (reach.justReachableCm <= 0) return true;

          const result = rewriteChord(chord, reach, null, reach, keyboard);
          const rewrittenPitches = result.rewritten.notes.map(n => n.pitch);

          // A single note always fits, so the engine has no reason to remove it.
          return rewrittenPitches.includes(melody);
        },
      ),
      { numRuns: runs(500) },
    );
  });

  // Feature: score-xray, Property 2: Melody preservation
  // Narrowed in Kiro run 19. The melody at a moment is the highest note the right hand sounds there with its
  // fingers: the highest note it strikes, or a higher note it still holds from an earlier chord. A teacher never
  // lets go of a held melody to the pedal, so when the right hand cannot reach the notes it strikes under its held
  // melody, the left hand plays them, and the right hand strikes nothing there. "The highest note the right hand
  // strikes is still struck by the right hand" no longer holds for those notes. Counterexample (Brahms Op. 118
  // No. 2, bar 1 beat 2, 18.0 cm): the right hand holds F#4 D5 (half notes) and strikes A3; the left hand, free,
  // plays A3. What holds: the highest right-hand note at each moment is still played by the right hand, unless
  // the right hand still holds a higher note with its fingers there, in the rewrite as written.
  it('in a rewritten score, the original highest RH note is still played by the right hand, or lies under a note the right hand still holds', () => {
    fc.assert(
      fc.property(arbMoments, arbSpanCm, arbSpanCm, arbKeyboard, (moments, rightSpan, leftSpan, keyboard) => {
        const rightReach = computeHandReach(rightSpan, keyboard);
        const leftReach  = computeHandReach(leftSpan, keyboard);
        const result     = rewriteScore(moments, rightReach, leftReach, keyboard);
        const resolved   = resolveMoments(result);
        const heldAfter  = heldWithFingers(writtenMoments(result));
        return moments.every((original, i) => {
          if (!original.right) return true;
          const melody = Math.max(...pitchesOf(original.right));
          if (pitchesOf(resolved[i]!.right).includes(melody)) return true;
          return heldAfter[i]!.right.some(p => p > melody);
        });
      }),
      { numRuns: runs(500) },
    );
  });

  // Feature: score-xray, Property 2: Melody preservation (the counterexample above, as an example)
  it('Brahms Op. 118 No. 2 bar 1, 18 cm: A3 under the held D5 goes to the left hand; D5 stays under the finger', () => {
    const half = (pitches: MidiPitch[], beatOffset: number, hand: Hand, d: number): Chord =>
      ({ hand, beatOffset, notes: pitches.map(pitch => ({ pitch, durationBeats: d })) });
    const moments: Moment[] = [
      { bar: 1, beatOffset: 0, right: half([66, 74], 0, 'right', 2), left: half([33], 0, 'left', 1) },
      { bar: 1, beatOffset: 1, right: half([57], 1, 'right', 0.5), left: null },
    ];
    const reach = computeHandReach(18, 'conventional');
    const result = rewriteScore(moments, reach, reach, 'conventional');
    const resolved = resolveMoments(result);
    expect(resolved[1]!.right).toBeNull();
    expect(pitchesOf(resolved[1]!.left)).toEqual([57]);
    expect(heldWithFingers(writtenMoments(result))[1]!.right).toContain(74);
    expect(result.moments[1]!.right!.moves.some(m => m.kind === 'release-held')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Property 3: Bass preservation
// ---------------------------------------------------------------------------

describe('Property 3 — bass preservation', () => {
  // Feature: score-xray, Property 3: Bass preservation
  it('the lowest LH note is preserved when it fits alone', () => {
    fc.assert(
      fc.property(
        arbPitches(28, 60),
        arbSpanCm,
        arbKeyboard,
        (pitches, span, keyboard) => {
          const bass   = Math.min(...pitches);
          const chord  = makeChord(pitches, 'left');
          const reach  = computeHandReach(span, keyboard);

          if (reach.justReachableCm <= 0) return true;

          const result = rewriteChord(chord, reach, null, reach, keyboard);
          const rewrittenPitches = result.rewritten.notes.map(n => n.pitch);
          return rewrittenPitches.includes(bass);
        },
      ),
      { numRuns: runs(500) },
    );
  });

  // Feature: score-xray, Property 3: Bass preservation
  it('in a rewritten score, the original lowest LH note is still played by the left hand', () => {
    fc.assert(
      fc.property(arbMoments, arbSpanCm, arbSpanCm, arbKeyboard, (moments, rightSpan, leftSpan, keyboard) => {
        const rightReach = computeHandReach(rightSpan, keyboard);
        const leftReach  = computeHandReach(leftSpan, keyboard);
        const resolved   = resolveMoments(rewriteScore(moments, rightReach, leftReach, keyboard));
        return moments.every((original, i) => {
          if (!original.left) return true;
          return pitchesOf(resolved[i]!.left).includes(Math.min(...pitchesOf(original.left)));
        });
      }),
      { numRuns: runs(500) },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 4: Pitch-class conservation
// ---------------------------------------------------------------------------

describe('Property 4 — pitch-class conservation', () => {
  // Feature: score-xray, Property 4: Pitch-class conservation
  it('the pitch classes across both hands are unchanged when no omit occurs', () => {
    fc.assert(
      fc.property(
        arbPitches(48, 84),
        arbSpanCm,
        arbKeyboard,
        (pitches, span, keyboard) => {
          const chord   = makeChord(pitches, 'right');
          const reach   = computeHandReach(span, keyboard);
          const result  = rewriteChord(chord, reach, null, reach, keyboard);

          const hasOmit = result.moves.some(m => m.kind === 'omit');
          if (hasOmit) return true; // omit is explicitly allowed to change PCs

          // Include notes handed off: they keep sounding in the other hand.
          const handedOffPitches = result.moves
            .filter(m => m.kind === 'hand-off')
            .map(m => (m as { kind: 'hand-off'; pitch: number }).pitch);

          const allOrigPitches   = chord.notes.map(n => n.pitch);
          const allRewPitches    = [
            ...result.rewritten.notes.map(n => n.pitch),
            ...handedOffPitches,
          ];

          return samePitchClasses(allOrigPitches, allRewPitches);
        },
      ),
      { numRuns: runs(500) },
    );
  });

  // Feature: score-xray, Property 4: Pitch-class conservation
  it('in a rewritten score, every pitch class sounding at a moment still sounds unless the engine recorded it as omitted', () => {
    fc.assert(
      fc.property(arbMoments, arbSpanCm, arbSpanCm, arbKeyboard, (moments, rightSpan, leftSpan, keyboard) => {
        const rightReach = computeHandReach(rightSpan, keyboard);
        const leftReach  = computeHandReach(leftSpan, keyboard);
        const result     = rewriteScore(moments, rightReach, leftReach, keyboard);
        const resolved   = resolveMoments(result);

        return moments.every((original, i) => {
          const before  = new Set([...pitchesOf(original.right), ...pitchesOf(original.left)].map(pcOf));
          const after   = new Set([...pitchesOf(resolved[i]!.right), ...pitchesOf(resolved[i]!.left)].map(pcOf));
          const omitted = new Set(
            [result.moments[i]!.right, result.moments[i]!.left]
              .flatMap(c => c?.moves ?? [])
              .filter(mv => mv.kind === 'omit')
              .map(mv => pcOf((mv as { pitch: MidiPitch }).pitch)),
          );
          const nothingAdded = [...after].every(pc => before.has(pc));
          const nothingLost  = [...before].every(pc => after.has(pc) || omitted.has(pc));
          return nothingAdded && nothingLost;
        });
      }),
      { numRuns: runs(500) },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 5: Third and seventh protection
// ---------------------------------------------------------------------------

describe('Property 5 — third and seventh protection', () => {
  // Feature: score-xray, Property 5: Third and seventh protection
  it('an omitted note is never 3, 4, 10 or 11 semitones above the lowest note of the chord it left', () => {
    fc.assert(
      fc.property(
        arbPitches(40, 84),
        arbSpanCm,
        arbKeyboard,
        (pitches, span, keyboard) => {
          const chord  = makeChord(pitches, 'right');
          const reach  = computeHandReach(span, keyboard);
          const result = rewriteChord(chord, reach, null, reach, keyboard);
          const { stateBefore } = replay(chord, result.moves);

          return result.moves.every((move, i) => {
            if (move.kind !== 'omit') return true;
            const before = stateBefore[i]!;
            // The third and seventh only exist in a chord of three or more notes.
            if (before.length < 3) return true;
            const root = Math.min(...before);
            const interval = (pcOf(move.pitch) - pcOf(root) + 12) % 12;
            return ![3, 4, 10, 11].includes(interval);
          });
        },
      ),
      { numRuns: runs(300) },
    );
  });

  // Feature: score-xray, Property 5: Third and seventh protection
  it('the third of a minor triad with an octave double is not omitted', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 48, max: 72 }),
        arbSpanCm,
        arbKeyboard,
        (root, span, keyboard) => {
          const third = root + 3;
          const chord  = makeChord([root, third, root + 7, root + 12], 'right');
          const reach  = computeHandReach(span, keyboard);
          const result = rewriteChord(chord, reach, null, reach, keyboard);
          const omittedPcs = result.moves
            .filter(m => m.kind === 'omit')
            .map(m => pcOf((m as { kind: 'omit'; pitch: number }).pitch));
          return !omittedPcs.includes(pcOf(third));
        },
      ),
      { numRuns: runs(300) },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 6: No-op on fitting scores
// ---------------------------------------------------------------------------

describe('Property 6 — no-op on fitting scores', () => {
  // Feature: score-xray, Property 6: No-op on fitting scores
  it('a chord that already fits is returned with no moves', () => {
    fc.assert(
      fc.property(
        arbPitches(48, 84),
        arbSpanCm,
        arbKeyboard,
        (pitches, span, keyboard) => {
          const chord  = makeChord(pitches, 'right');
          const reach  = computeHandReach(span, keyboard);
          if (!chordFits(chord, reach, keyboard)) return true; // precondition
          const result = rewriteChord(chord, reach, null, reach, keyboard);
          return result.moves.length === 0
            && JSON.stringify(result.rewritten) === JSON.stringify(chord);
        },
      ),
      { numRuns: runs(300) },
    );
  });

  // Feature: score-xray, Property 6: No-op on fitting scores
  it('a score where every chord fits is returned unchanged', () => {
    // Every chord sits inside one octave (16.5 cm), which fits any span from 17 cm up.
    const arbNarrowChord = (hand: Hand, base: number): fc.Arbitrary<Chord> =>
      fc.uniqueArray(fc.tuple(fc.integer({ min: 0, max: 12 }), arbDuration), {
        minLength: 1, maxLength: 4, selector: ([offset]) => offset,
      }).map(pairs => ({
        hand,
        notes: pairs.map(([offset, durationBeats]) => ({ pitch: base + offset, durationBeats })),
        beatOffset: 0,
      }));
    const arbFittingMoments: fc.Arbitrary<Moment[]> = fc.array(
      fc
        .record({
          bar: fc.integer({ min: 1, max: 20 }),
          beatOffset: arbBeatOffset,
          right: fc.option(arbNarrowChord('right', 60), { nil: null }),
          left: fc.option(arbNarrowChord('left', 40), { nil: null }),
        })
        .map(m => ({
          ...m,
          right: m.right && { ...m.right, beatOffset: m.beatOffset },
          left: m.left && { ...m.left, beatOffset: m.beatOffset },
        })),
      { minLength: 1, maxLength: 20 },
    );

    fc.assert(
      fc.property(arbFittingMoments, fc.float({ min: 17.5, max: 28, noNaN: true }), arbKeyboard, (moments, span, keyboard) => {
        const reach  = computeHandReach(span, keyboard);
        const result = rewriteScore(moments, reach, reach, keyboard);
        const noMoves = result.moments.every(m => (m.right?.moves.length ?? 0) === 0 && (m.left?.moves.length ?? 0) === 0);
        const resolved = resolveMoments(result);
        const unchanged = moments.every((m, i) =>
          JSON.stringify(resolved[i]!.right) === JSON.stringify(m.right)
          && JSON.stringify(resolved[i]!.left) === JSON.stringify(m.left));
        return noMoves && unchanged;
      }),
      { numRuns: runs(300) },
    );
  });

  it('a fitting score is returned unchanged by rewriteScore', () => {
    const span   = 28.0;
    const reach  = computeHandReach(span, 'conventional');
    const moments: Moment[] = [
      makeMoment([60, 64, 67]),  // C major chord — fits any reasonable hand
      makeMoment([62, 65, 69]),  // D minor chord
    ];
    const result = rewriteScore(moments, reach, reach, 'conventional');
    result.moments.forEach(m => {
      expect(m.right?.moves.length ?? 0).toBe(0);
      expect(m.left?.moves.length  ?? 0).toBe(0);
    });
  });
});

// ---------------------------------------------------------------------------
// Property 7: Monotonicity
// ---------------------------------------------------------------------------

describe('Property 7 — monotonicity', () => {
  // Feature: score-xray, Property 7: Monotonicity
  it('if a chord fits at span X, it fits at any span Y > X', () => {
    fc.assert(
      fc.property(
        arbPitches(48, 84),
        arbSpanPair,
        arbKeyboard,
        (pitches, [smallSpan, largeSpan], keyboard) => {
          const chord      = makeChord(pitches, 'right');
          const smallReach = computeHandReach(smallSpan, keyboard);
          const largeReach = computeHandReach(largeSpan, keyboard);

          // If it fits with the small span it must fit with the large span.
          return !chordFits(chord, smallReach, keyboard) || chordFits(chord, largeReach, keyboard);
        },
      ),
      { numRuns: runs(500) },
    );
  });

  // Feature: score-xray, Property 7: Monotonicity
  it('a larger span produces no more omit moves than a smaller span', () => {
    fc.assert(
      fc.property(
        // 3-note chords with clear pitch separation to keep engine behaviour deterministic.
        fc.tuple(
          fc.integer({ min: 48, max: 60 }),
          fc.integer({ min: 61, max: 72 }),
          fc.integer({ min: 73, max: 84 }),
        ),
        arbSpanPair,
        arbKeyboard,
        ([p1, p2, p3], [smallSpan, largeSpan], keyboard) => {
          const chord      = makeChord([p1, p2, p3], 'right');
          const smallReach = computeHandReach(smallSpan, keyboard);
          const largeReach = computeHandReach(largeSpan, keyboard);
          const small      = rewriteChord(chord, smallReach, null, smallReach, keyboard);
          const large      = rewriteChord(chord, largeReach, null, largeReach, keyboard);

          const omitCount = (r: typeof small) => r.moves.filter(m => m.kind === 'omit').length;
          return omitCount(large) <= omitCount(small);
        },
      ),
      { numRuns: runs(300) },
    );
  });

  // Feature: score-xray, Property 7: Monotonicity
  // A hand's rewrite of one chord decides which notes it still holds at its next chord, so on a score where
  // a hand holds a note while it strikes again, a smaller span can change an early chord more (taking a note
  // away) and so spare a later one, while a larger span changes the later chord alone: that is two chords for
  // one. No greedy rewrite can rule that out (see heldNotes.test.ts, which checks the chords that stay too
  // wide instead). This property therefore runs on scores where no hand holds a note into its own next chord.
  it('a larger span rewrites no more chords of the same score than a smaller span', () => {
    /** The same score with every note cut off where its own hand strikes next. */
    const notHeldIntoNextChord = (moments: Moment[]): Moment[] => {
      const at = absoluteBeats(moments);
      return moments.map((m, i) => {
        const cut = (hand: Hand): Chord | null => {
          const c = m[hand];
          if (!c) return null;
          const next = moments.findIndex((later, j) => j > i && later[hand] !== null && at[j]! > at[i]!);
          const room = next === -1 ? Infinity : at[next]! - at[i]!;
          return { ...c, notes: c.notes.map(n => ({ ...n, durationBeats: Math.min(n.durationBeats, room) })) };
        };
        return { ...m, right: cut('right'), left: cut('left') };
      });
    };
    const rewrittenChords = (moments: Moment[], span: number, keyboard: KeyboardSize): number => {
      const reach = computeHandReach(span, keyboard);
      return rewriteScore(moments, reach, reach, keyboard).moments
        .flatMap(m => [m.right, m.left])
        .filter((c): c is RewrittenChord => c !== null && c.moves.length > 0).length;
    };
    fc.assert(
      fc.property(arbMoments.map(notHeldIntoNextChord), arbSpanPair, arbKeyboard, (moments, [smallSpan, largeSpan], keyboard) =>
        rewrittenChords(moments, largeSpan, keyboard) <= rewrittenChords(moments, smallSpan, keyboard)),
      { numRuns: runs(300) },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 8: Idempotence
// ---------------------------------------------------------------------------

describe('Property 8 — idempotence', () => {
  // Feature: score-xray, Property 8: Idempotence
  it('when the first rewrite achieves a fit, rewriting again changes nothing', () => {
    fc.assert(
      fc.property(
        arbPitches(48, 84),
        arbSpanCm,
        arbKeyboard,
        (pitches, span, keyboard) => {
          const chord  = makeChord(pitches, 'right');
          const reach  = computeHandReach(span, keyboard);
          const once   = rewriteChord(chord, reach, null, reach, keyboard);

          // Idempotence is only meaningful when the first rewrite achieved a fit.
          if (!chordFits(once.rewritten, reach, keyboard)) return true;

          const twice  = rewriteChord(once.rewritten, reach, null, reach, keyboard);
          const pOnce  = once.rewritten.notes.map(n => n.pitch).sort((a, b) => a - b);
          const pTwice = twice.rewritten.notes.map(n => n.pitch).sort((a, b) => a - b);
          return JSON.stringify(pOnce) === JSON.stringify(pTwice) && twice.moves.length === 0;
        },
      ),
      { numRuns: runs(500) },
    );
  });

  // Feature: score-xray, Property 8: Idempotence
  it('rewriting a rewritten score again gives the same score and no moves', () => {
    fc.assert(
      fc.property(arbMoments, arbSpanCm, arbKeyboard, (moments, span, keyboard) => {
        const reach    = computeHandReach(span, keyboard);
        // The rewritten score as written: a held note let go of for the pedal is a shorter note there.
        const once     = writtenMoments(rewriteScore(moments, reach, reach, keyboard));
        const allFit   = assessScore(once, { right: reach, left: reach }, keyboard).every(c => c.status !== 'unreachable');
        if (!allFit) return true; // idempotence only applies once the first pass fits everything, held notes included

        const second   = rewriteScore(once, reach, reach, keyboard);
        const noMoves  = second.moments.every(m => (m.right?.moves.length ?? 0) === 0 && (m.left?.moves.length ?? 0) === 0);
        return noMoves && JSON.stringify(writtenMoments(second)) === JSON.stringify(once);
      }),
      { numRuns: runs(500) },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 9: Duration invariance
// ---------------------------------------------------------------------------

describe('Property 9 — duration invariance', () => {
  // Feature: score-xray, Property 9: Duration invariance
  it('note durations are unchanged by any rewrite move (except omitted notes)', () => {
    fc.assert(
      fc.property(
        arbPitches(48, 84),
        arbSpanCm,
        arbKeyboard,
        (pitches, span, keyboard) => {
          // Assign distinct durations so we can track them.
          const notes: Note[] = pitches.map((p, i) => ({ pitch: p, durationBeats: (i + 1) * 0.5 }));
          const chord  = { hand: 'right' as const, notes, beatOffset: 0 };
          const reach  = computeHandReach(span, keyboard);
          const result = rewriteChord(chord, reach, null, reach, keyboard);

          const omittedPitches = new Set(
            result.moves
              .filter(m => m.kind === 'omit')
              .map(m => (m as { kind: 'omit'; pitch: number }).pitch),
          );
          const origDuration = new Map(chord.notes.map(n => [n.pitch, n.durationBeats]));

          // For octave-shifted notes, map the shifted pitch back to the original.
          const shiftedFrom = new Map<MidiPitch, MidiPitch>();
          for (const m of result.moves) {
            if (m.kind === 'octave-shift') {
              shiftedFrom.set(m.pitch + m.semitones, m.pitch);
            }
          }

          for (const rNote of result.rewritten.notes) {
            if (omittedPitches.has(rNote.pitch)) continue;
            const origPitch = shiftedFrom.get(rNote.pitch) ?? rNote.pitch;
            const expectedDuration = origDuration.get(origPitch);
            if (expectedDuration === undefined) continue;
            expect(rNote.durationBeats).toBe(expectedDuration);
          }
          return true;
        },
      ),
      { numRuns: runs(500) },
    );
  });

  // Feature: score-xray, Property 9: Duration invariance
  it('in a rewritten score, every surviving note keeps its duration, including notes handed to the other hand', () => {
    fc.assert(
      fc.property(arbMoments, arbSpanCm, arbSpanCm, arbKeyboard, (moments, rightSpan, leftSpan, keyboard) => {
        const rightReach = computeHandReach(rightSpan, keyboard);
        const leftReach  = computeHandReach(leftSpan, keyboard);
        const result     = rewriteScore(moments, rightReach, leftReach, keyboard);
        const resolved   = resolveMoments(result);

        return moments.every((original, i) => {
          // Durations of the notes the engine says were removed from the chord.
          const dropped = [original.right, original.left].flatMap((chord, k) => {
            const rewritten = k === 0 ? result.moments[i]!.right : result.moments[i]!.left;
            return chord && rewritten ? replay(chord, rewritten.moves).dropped : [];
          });
          const expected = [...(original.right?.notes ?? []), ...(original.left?.notes ?? [])]
            .map(n => n.durationBeats)
            .sort((a, b) => a - b);
          for (const d of dropped) expected.splice(expected.indexOf(d.durationBeats), 1);

          const actual = [...(resolved[i]!.right?.notes ?? []), ...(resolved[i]!.left?.notes ?? [])]
            .map(n => n.durationBeats)
            .sort((a, b) => a - b);
          return JSON.stringify(actual) === JSON.stringify(expected);
        });
      }),
      { numRuns: runs(500) },
    );
  });
});

// ---------------------------------------------------------------------------
// samePitchClasses helper (used by Property 4)
// ---------------------------------------------------------------------------

describe('samePitchClasses helper', () => {
  const arbPitchList = fc.array(fc.integer({ min: 21, max: 108 }), { minLength: 0, maxLength: 8 });

  // Feature: score-xray, Property 4: Pitch-class conservation (helper coverage)
  it('is reflexive and symmetric', () => {
    fc.assert(
      fc.property(arbPitchList, arbPitchList, (a, b) =>
        samePitchClasses(a, a) && samePitchClasses(a, b) === samePitchClasses(b, a)),
      { numRuns: runs(300) },
    );
  });

  // Feature: score-xray, Property 4: Pitch-class conservation (helper coverage)
  it('ignores octave, order and repeated pitch classes', () => {
    fc.assert(
      fc.property(
        arbPitchList,
        fc.array(fc.integer({ min: -3, max: 3 }), { minLength: 8, maxLength: 8 }),
        (pitches, octaveShifts) => {
          const moved    = pitches.map((p, i) => p + 12 * octaveShifts[i % octaveShifts.length]!);
          const reversed = [...moved].reverse();
          const doubled  = [...reversed, ...pitches];
          return samePitchClasses(pitches, moved)
            && samePitchClasses(pitches, reversed)
            && samePitchClasses(pitches, doubled);
        },
      ),
      { numRuns: runs(300) },
    );
  });

  // Feature: score-xray, Property 4: Pitch-class conservation (helper coverage)
  it('tells apart two lists that differ in one pitch class', () => {
    fc.assert(
      fc.property(
        arbPitchList,
        fc.integer({ min: 21, max: 108 }),
        (pitches, extra) => {
          const hasClass = pitches.some(p => pcOf(p) === pcOf(extra));
          // Adding a new pitch class changes the set; adding an existing one does not.
          return samePitchClasses(pitches, [...pitches, extra]) === hasClass;
        },
      ),
      { numRuns: runs(300) },
    );
  });

  // Feature: score-xray, Property 4: Pitch-class conservation (helper coverage)
  it('treats negative MIDI numbers as their pitch class', () => {
    expect(samePitchClasses([-1], [11])).toBe(true);
    expect(samePitchClasses([-12], [0, 12])).toBe(true);
    expect(samePitchClasses([-1], [0])).toBe(false);
  });

  it('treats two empty lists as the same and an empty list as different from a note', () => {
    expect(samePitchClasses([], [])).toBe(true);
    expect(samePitchClasses([], [60])).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Example tests
// ---------------------------------------------------------------------------

describe('example: C4–E4–G4–C5 (wide-octave chord) with 18 cm span', () => {
  it('fits after rewriting', () => {
    // C4(60) C5(72): octave = 16.5 cm → fits at 18 cm span. This chord fits already.
    const chord  = makeChord([60, 64, 67, 72], 'right');
    const reach  = computeHandReach(18.0, 'conventional');
    const result = rewriteChord(chord, reach, null, reach, 'conventional');
    expect(chordFits(result.rewritten, reach, 'conventional')).toBe(true);
  });
});

describe('example: C4–G4–E5–C6 (two-octave chord) with 15 cm span', () => {
  it('fits after rewriting', () => {
    // C4(60)–C6(84): two octaves = 23.5 cm → far too wide for 15 cm span
    const chord  = makeChord([60, 67, 76, 84], 'right');
    const reach  = computeHandReach(15.0, 'conventional');
    const result = rewriteChord(chord, reach, null, reach, 'conventional');
    expect(chordFits(result.rewritten, reach, 'conventional')).toBe(true);
    expect(result.moves.length).toBeGreaterThan(0);
  });
});

describe('example: a score where every chord fits is returned unchanged', () => {
  it('produces no moves', () => {
    const reach   = computeHandReach(25.0, 'conventional');
    const moments = [makeMoment([60, 64], [48, 52])];
    const result  = rewriteScore(moments, reach, reach, 'conventional');
    expect(result.moments[0]!.right!.moves).toHaveLength(0);
    expect(result.moments[0]!.left!.moves).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Regression: melody note dropped by drop-double when both endpoints are
// an octave apart and one is bass, the other is melody.
// fast-check seeds: [48,58,70],14,"conventional" and [48,68,80],14,"conventional"
// Root cause: tryDropDouble set toDrop = b when a === bass, without checking
// whether b itself is the melody.  Fixed by skipping the pair when toDrop is
// protected (melody or bass).
// ---------------------------------------------------------------------------

describe('regression — melody preserved when drop-double would otherwise remove it', () => {
  it('[48,58,70] RH, 14 cm, conventional: melody Bb4(70) is kept', () => {
    // After hand-off removes C3(48) to LH, the remaining chord is [Bb3(58), Bb4(70)].
    // These are exactly 12 semitones apart — formerly treated as a doubled octave —
    // but Bb4 is the melody and must not be dropped.
    const chord  = makeChord([48, 58, 70], 'right');
    const reach  = computeHandReach(14.0, 'conventional');
    const result = rewriteChord(chord, reach, null, reach, 'conventional');
    expect(result.rewritten.notes.map(n => n.pitch)).toContain(70);
  });

  it('[48,68,80] RH, 14 cm, conventional: melody G#5(80) is kept', () => {
    // Same pattern: hand-off removes C3(48), leaving [Ab4(68), Ab5(80)].
    // 80 − 68 = 12, so formerly treated as a doubled octave.
    // Ab5(80) is the melody and must survive.
    const chord  = makeChord([48, 68, 80], 'right');
    const reach  = computeHandReach(14.0, 'conventional');
    const result = rewriteChord(chord, reach, null, reach, 'conventional');
    expect(result.rewritten.notes.map(n => n.pitch)).toContain(80);
  });
});

// ---------------------------------------------------------------------------
// Spot-check: third and seventh are never omitted
// ---------------------------------------------------------------------------

describe('third and seventh protection', () => {
  it('the third of a chord is not omitted', () => {
    fc.assert(
      fc.property(
        // Build chords that include a clear third: root + third + fifth + octave
        fc.integer({ min: 48, max: 72 }),
        arbSpanCm,
        arbKeyboard,
        (root, span, keyboard) => {
          // minor triad + octave: root, m3, P5, root+12
          const third = root + 3;
          const fifth = root + 7;
          const high  = root + 12;
          if (high > 108) return true; // skip out-of-range
          const chord  = makeChord([root, third, fifth, high], 'right');
          const reach  = computeHandReach(span, keyboard);
          const result = rewriteChord(chord, reach, null, reach, keyboard);
          const omittedPitches = result.moves
            .filter(m => m.kind === 'omit')
            .map(m => (m as { kind: 'omit'; pitch: number }).pitch);
          // The third pitch class must not appear among omits.
          const thirdPc = ((third % 12) + 12) % 12;
          return omittedPitches.every(
            p => ((p % 12) + 12) % 12 !== thirdPc,
          );
        },
      ),
      { numRuns: runs(300) },
    );
  });
});
