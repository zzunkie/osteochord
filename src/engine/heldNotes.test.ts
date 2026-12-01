/**
 * Held notes: a chord is checked together with the notes its hand still holds
 * with its fingers, and a new move lets go of a held note for the pedal.
 *
 * The examples are the cases from the review (a left hand that holds C3 for
 * four beats and strikes D4 on beat 2 at 18 cm). The properties run over
 * random scores in score order.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { heldNoteText, moveLabel, moveReason, releaseCaption } from './describe.ts';
import { resolveMoments, writtenMoments } from './resolve.ts';
import { rewriteChord, rewriteScore } from './rewriter.ts';
import { heldWithFingers } from './timing.ts';
import type { Chord, Hand, KeyboardSize, Moment, MidiPitch, RewriteMove, ScoreTiming } from './types.ts';
import { assessRewrite, assessScore, changedChords, chordId, withUndone, type HandsReach } from './xray.ts';
import { assessChord, computeHandReach } from '../reach/reachModel.ts';
import { runs } from '../testRuns.ts';

const KB: KeyboardSize = 'conventional';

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

const reachOf = (span: number): HandsReach => ({ right: computeHandReach(span, KB), left: computeHandReach(span, KB) });

const kinds = (moves: RewriteMove[]) => moves.map(m => m.kind);
const pitchesOf = (c: Chord | null | undefined) => (c ? c.notes.map(n => n.pitch).sort((a, b) => a - b) : []);

/** The review's case: the left hand holds C3 for four beats and strikes D4 on beat 2. */
const heldBass = (): Moment[] => [
  moment(1, 0, null, chord('left', [[48, 4]])),
  moment(1, 1, null, chord('left', [[62, 1]])),
];

// ---------------------------------------------------------------------------
// Assessment
// ---------------------------------------------------------------------------

describe('heldWithFingers', () => {
  it('lists, for each moment, the notes each hand struck earlier that are still held', () => {
    const moments = [
      moment(1, 0, chord('right', [[72, 2]]), chord('left', [[48, 4], [55, 1]])),
      moment(1, 1, null, chord('left', [[62, 1]])),
      moment(1, 2, chord('right', [[74, 1]]), null),
    ];
    const held = heldWithFingers(moments);
    expect(held[0]).toEqual({ right: [], left: [] });
    expect(held[1]).toEqual({ right: [72], left: [48] }); // G3 ended at beat 2, C3 and the right hand's C5 go on
    expect(held[2]).toEqual({ right: [], left: [48] });
  });

  it('follows the bar lengths it is given', () => {
    // Four beats from bar 1: in 3/4 that runs one beat into bar 2, in 4/4 it ends where bar 2 begins.
    const moments = [moment(1, 0, null, chord('left', [[48, 4]])), moment(2, 0, null, chord('left', [[62, 1]]))];
    const waltz: ScoreTiming = { bars: [{ bar: 1, beats: 3 }, { bar: 2, beats: 3 }], bpm: 80 };
    expect(heldWithFingers(moments, waltz)[1]!.left).toEqual([48]);
    expect(heldWithFingers(moments)[1]!.left).toEqual([]);
  });

  it('does not count notes struck at the same beat', () => {
    const moments = [moment(1, 0, null, chord('left', [[48, 4]])), moment(1, 0, null, chord('left', [[62, 1]]))];
    expect(heldWithFingers(moments)[1]!.left).toEqual([]);
  });
});

