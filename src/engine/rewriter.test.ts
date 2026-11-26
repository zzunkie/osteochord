/**
 * Property-based and example tests for the rewrite engine.
 * Covers all seven correctness properties from music-engine.md.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { rewriteChord, rewriteScore, samePitchClasses } from './rewriter.ts';
import { computeHandReach, chordFits } from '../reach/reachModel.ts';
import type { Chord, KeyboardSize, Moment, MidiPitch, Note } from './types.ts';

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/** A valid MIDI pitch within the piano range. */
const _arbPitch = fc.integer({ min: 21, max: 108 });
void _arbPitch; // available for future tests

/** A set of 1–6 distinct pitches within one hand's plausible range. */
function arbPitches(min: number, max: number): fc.Arbitrary<MidiPitch[]> {
  return fc
    .uniqueArray(fc.integer({ min, max }), { minLength: 1, maxLength: 6 })
    .map(ps => ps.sort((a, b) => a - b));
}

function makeNote(pitch: MidiPitch): Note {
  return { pitch, durationBeats: 1 };
}

function makeChord(pitches: MidiPitch[], hand: 'right' | 'left' = 'right'): Chord {
  return { hand, notes: pitches.map(makeNote), beatOffset: 0 };
}

/** A hand span between 14 and 28 cm (covers the full research range). */
const arbSpanCm = fc.float({ min: 14.0, max: 28.0, noNaN: true });

const arbKeyboard = fc.constantFrom<KeyboardSize>('conventional', 'DS6.0', 'DS5.5');

/** A moment with a right-hand chord only (simpler for most properties). */
function makeMoment(rhPitches: MidiPitch[], lhPitches: MidiPitch[] = []): Moment {
  return {
    bar: 1,
    beatOffset: 0,
    right: rhPitches.length > 0 ? makeChord(rhPitches, 'right') : null,
    left:  lhPitches.length > 0 ? makeChord(lhPitches, 'left')  : null,
  };
}

// ---------------------------------------------------------------------------
// 1. Reach: after rewriting, no chord exceeds just-reachable
//    (when a fit is achievable — if even a 2-note chord exceeds reach, we can't)
// ---------------------------------------------------------------------------

describe('Property 1 — reach after rewriting', () => {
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

          // If even the widest 2-note subset exceeds reach, the engine cannot help —
          // skip this case (the product brief has no requirement for it).
          const sorted = [...pitches].sort((a, b) => a - b);
          const widestTwo = makeChord([sorted[0]!, sorted[sorted.length - 1]!], 'right');
          if (!chordFits(widestTwo, reach, keyboard)) return true;

          return chordFits(result.rewritten, reach, keyboard);
        },
      ),
      { numRuns: 500 },
    );
  });
});

// ---------------------------------------------------------------------------
// 2. Melody and bass preservation
// ---------------------------------------------------------------------------

describe('Property 2 — melody and bass preservation', () => {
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

          // The melody note must still be present (a single note always fits,
          // so the engine has no reason to remove it).
          return rewrittenPitches.includes(melody);
        },
      ),
      { numRuns: 500 },
    );
  });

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
      { numRuns: 500 },
    );
  });
});

// ---------------------------------------------------------------------------
// 3. Pitch-class conservation
// ---------------------------------------------------------------------------

describe('Property 3 — pitch-class conservation', () => {
  it('the combined pitch classes across both hands are unchanged when no omit occurs', () => {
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

          // Collect all pitches that exist after the rewrite, including any that
          // were handed off (they remain sounding in the other hand).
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
      { numRuns: 500 },
    );
  });
});

// ---------------------------------------------------------------------------
// 4. No-op on fitting scores
// ---------------------------------------------------------------------------

describe('Property 4 — no-op on fitting scores', () => {
  it('a chord that already fits is returned with no moves', () => {
    fc.assert(
      fc.property(
        // Use a large span so nearly any chord fits
        arbPitches(60, 72),
        arbKeyboard,
        (pitches, keyboard) => {
          const span   = 28.0; // very large
          const chord  = makeChord(pitches, 'right');
          const reach  = computeHandReach(span, keyboard);
          const result = rewriteChord(chord, reach, null, reach, keyboard);
          if (!chordFits(chord, reach, keyboard)) return true; // precondition
          return result.moves.length === 0;
        },
      ),
      { numRuns: 300 },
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
// 5. Monotonicity
// ---------------------------------------------------------------------------

describe('Property 5 — monotonicity (larger span → chord that fit before still fits)', () => {
  it('if a chord fits at span X, it fits at any span Y > X', () => {
    fc.assert(
      fc.property(
        arbPitches(48, 84),
        fc.tuple(arbSpanCm, arbSpanCm).map(([a, b]) =>
          a <= b ? [a, b] as [number, number] : [b, a] as [number, number],
        ),
        arbKeyboard,
        (pitches, [smallSpan, largeSpan], keyboard) => {
          const chord      = makeChord(pitches, 'right');
          const smallReach = computeHandReach(smallSpan, keyboard);
          const largeReach = computeHandReach(largeSpan, keyboard);

          const fitsSmall = chordFits(chord, smallReach, keyboard);
          const fitsLarge = chordFits(chord, largeReach, keyboard);

          // If it fits with the small span it must fit with the large span.
          if (fitsSmall) return fitsLarge;
          return true; // didn't fit at small span — no claim about large
        },
      ),
      { numRuns: 500 },
    );
  });

  it('a larger span produces no more omit moves than a smaller span', () => {
    fc.assert(
      fc.property(
        // 3-note chords with clear pitch separation to keep engine behaviour deterministic.
        fc.tuple(
          fc.integer({ min: 48, max: 60 }),
          fc.integer({ min: 61, max: 72 }),
          fc.integer({ min: 73, max: 84 }),
        ),
        fc.tuple(arbSpanCm, arbSpanCm).map(([a, b]) =>
          a <= b ? [a, b] as [number, number] : [b, a] as [number, number],
        ),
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
      { numRuns: 300 },
    );
  });
});

// ---------------------------------------------------------------------------
// 6. Idempotence
// ---------------------------------------------------------------------------

describe('Property 6 — idempotence', () => {
  it('when the first rewrite achieves a fit, rewriting twice gives the same result', () => {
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
          return JSON.stringify(pOnce) === JSON.stringify(pTwice);
        },
      ),
      { numRuns: 500 },
    );
  });
});

// ---------------------------------------------------------------------------
// 7. Duration invariance
// ---------------------------------------------------------------------------

describe('Property 7 — duration invariance', () => {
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

          // Collect pitches that were explicitly omitted.
          const omittedPitches = new Set(
            result.moves
              .filter(m => m.kind === 'omit')
              .map(m => (m as { kind: 'omit'; pitch: number }).pitch),
          );

          // Build a map from original pitch → original duration.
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

            // Find the original pitch this note came from.
            const origPitch = shiftedFrom.get(rNote.pitch) ?? rNote.pitch;
            const expectedDuration = origDuration.get(origPitch);

            // Handed-off notes are not in the rewritten chord (they moved to the
            // other hand) so we only check notes that remain.
            if (expectedDuration === undefined) continue;

            expect(rNote.durationBeats).toBe(expectedDuration);
          }
          return true;
        },
      ),
      { numRuns: 500 },
    );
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
      { numRuns: 300 },
    );
  });
});