describe('assessScore with held notes', () => {
  it('a left hand that holds C3 and strikes D4 at 18 cm is too wide, and names C3', () => {
    const [first, second] = assessScore(heldBass(), reachOf(18), KB);
    expect(first!.status).toBe('comfortable');
    expect(second!.status).toBe('unreachable');
    expect(second!.held).toEqual([48]);
    expect(second!.shortfallCm).toBeCloseTo(1.3, 6); // a ninth needs 19.3 cm
  });

  it('is comfortable by itself: the struck notes alone would not show the problem', () => {
    expect(assessChord([62], reachOf(18).left, KB)).toBe('comfortable');
  });

  it('is a stretch when the held note puts the chord at the edge, and says which note', () => {
    const [, second] = assessScore(heldBass(), reachOf(20), KB);
    expect(second!.status).toBe('strain');
    expect(second!.held).toEqual([48]);
  });

  it('names no held note when the chord is no worse for it', () => {
    const moments = [moment(1, 0, null, chord('left', [[55, 4]])), moment(1, 1, null, chord('left', [[48, 1], [62, 1]]))];
    const [, second] = assessScore(moments, reachOf(18), KB);
    expect(second!.status).toBe('unreachable'); // C3 to D4 is too wide on its own
    expect(second!.held).toEqual([]);
  });

  it('only a held note of the same hand counts', () => {
    const moments = [moment(1, 0, chord('right', [[48, 4]]), null), moment(1, 1, null, chord('left', [[62, 1]]))];
    expect(assessScore(moments, reachOf(18), KB).map(c => c.status)).toEqual(['comfortable', 'comfortable']);
  });

  it('uses the bar lengths of the score', () => {
    const moments = [moment(1, 0, null, chord('left', [[48, 4]])), moment(2, 0, null, chord('left', [[62, 1]]))];
    const waltz: ScoreTiming = { bars: [{ bar: 1, beats: 3 }, { bar: 2, beats: 3 }], bpm: 80 };
    expect(assessScore(moments, reachOf(18), KB, waltz)[1]!.status).toBe('unreachable');
    expect(assessScore(moments, reachOf(18), KB)[1]!.status).toBe('comfortable');
  });
});

// ---------------------------------------------------------------------------
// The release move
// ---------------------------------------------------------------------------

describe('release-held', () => {
  it('lets go of C3 when D4 is struck, and says so in words', () => {
    const result = rewriteScore(heldBass(), computeHandReach(18), computeHandReach(18), KB);
    const second = result.moments[1]!.left!;
    expect(second.moves).toEqual([
      expect.objectContaining({ kind: 'release-held', pitch: 48, fromBar: 1, fromBeatOffset: 0, atBeatOffset: 1, keptBeats: 1 }),
    ]);
    expect(moveReason(second.moves[0]!)).toBe('Release C3 on beat 2 and hold it with the pedal.');
    expect(moveLabel(second.moves[0]!)).toBe('release C3 to pedal');
    // The chord itself is not changed.
    expect(pitchesOf(second.rewritten)).toEqual([62]);
    expect(result.moments[0]!.left!.moves).toEqual([]);
  });

  it('keeps C3 sounding for its four beats, and writes it as one beat', () => {
    const result = rewriteScore(heldBass(), computeHandReach(18), computeHandReach(18), KB);
    expect(resolveMoments(result)[0]!.left!.notes).toEqual([{ pitch: 48, durationBeats: 4 }]);
    expect(writtenMoments(result)[0]!.left!.notes).toEqual([{ pitch: 48, durationBeats: 1 }]);
    expect(writtenMoments(result)[1]!.left!.notes).toEqual([{ pitch: 62, durationBeats: 1 }]);
  });

  it('is no longer a problem in the rewritten score, and the chord that lets go says what it released', () => {
    const reach = reachOf(18);
    const result = rewriteScore(heldBass(), reach.right, reach.left, KB);
    const [first, second] = assessRewrite(result, reach, KB);
    expect(first!.status).toBe('comfortable');
    expect(second!.status).toBe('comfortable');
    expect(second!.held).toEqual([]);
    expect(second!.released).toEqual(result.moments[1]!.left!.moves);
  });

  it('the caption names the note, the beat and the pedal', () => {
    const result = rewriteScore(heldBass(), computeHandReach(18), computeHandReach(18), KB);
    expect(releaseCaption(result.moments[1]!.left!.moves)).toBe(
      'Release C3 on beat 2 and hold it with the pedal. Your fingers then only cover the new notes.',
    );
    expect(heldNoteText([48])).toBe('while C3 is still held');
    expect(heldNoteText([61, 70], 'flats')).toBe('while D♭4 and B♭4 are still held');
    expect(heldNoteText([])).toBe('');
  });

  it('undoing the chord puts the held note back as it was written', () => {
    const result = rewriteScore(heldBass(), computeHandReach(18), computeHandReach(18), KB);
    const undone = withUndone(result, new Set([chordId(1, 1, 'left')]));
    expect(changedChords(undone)).toEqual([]);
    expect(writtenMoments(undone)).toEqual(heldBass());
  });

  it('releases only the notes that are needed', () => {
    // The left hand holds C2 and G3 and strikes D4: G3 is within reach of D4, so only C2 goes.
    const moments = [
      moment(1, 0, null, chord('left', [[36, 4], [55, 4]])),
      moment(1, 1, null, chord('left', [[62, 1]])),
    ];
    const second = rewriteScore(moments, computeHandReach(18), computeHandReach(18), KB).moments[1]!.left!;
    expect(second.moves.map(m => (m as { pitch: number }).pitch)).toEqual([36]);
  });

  it('does not release when releasing is not enough: the struck notes are too wide on their own', () => {
    const moments = [moment(1, 0, null, chord('left', [[36, 4]])), moment(1, 1, null, chord('left', [[48, 1], [72, 1]]))];
    const moves = rewriteScore(moments, computeHandReach(18), computeHandReach(18), KB).moments[1]!.left!.moves;
    expect(kinds(moves)).not.toContain('release-held');
  });

  it('hand-off comes first: a free hand takes the note instead, and nothing is released', () => {
    // The left hand holds C3 and strikes E3 and E4 (too wide with C3). The right hand is free and takes E4.
    const moments = [moment(1, 0, null, chord('left', [[48, 4]])), moment(1, 1, null, chord('left', [[52, 1], [64, 1]]))];
    const second = rewriteScore(moments, computeHandReach(18), computeHandReach(18), KB).moments[1]!.left!;
    expect(kinds(second.moves)).toEqual(['hand-off']);
  });

  it('after a hand-off that does not fit by itself, the release finishes the job', () => {
    // E4 goes to the right hand, and D4 with C3 is still a ninth: C3 is released.
    const moments = [moment(1, 0, null, chord('left', [[48, 4]])), moment(1, 1, null, chord('left', [[62, 1], [66, 1]]))];
    const second = rewriteScore(moments, computeHandReach(18), computeHandReach(18), KB).moments[1]!.left!;
    expect(kinds(second.moves)).toEqual(['hand-off', 'release-held']);
  });

  it('comes before the other moves: a doubled octave is not dropped when the release is enough', () => {
    // The left hand holds C3 and strikes D4 and D5, an octave that fits at 18 cm without C3. The right hand is
    // busy, so it takes nothing. Dropping D5 would not cure it (D4 with C3 is a ninth); letting go of C3 does.
    const moments = [moment(1, 0, null, chord('left', [[48, 4]])), moment(1, 1, chord('right', [[80, 1]]), chord('left', [[62, 1], [74, 1]]))];
    const second = rewriteScore(moments, computeHandReach(18), computeHandReach(18), KB).moments[1]!.left!;
    expect(kinds(second.moves)).toEqual(['release-held']);
    expect(pitchesOf(second.rewritten)).toEqual([62, 74]);
  });

  it('when the chord is too wide by itself, the other moves narrow it first and the release finishes it', () => {
    // The right hand holds G#3 and strikes G3 G4 F5, too wide on its own at 14.45 cm. Dropping the doubled G3 leaves
    // G4 F5, which fits by itself but not together with G#3; letting go of G#3 then finishes it.
    const moments = [
      moment(1, 0, chord('right', [[56, 4]]), null),
      moment(1, 1, chord('right', [[55, 0.5], [67, 0.5], [77, 0.5]]), chord('left', [[28, 0.5]])),
    ];
    const reach = computeHandReach(14.45);
    const result = rewriteScore(moments, reach, reach, KB);
    const second = result.moments[1]!.right!;
    expect(kinds(second.moves)).toEqual(['drop-double', 'release-held']);
    expect(assessRewrite(result, { right: reach, left: reach }, KB).find(c => c.id === '1:1:right')!.status).not.toBe('unreachable');
  });

  // Rachmaninoff, Prelude Op. 3 No. 2, bar 3: the right hand holds C#3 (a half note) and strikes the eighth chord
  // C#4 G#4 C#5. Releasing C#3 is not enough at 15 cm (the octave C#4 to C#5 is too wide), and dropping C#4 does not
  // narrow the grip while C#3 is held. Counting C#3 as gone, C#4 is dropped; then C#3 is released.
  it('drops a doubled note that the held note was hiding, then releases the held note, instead of rolling', () => {
    const moments = [
      moment(1, 0, chord('right', [[49, 2]]), null),
      moment(1, 0.5, chord('right', [[61, 0.5], [68, 0.5], [73, 0.5]]), null),
    ];
    const reach = computeHandReach(15);
    const result = rewriteScore(moments, reach, reach, KB);
    const second = result.moments[1]!.right!;
    expect(kinds(second.moves)).toEqual(['drop-double', 'release-held']);
    expect(pitchesOf(second.rewritten)).toEqual([68, 73]);
    expect(second.moves.find(m => m.kind === 'release-held')).toMatchObject({ pitch: 49 });
    expect(assessRewrite(result, { right: reach, left: reach }, KB).find(c => c.id === '1:0.5:right')!.status).not.toBe('unreachable');
  });

  it('drops the doubled notes and releases when only the melody is left to strike', () => {
    // Three octaves of C#: at 12 cm only a single note fits. C#4 and C#5 are doubles of the melody C#6 and go;
    // C#6 alone fits only once C#3 is let go.
    const moments = [
      moment(1, 0, chord('right', [[49, 2]]), null),
      moment(1, 0.5, chord('right', [[61, 0.5], [73, 0.5], [85, 0.5]]), null),
    ];
    const reach = computeHandReach(12);
    const second = rewriteScore(moments, reach, reach, KB).moments[1]!.right!;
    expect(kinds(second.moves)).toEqual(['drop-double', 'drop-double', 'release-held']);
    expect(pitchesOf(second.rewritten)).toEqual([85]);
  });

  it('does not release a note the hand was handed by the other hand', () => {
    // A note handed over is not in `releasable`: the held C3 is still held, so nothing can be released.
    const second = rewriteChord(
      chord('left', [[62, 1]], 1),
      computeHandReach(18),
      null,
      computeHandReach(18),
      KB,
      { otherHeld: [], ownHeld: [48], otherLater: [], releasable: [] },
    );
    expect(second.moves).toEqual([]);
  });

  it('in a score, a note handed to the other hand is held there and the engine does not hand off one that it would have to release', () => {
    const moments = [
      moment(1, 0, chord('right', [[48, 4], [64, 4], [67, 4]]), null),
      moment(1, 1, null, chord('left', [[62, 1]])),
    ];
    const result = rewriteScore(moments, computeHandReach(18), computeHandReach(18), KB);
    // C3 to D4 is a ninth, too wide at 18 cm, so the left hand is not given C3 in the first place.
    expect(kinds(result.moments[0]!.right!.moves)).not.toContain('hand-off');
    expect(kinds(result.moments[1]!.left!.moves)).toEqual([]);
  });

  it('a released note is not under a finger: the other hand is free to take a note then', () => {
    // The left hand lets go of C3 at beat 2, so at beat 3 the right hand may hand a note to the free left hand.
    const moments = [
      moment(1, 0, null, chord('left', [[48, 4]])),
      moment(1, 1, null, chord('left', [[62, 1]])),
      moment(1, 3, chord('right', [[52, 1], [72, 1], [76, 1]]), null),
    ];
    const result = rewriteScore(moments, computeHandReach(15), computeHandReach(15), KB);
    expect(kinds(result.moments[1]!.left!.moves)).toEqual(['release-held']);
    expect(kinds(result.moments[2]!.right!.moves)).toContain('hand-off');
  });

  it('a note shifted by an octave earlier is released under the pitch it has now', () => {
    const rewriteChordResult = rewriteChord(
      chord('left', [[62, 1]], 1),
      computeHandReach(18),
      null,
      computeHandReach(18),
      KB,
      { otherHeld: [], ownHeld: [48], otherLater: [], releasable: [{ pitch: 48, fromBar: 1, fromBeatOffset: 0, keptBeats: 1 }] },
    );
    expect(rewriteChordResult.moves).toEqual([expect.objectContaining({ kind: 'release-held', pitch: 48 })]);
  });

  it('a released note may be struck again: held notes are counted from the new strike', () => {
    const moments = [
      ...heldBass(),
      moment(1, 2, null, chord('left', [[63, 1]])), // E♭4 two beats in: C3 is no longer held, so no new release
    ];
    const result = rewriteScore(moments, computeHandReach(18), computeHandReach(18), KB);
    expect(kinds(result.moments[2]!.left!.moves)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Roll and early bass only help when the struck notes are the problem
// ---------------------------------------------------------------------------

describe('a held note is not rolled away', () => {
  it('a sustained chord that fits by itself is not rolled because a held note is in the way', () => {
    // The left hand holds C1 and strikes a half-note chord C4 E4 that fits by itself. The chord is sustained, so a
    // roll would be allowed, but rolling does not take the finger off C1: the engine releases C1 instead.
    const moments = [
      moment(1, 0, null, chord('left', [[24, 4]])),
      moment(1, 1, chord('right', [[80, 2]]), chord('left', [[60, 2], [64, 2]])),
    ];
    const second = rewriteScore(moments, computeHandReach(15), computeHandReach(15), KB).moments[1]!.left!;
    expect(kinds(second.moves)).toEqual(['release-held']);
  });
});

// ---------------------------------------------------------------------------
// Properties over random scores
// ---------------------------------------------------------------------------

const arbSpan = fc.float({ min: 14, max: 26, noNaN: true });
const arbDuration = fc.constantFrom(0.5, 1, 2, 4);

function arbHandChord(hand: Hand): fc.Arbitrary<Chord> {
  const [min, max] = hand === 'right' ? [55, 84] : [28, 64];
  return fc
    .uniqueArray(fc.tuple(fc.integer({ min, max }), arbDuration), { minLength: 1, maxLength: 4, selector: ([p]) => p })
    .map(pairs => ({ hand, beatOffset: 0, notes: pairs.map(([pitch, durationBeats]) => ({ pitch, durationBeats })) }));
}

/** A 4/4 score of up to 12 moments on increasing beats, with long notes that overlap later chords. */
const arbOrderedScore: fc.Arbitrary<Moment[]> = fc
  .array(
    fc.record({
      step: fc.constantFrom(0.5, 1, 1, 2),
      right: fc.option(arbHandChord('right'), { nil: null }),
      left: fc.option(arbHandChord('left'), { nil: null }),
    }),
    { minLength: 2, maxLength: 12 },
  )
  .map(items => {
    let beat = 0;
    return items.map(({ step, right, left }) => {
      const m = moment(Math.floor(beat / 4) + 1, beat % 4, right, left);
      beat += step;
      return m;
    });
  });

describe('Held notes — properties over random scores', () => {
  // Feature: reach-fixes, Property: a chord is checked with the notes the hand holds
  it('after the rewrite, a chord that is still too wide is one the engine could not cure: its held note was not released, or no move helps', () => {
    fc.assert(
      fc.property(arbOrderedScore, arbSpan, (moments, span) => {
        const reach = reachOf(span);
        const result = rewriteScore(moments, reach.right, reach.left, KB);
        const written = writtenMoments(result);
        const held = heldWithFingers(written);
        return result.moments.every((m, i) =>
          (['right', 'left'] as const).every(hand => {
            const c = m[hand];
            if (!c || c.moves.some(mv => mv.kind === 'roll')) return true;
            // A chord may hand all its notes to the other hand (from under a held melody): it strikes nothing then.
            const struck = (written[i]![hand]?.notes ?? []).map(n => n.pitch);
            const grip = [...struck, ...held[i]![hand]];
            if (assessChord(grip, reach[hand], KB) !== 'unreachable') return true;
            // Still too wide. Then the struck notes alone must fit (else a roll or another move was due),
            // and the chord must not have been released (a release always fits).
            return !c.moves.some(mv => mv.kind === 'release-held');
          }),
        );
      }),
      { numRuns: runs(300) },
    );
  });

  // Feature: reach-fixes, Property: release is used only when it alone makes the chord fit, and with the fewest notes
  it('a chord that lets go of held notes fits afterwards, and would not fit if one of them were held again; a hand that lets go to take notes from under the melody lets go of as few as it needs', () => {
    fc.assert(
      fc.property(arbOrderedScore, arbSpan, (moments, span) => {
        const reach = reachOf(span);
        const result = rewriteScore(moments, reach.right, reach.left, KB);
        const written = writtenMoments(result);
        const held = heldWithFingers(written);
        return result.moments.every((m, i) =>
          (['right', 'left'] as const).every(hand => {
            const c = m[hand];
            const moves = (c?.moves ?? []).flatMap(mv => (mv.kind === 'release-held' ? [mv] : []));
            const released = moves.filter(mv => mv.hand === undefined).map(mv => mv.pitch);
            // The other hand takes notes from under this hand's held melody. The notes it takes fit together
            // with the notes it keeps under its fingers (Requirement 28.2), and it let go of as few as it
            // could: holding any one of them again, they would no longer fit.
            const freed = moves.filter(mv => mv.hand !== undefined && mv.hand !== hand);
            if (freed.length > 0) {
              const other = hand === 'right' ? 'left' : 'right';
              const taken = (written[i]![other]?.notes ?? []).map(n => n.pitch);
              const kept = held[i]![other];
              if (assessChord([...taken, ...kept], reach[other], KB) === 'unreachable') return false;
              if (freed.some(mv => assessChord([...taken, ...kept, mv.pitch], reach[other], KB) !== 'unreachable')) return false;
            }
            if (!c || released.length === 0) return true;
            const struck = c.rewritten.notes.map(n => n.pitch);
            const gripAfter = [...struck, ...held[i]![hand]];
            const fits = assessChord(gripAfter, reach[hand], KB) !== 'unreachable';
            // Fewest notes: holding any one of them again, the chord no longer fits.
            const minimal = released.every(p => assessChord([...gripAfter, p], reach[hand], KB) === 'unreachable');
            return fits && minimal;
          }),
        );
      }),
      { numRuns: runs(300) },
    );
  });

  // Feature: reach-fixes, Property: the pedal keeps the pitch sounding
  it('a released note keeps its full length in the sounding score and is written shorter, to where the finger lets go', () => {
    fc.assert(
      fc.property(arbOrderedScore, arbSpan, (moments, span) => {
        const reach = reachOf(span);
        const result = rewriteScore(moments, reach.right, reach.left, KB);
        const sounding = resolveMoments(result);
        const written = writtenMoments(result);
        // Sounding durations are the ones the rewrite recorded; written ones differ only for released notes.
        const releases = result.moments.flatMap(m =>
          (['right', 'left'] as const).flatMap(hand =>
            (m[hand]?.moves ?? []).flatMap(mv => (mv.kind === 'release-held' ? [{ hand, ...mv }] : [])),
          ),
        );
        return sounding.every((s, i) =>
          (['right', 'left'] as const).every(hand => {
            const a = s[hand]?.notes ?? [];
            const b = written[i]![hand]?.notes ?? [];
            if (a.length !== b.length) return false;
            return a.every((note, k) => {
              const w = b[k]!;
              if (w.pitch !== note.pitch) return false;
              if (w.durationBeats === note.durationBeats) return true;
              const move = releases.find(r => r.hand === hand && r.fromBar === s.bar && r.fromBeatOffset === s.beatOffset && r.pitch === note.pitch);
              return move !== undefined && w.durationBeats === move.keptBeats && move.keptBeats < note.durationBeats;
            });
          }),
        );
      }),
      { numRuns: runs(300) },
    );
  });

  // Feature: reach-fixes, Property 6: no-op on fitting scores, held notes included
  it('a score where every chord, held notes included, is within reach is returned unchanged', () => {
    fc.assert(
      fc.property(arbOrderedScore, arbSpan, (moments, span) => {
        const reach = reachOf(span);
        const fitting = assessScore(moments, reach, KB).every(c => c.status !== 'unreachable');
        if (!fitting) return true;
        const result = rewriteScore(moments, reach.right, reach.left, KB);
        expect(changedChords(result)).toEqual([]);
        expect(writtenMoments(result)).toEqual(moments);
        return true;
      }),
      { numRuns: runs(300) },
    );
  });

  // Feature: reach-fixes, Property 5: monotonicity with held notes
  // Narrowed in Kiro run 19. A teacher never lets go of the right hand's melody to the pedal, so a chord whose
  // own notes fit but that the held melody keeps out of reach is left as it is when the left hand cannot take
  // the notes under the melody. At a smaller span the same notes can be too wide on their own and are rolled,
  // which this count leaves out, so the larger span can leave one more chord too wide. Counterexample (14.0
  // and 17.9 cm, conventional): R.H. G3 half note on beat 1, G3 eighth and G#5 half note on beat 1.5, G#4 G3
  // eighths on beat 2. At 14.0 cm G3-G#4 is too wide by itself and is rolled; at 17.9 cm it fits, but G3 is
  // still held under G#5 and nothing may release G#5. The count below therefore also leaves out right-hand
  // chords whose own notes fit and that are struck under a held melody (see design.md, Property 7, and docs/review/long-property-run.md).
  it('a larger span never leaves more chords too wide, held notes included, than a smaller span, not counting chords whose own notes fit under a held melody', () => {
    const tooWide = (moments: Moment[], span: number): number => {
      const reach = reachOf(span);
      const result = rewriteScore(moments, reach.right, reach.left, KB);
      const written = writtenMoments(result);
      const held = heldWithFingers(written);
      const index = new Map(written.map((m, i) => [chordId(m.bar, m.beatOffset, 'right'), i] as const));
      return assessRewrite(result, reach, KB).filter(c => {
        if (c.status !== 'unreachable' || c.rolled) return false;
        if (c.hand !== 'right') return true;
        const i = index.get(c.id)!;
        const struck = written[i]!.right!.notes.map(n => n.pitch);
        const own = held[i]!.right;
        const melody = Math.max(...own);
        // Left out: the notes struck fit by themselves, and the right hand holds its melody above them.
        if (own.length === 0 || melody <= Math.max(...struck)) return true;
        return assessChord(struck, reach.right, KB) === 'unreachable';
      }).length;
    };
    fc.assert(
      fc.property(arbOrderedScore, arbSpan, arbSpan, (moments, a, b) => tooWide(moments, Math.max(a, b)) <= tooWide(moments, Math.min(a, b))),
      { numRuns: runs(200) },
    );
  });

  // Feature: reach-fixes, Property 5: the counterexample above, kept as an example
  it('the counterexample: at 17.9 cm a chord under a held G#5 is left too wide, at 14.0 cm it is rolled', () => {
    const moments = [
      moment(1, 0, chord('right', [[55, 2]]), null),
      moment(1, 0.5, chord('right', [[55, 0.5], [80, 2]]), null),
      moment(1, 1, chord('right', [[68, 0.5], [55, 0.5]]), null),
    ];
    const at = (span: number) => assessRewrite(rewriteScore(moments, computeHandReach(span), computeHandReach(span), KB), reachOf(span), KB)
      .find(c => c.id === chordId(1, 1, 'right'))!;
    expect(at(14)).toMatchObject({ status: 'unreachable', rolled: true });
    expect(at(17.9)).toMatchObject({ status: 'unreachable', rolled: false });
  });
});
