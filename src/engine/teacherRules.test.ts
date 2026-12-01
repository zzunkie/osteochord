/**
 * What a piano teacher checks in a rewrite, from the voicing review
 * (docs/review/voicing-review-round-1.md, made by the voicing-reviewer agent; the current review is docs/review/voicing-review.md).
 *
 * Each `regression` block is one kind of change the reviewer rejected, with
 * the chord from the sample where it was found. The property blocks check
 * the same rules for random scores.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { ROLL_MIN_BEATS, chordTones, rewriteChord, rewriteScore } from './rewriter.ts';
import { resolveMoments, writtenMoments } from './resolve.ts';
import { absoluteBeats, EARLY_BASS_BEATS, heldWithFingers } from './timing.ts';
import { chordFits, computeHandReach } from '../reach/reachModel.ts';
import type { Chord, Hand, KeyboardSize, Moment, MidiPitch, RewriteMove, ScoreTiming } from './types.ts';
import { runs } from '../testRuns.ts';

const CONVENTIONAL: KeyboardSize = 'conventional';
const pcOf = (p: MidiPitch) => ((p % 12) + 12) % 12;

function chord(hand: Hand, pitches: MidiPitch[], durationBeats = 1, beatOffset = 0): Chord {
  return { hand, beatOffset, notes: pitches.map(pitch => ({ pitch, durationBeats })) };
}

function moment(bar: number, beatOffset: number, right: Chord | null, left: Chord | null): Moment {
  return {
    bar,
    beatOffset,
    right: right && { ...right, beatOffset },
    left: left && { ...left, beatOffset },
  };
}

const kinds = (moves: RewriteMove[]) => moves.map(m => m.kind);
const pitchesOf = (c: Chord | null | undefined) => (c ? c.notes.map(n => n.pitch) : []);

// ---------------------------------------------------------------------------
// Regressions from the round-1 review
// ---------------------------------------------------------------------------

describe('regression — a roll is only used on a sustained chord, and is never followed by more moves', () => {
  // Chopin Op. 28 No. 20, bar 1 beat 1, 15 cm: quarter-note march chord G3 C4 Eb4 G4 over C2 C3.
  // Round 1 rolled it and then omitted G3 anyway. A teacher drops the doubled G3 and does not roll.
  it('C minor prelude, bar 1 beat 1, 15 cm: drops the doubled G3, no roll', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteChord(chord('right', [55, 60, 63, 67], 1), reach, chord('left', [36, 48], 1), reach, CONVENTIONAL);
    expect(kinds(r.moves)).toEqual(['drop-double']);
    expect(pitchesOf(r.rewritten)).toEqual([60, 63, 67]);
  });

  // Brahms Op. 118 No. 2, bar 2 beat 1: <fis a'>2\arpeggio, a half-note tenth F#4 A5.
  // Round 1 rolled it and then left out F#4, the third of D major. The source asks for a roll only.
  it('Brahms bar 2 beat 1 (half-note tenth F#4 A5), 15, 18 and 20.0 cm: roll only, both notes kept', () => {
    for (const span of [15, 18, 20.0]) {
      const reach = computeHandReach(span, CONVENTIONAL);
      const r = rewriteChord(chord('right', [66, 81], 2), reach, chord('left', [33], 2), reach, CONVENTIONAL);
      expect(kinds(r.moves)).toEqual(['roll']);
      expect(pitchesOf(r.rewritten)).toEqual([66, 81]);
    }
  });

  // F#4 A5 needs a 20.45 cm span. At 20.3 cm it is 0.15 cm short, inside the 0.25 cm the study
  // measures to (0.1 inch), so it is at the edge of reach and is left as written.
  it('Brahms bar 2 beat 1 at 20.3 cm: 0.15 cm short is the edge of reach, so no move', () => {
    const reach = computeHandReach(20.3, CONVENTIONAL);
    const r = rewriteChord(chord('right', [66, 81], 2), reach, chord('left', [33], 2), reach, CONVENTIONAL);
    expect(r.moves).toEqual([]);
  });

  it('a quarter-note chord is not rolled when another move can fit it', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteChord(chord('right', [57, 62, 69], 1), reach, null, reach, CONVENTIONAL);
    expect(kinds(r.moves)).not.toContain('roll');
  });
});

describe('regression — no hand-off to a hand that is playing or holding a note', () => {
  // Brahms bar 8 beat 2, 15 cm: R.H. G#3 E4 G#4 while the L.H. holds E2 and B2 from beat 1.
  // Round 1 handed G#3 to the left hand. A teacher drops the doubled G#3.
  it('Brahms bar 8 beat 2: the left hand holds E2 B2, so G#3 is dropped, not handed off', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const timing: ScoreTiming = { bars: [{ bar: 8, beats: 3 }], bpm: 60 };
    const moments: Moment[] = [
      moment(8, 0, chord('right', [57, 63, 69], 1), { hand: 'left', beatOffset: 0, notes: [{ pitch: 40, durationBeats: 2 }, { pitch: 47, durationBeats: 1.5 }] }),
      moment(8, 1, chord('right', [56, 64, 68], 1), null),
    ];
    const result = rewriteScore(moments, reach, reach, CONVENTIONAL, timing);
    const beat2 = result.moments[1]!.right!;
    expect(kinds(beat2.moves)).toEqual(['drop-double']);
    expect(resolveMoments(result)[1]!.left).toBeNull();
  });

  // Rachmaninoff bar 12 beat 3.5, 15 cm: R.H. A3 E4 A4 while the L.H. starts E3 C#4.
  it('Rachmaninoff bar 12 beat 3.5: the left hand starts E3 C#4, so A3 is dropped, not handed off', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteChord(chord('right', [57, 64, 69], 0.5), reach, chord('left', [52, 61], 0.5), reach, CONVENTIONAL);
    expect(kinds(r.moves)).toEqual(['drop-double']);
  });

  // Raindrop bar 3 beat 1, 15 cm: C4 (a dotted half) Gb4 Eb5 on the upper staff; the left hand
  // starts nothing here and plays Ab3 eighths while C4 sounds. Taking C4 is what the source does
  // (it is the left-hand voice, \csrh c2.), and Ab3 with C4 is a third.
  it('Raindrop bar 3 beat 1: the left hand takes C4 because it can play its Ab3 eighths while holding it', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const moments: Moment[] = [
      moment(3, 0, { hand: 'right', beatOffset: 0, notes: [{ pitch: 60, durationBeats: 3 }, { pitch: 66, durationBeats: 0.5 }, { pitch: 75, durationBeats: 0.75 }] }, null),
      moment(3, 0.5, null, chord('left', [56], 0.25)),
      moment(3, 1, null, chord('left', [56], 0.5)),
    ];
    const result = rewriteScore(moments, reach, reach, CONVENTIONAL);
    expect(result.moments[0]!.right!.moves).toEqual([expect.objectContaining({ kind: 'hand-off', pitch: 60 })]);
  });

  it('does not hand off a long note to a hand that then has to play too far from it', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const moments: Moment[] = [
      moment(1, 0, chord('right', [60, 66, 75], 4), null),
      moment(1, 1, null, chord('left', [36], 1)),
    ];
    const result = rewriteScore(moments, reach, reach, CONVENTIONAL);
    expect(kinds(result.moments[0]!.right!.moves)).not.toContain('hand-off');
  });

  it('a hand that is free (starts and holds nothing) still takes a note', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const result = rewriteScore([moment(1, 0, chord('right', [48, 64, 67], 4), null)], reach, reach, CONVENTIONAL);
    expect(kinds(result.moments[0]!.right!.moves)).toEqual(['hand-off']);
  });
});

describe('regression — leaving out a doubled note is recorded as drop-double', () => {
  // Rachmaninoff bar 1 beat 1, 15 cm: L.H. octave A1 A2 under R.H. A3. Round 1 said "roll, omit A2".
  it('Rachmaninoff bar 1 beat 1: the octave A1 A2 loses A2 as a drop-double', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteChord(chord('left', [33, 45], 1), reach, chord('right', [57], 1), reach, CONVENTIONAL);
    expect(r.moves).toEqual([expect.objectContaining({ kind: 'drop-double', pitch: 45 })]);
  });
});

describe('regression — the third is the third of the harmony, not of one hand', () => {
  // Chopin Op. 28 No. 20, bar 3 beat 3, 15 cm: R.H. Ab3 C4 G4 over L.H. F1 F2 (F minor).
  // Round 1 omitted Ab3, the minor third, because it read the right hand alone (root Ab).
  it('C minor prelude bar 3 beat 3: Ab3, the third of F minor, is kept', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteChord(chord('right', [56, 60, 67], 1), reach, chord('left', [29, 41], 1), reach, CONVENTIONAL);
    expect(pitchesOf(r.rewritten)).toContain(56);
    expect(r.moves.filter(m => m.kind === 'omit')).toEqual([]);
  });

  it('chordTones finds F as the root of F Ab C G, wherever the notes are', () => {
    expect(chordTones([29, 41, 56, 60, 67])).toEqual({ root: 5, third: 8, seventh: null });
  });

  // C minor prelude, bar 2 beat 3, 18 cm: Db3 is the seventh of Eb7. Round 1 omitted it.
  it('C minor prelude bar 2 beat 3, 18 cm: Db, the seventh of Eb7, still sounds', () => {
    const reach = computeHandReach(18, CONVENTIONAL);
    const r = rewriteChord(chord('right', [49, 51, 55, 60, 63], 1), reach, chord('left', [27, 39], 1), reach, CONVENTIONAL);
    expect(pitchesOf(r.rewritten).map(pcOf)).toContain(1);
  });

  // C minor prelude, bar 6 beat 2, 18 cm: C4 D4 F#4 D5 over Ab2 Ab3 (French sixth). Round 1 omitted C4.
  it('C minor prelude bar 6 beat 2, 18 cm: C, the third above the Ab bass, still sounds', () => {
    const reach = computeHandReach(18, CONVENTIONAL);
    const r = rewriteChord(chord('right', [60, 62, 66, 74], 1), reach, chord('left', [44, 56], 1), reach, CONVENTIONAL);
    expect(pitchesOf(r.rewritten).map(pcOf)).toContain(0);
    expect(Math.max(...pitchesOf(r.rewritten))).toBe(74);
  });
});

// ---------------------------------------------------------------------------
// Regressions from the round-3 review (docs/review/voicing-review-round-3.md)
// ---------------------------------------------------------------------------

// C minor prelude, bar 2 beat 3: R.H. Db3 Eb3 G3 C4 Eb4 (quarter) over L.H. Eb1 Eb2. The melody
// goes C4 Eb4 dotted eighth, then Bb3 Db4 on the 16th at beat 3.75. Round 3 moved Db3 up to Db4,
// which the 16th strikes again while the shifted note still sounds.
const bar2 = (): Moment[] => [
  moment(2, 2, {
    hand: 'right',
    beatOffset: 2,
    notes: [
      { pitch: 49, durationBeats: 1 },
      { pitch: 51, durationBeats: 1 },
      { pitch: 55, durationBeats: 1 },
      { pitch: 60, durationBeats: 0.75 },
      { pitch: 63, durationBeats: 0.75 },
    ],
  }, chord('left', [27, 39], 1)),
  moment(2, 2.75, chord('right', [58, 61], 0.25), null),
  moment(2, 3, chord('right', [48, 51, 56, 60], 1), chord('left', [32, 44], 1)),
];

describe('regression — a third or seventh may be dropped when the other hand plays a copy of it', () => {
  // Brahms Waltz Op. 39 No. 15, bars 7 and 15 beat 3 (round 4): L.H. G2 F3 B3 (G7, B is the third)
  // while the R.H. plays F4 B4 D5. Round 4 moved B3 down to B2, which is muddy next to G2.
  // B4 doubles B3, so a teacher leaves B3 out.
  it('Waltz bar 7 beat 3, 15, 18 and 20.1 cm: B3 is dropped as a doubled octave, no octave shift', () => {
    for (const span of [15, 18, 20.1]) {
      const reach = computeHandReach(span, CONVENTIONAL);
      const r = rewriteChord(chord('left', [43, 53, 59]), reach, chord('right', [65, 71, 74]), reach, CONVENTIONAL);
      expect(r.moves).toEqual([expect.objectContaining({ kind: 'drop-double', pitch: 59 })]);
      expect(pitchesOf(r.rewritten)).toEqual([43, 53]);
    }
  });

  it('a third with no other copy is never left out: without the R.H. B4, B3 is not dropped', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteChord(chord('left', [43, 53, 59]), reach, chord('right', [65, 74]), reach, CONVENTIONAL);
    expect(r.moves.map(m => m.kind)).not.toContain('omit');
    expect(r.moves).not.toContainEqual(expect.objectContaining({ kind: 'drop-double', pitch: 59 }));
    expect(pitchesOf(r.rewritten).map(pcOf)).toContain(pcOf(59));
  });

  it('a copy in a hand whose chord is itself rewritten does not count unless it is that hand\'s melody or bass', () => {
    // R.H. B4 .. D6 is too wide at 15 cm and may lose B4 itself, so the L.H. may not lean on it.
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteChord(chord('left', [43, 53, 59]), reach, chord('right', [71, 86]), reach, CONVENTIONAL);
    expect(r.moves).not.toContainEqual(expect.objectContaining({ kind: 'drop-double', pitch: 59 }));
    expect(pitchesOf(r.rewritten).map(pcOf)).toContain(pcOf(59));
  });

  it('the Waltz bar 7 chord with both hands in a score: B still sounds in the R.H. after the rewrite', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const result = rewriteScore([moment(7, 2, chord('right', [65, 71, 74]), chord('left', [43, 53, 59]))], reach, reach, CONVENTIONAL);
    const played = resolveMoments(result);
    expect(pitchesOf(played[0]!.left)).toEqual([43, 53]);
    expect(pitchesOf(played[0]!.right).map(pcOf)).toContain(pcOf(59));
  });
});

describe('regression — an octave shift does not land on a key struck again while the note is held', () => {
  // Round 3 rejected Db3 -> Db4 in bar 2 of the C minor prelude because the melody strikes Db4 again on beat 3.75.
  // Round 8 (run 19), with the teacher rules, rejected every other answer (Db3 early lands on the beat-2 chord, a
  // five-note roll blurs the dotted march figure) and asked for Db3 -> Db4: the right hand's own sixteenth Db4
  // re-strikes the key and holds it to the end of the quarter, so the Db sounds just as long. A re-strike by the
  // same hand that lasts to the end joins the two notes; any other re-strike still rules the shift out.
  it('C minor prelude bar 2 beat 3: Db3 goes up to Db4, which the melody strikes again on beat 3.75 and holds to beat 4', () => {
    for (const span of [15, 18]) {
      const reach = computeHandReach(span, CONVENTIONAL);
      const right = rewriteScore(bar2(), reach, reach, CONVENTIONAL).moments[0]!.right!;
      expect(right.moves.filter(m => m.kind === 'octave-shift')).toEqual([expect.objectContaining({ pitch: 49, semitones: 12 })]);
      expect(pitchesOf(right.rewritten)).toContain(61);
      expect(right.moves.some(m => m.kind === 'roll')).toBe(false);
    }
  });

  it('the shift is still ruled out when the re-strike ends before the shifted note would', () => {
    const reach = computeHandReach(18, CONVENTIONAL);
    const moments = bar2().map((m, i) => (i === 1 ? moment(2, 2.75, chord('right', [58, 61], 0.125), null) : m));
    const right = rewriteScore(moments, reach, reach, CONVENTIONAL).moments[0]!.right!;
    expect(right.moves.filter(m => m.kind === 'octave-shift')).toEqual([]);
  });

  it('the shift is still ruled out when the other hand strikes the key again', () => {
    const reach = computeHandReach(18, CONVENTIONAL);
    const moments = bar2().map((m, i) => (i === 1 ? moment(2, 2.75, chord('right', [58], 0.25), chord('left', [61], 0.25)) : m));
    const right = rewriteScore(moments, reach, reach, CONVENTIONAL).moments[0]!.right!;
    expect(right.moves.filter(m => m.kind === 'octave-shift')).toEqual([]);
  });
});

describe('regression — a short chord that nothing else fits takes its lowest note early instead of rolling', () => {
  // C minor prelude, bar 3 beat 3, 15 cm: quarter-note chord Ab3 C4 G4 over L.H. F1 F2, in the
  // Largo march. Round 3 rejected a full roll; a teacher has the student take Ab3 just before the
  // beat with the pedal and play C4 G4 on the beat.
  it('C minor prelude bar 3 beat 3, 15 cm: Ab3 early, C4 and G4 on the beat, every note kept', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteChord(chord('right', [56, 60, 67], 1), reach, chord('left', [29, 41], 1), reach, CONVENTIONAL);
    expect(r.moves).toEqual([expect.objectContaining({ kind: 'roll', bassFirst: 56 })]);
    expect(pitchesOf(r.rewritten)).toEqual([56, 60, 67]);
    expect(chordFits(chord('right', [60, 67]), reach, CONVENTIONAL)).toBe(true);
  });

  it('C minor prelude bar 2 beat 3, 15 cm: the doubled Eb3 is dropped and Db3 goes up to Db4 (round 8), no early note', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteScore(bar2(), reach, reach, CONVENTIONAL).moments[0]!.right!;
    expect(r.moves).toEqual([
      expect.objectContaining({ kind: 'octave-shift', pitch: 49, semitones: 12 }),
      expect.objectContaining({ kind: 'drop-double', pitch: 51 }),
    ]);
    expect([...pitchesOf(r.rewritten)].sort((a, b) => a - b)).toEqual([55, 60, 61, 63]);
  });

  it('a sustained chord is still rolled in full', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteChord(chord('right', [56, 60, 67], 2), reach, chord('left', [29, 41], 2), reach, CONVENTIONAL);
    expect(r.moves).toEqual([expect.objectContaining({ kind: 'roll' })]);
    expect(r.moves[0]).not.toHaveProperty('bassFirst');
  });
});

describe('regression — a lowest note is never taken early while the same hand\'s previous chord still sounds', () => {
  // Round 7 (first prompt) rejected Db3 early in bar 2 and Ab3 early in bar 3 of the C minor prelude: the
  // beat-2 chord is a legato quarter under a slur, still under the fingers until beat 3, so the early note
  // lands on it. A teacher rolls the chord quickly from the bottom on the beat instead (Largo, a quarter is
  // about 1.4 s) and keeps every note.
  const withBeat2 = (beat2: MidiPitch[], beat3: Chord, left2: MidiPitch[], left3: MidiPitch[]): Moment[] => [
    moment(2, 1, chord('right', beat2, 1), chord('left', left2, 1)),
    moment(2, 2, beat3, chord('left', left3, 1)),
  ];

  it('C minor prelude bar 3 beat 3, 15 cm: after the C7 chord on beat 2, Ab3 C4 G4 is rolled on the beat, not Ab3 early', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteScore(withBeat2([52, 55, 58, 60, 64], chord('right', [56, 60, 67], 1), [24, 36], [29, 41]), reach, reach, CONVENTIONAL);
    const c = r.moments[1]!.right!;
    expect(c.moves).toEqual([expect.objectContaining({ kind: 'roll' })]);
    expect(c.moves[0]).not.toHaveProperty('bassFirst');
    expect(pitchesOf(c.rewritten)).toEqual([56, 60, 67]);
  });

  it('C minor prelude bar 2 beat 3, 15 and 18 cm: after the Db chord on beat 2, Db3 is not taken early; it goes up to Db4', () => {
    for (const span of [15, 18]) {
      const reach = computeHandReach(span, CONVENTIONAL);
      // The beat-2 chord, then bar2(): the beat-3 chord and the Bb3 Db4 that follows on beat 3.75 (Db4 is struck
      // again there, so Db3 cannot move up an octave).
      const moments = [moment(2, 1, chord('right', [53, 56, 61, 65], 1), chord('left', [25, 37], 1)), ...bar2()];
      const r = rewriteScore(moments, reach, reach, CONVENTIONAL);
      const c = r.moments[1]!.right!;
      expect(c.moves.some(m => m.kind === 'roll')).toBe(false);
      // Db (the seventh of Eb7), G3 (the third) and the top Eb4 are kept.
      expect(pitchesOf(c.rewritten)).toEqual(expect.arrayContaining([61, 55, 63]));
    }
  });

  it('a sixteenth of silence in that hand before the beat is enough: the lowest note is taken early', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const moments = [
      moment(2, 1, chord('right', [52, 55, 58, 60, 64], 0.75), chord('left', [24, 36], 1)),
      moment(2, 2, chord('right', [56, 60, 67], 1), chord('left', [29, 41], 1)),
    ];
    const c = rewriteScore(moments, reach, reach, CONVENTIONAL).moments[1]!.right!;
    expect(c.moves).toEqual([expect.objectContaining({ kind: 'roll', bassFirst: 56 })]);
  });
});

describe('regression — the right hand never lets go of its held melody to the pedal', () => {
  // Round 7 (first prompt) rejected 16 rows of Brahms Op. 118 No. 2 (bars 1, 5, 9, 13): the right hand let go
  // of D5, the top of the half-note chord <fis d'>2, to reach the inner voice's D4 A3 F#3. The source prints
  // A3 F#3 on the bass staff (`\m a,8( fis,)`); a teacher has the left hand play the figure over its pedalled
  // bass and leaves D5 under the finger.
  const bar1 = (bass: MidiPitch, top: MidiPitch[]): Moment[] => [
    moment(1, 0, chord('right', top, 2), chord('left', [bass], 1)),
    moment(1, 0.5, chord('right', [62], 0.5), null),
    moment(1, 1, chord('right', [57], 0.5), null),
    moment(1, 1.5, chord('right', [54], 0.5), null),
  ];
  const playedAt = (span: number, moments: Moment[]) => {
    const reach = computeHandReach(span, CONVENTIONAL);
    const result = rewriteScore(moments, reach, reach, CONVENTIONAL);
    return { result, played: resolveMoments(result) };
  };

  it('15 cm: the left hand lets go of A1 for the pedal and plays D4 A3 F#3; D5 is never released', () => {
    const { result, played } = playedAt(15, bar1(33, [66, 74]));
    for (const i of [1, 2, 3]) {
      expect(played[i]!.right).toBeNull();
      expect(result.moments[i]!.right!.moves.every(m => m.kind !== 'release-held' || m.hand === 'left')).toBe(true);
    }
    expect(played.slice(1).map(m => pitchesOf(m.left))).toEqual([[62], [57], [54]]);
    expect(result.moments[1]!.right!.moves).toEqual([
      expect.objectContaining({ kind: 'hand-off', pitch: 62, toHand: 'left', underHeld: 74 }),
      expect.objectContaining({ kind: 'release-held', hand: 'left', pitch: 33, keptBeats: 0.5 }),
    ]);
  });

  it('18, 20.1 and 22.6 cm: D4 stays in the right hand, the left hand plays A3 F#3', () => {
    for (const span of [18, 20.1, 22.6]) {
      const { result, played } = playedAt(span, bar1(33, [66, 74]));
      expect(pitchesOf(played[1]!.right)).toEqual([62]);
      expect(played.slice(2).map(m => pitchesOf(m.left))).toEqual([[57], [54]]);
      const moves = result.moments.flatMap(m => m.right?.moves ?? []);
      expect(moves.some(m => m.kind === 'release-held')).toBe(false);
    }
  });

  it('when the left hand is busy, the chord is left as it is rather than letting go of the melody', () => {
    const moments = [
      moment(1, 0, chord('right', [66, 74], 2), chord('left', [33], 1)),
      moment(1, 1, chord('right', [57], 0.5), chord('left', [45], 0.5)),
    ];
    const reach = computeHandReach(18, CONVENTIONAL);
    const c = rewriteScore(moments, reach, reach, CONVENTIONAL).moments[1]!.right!;
    expect(c.moves).toEqual([]);
  });

  it('a right-hand held note below the struck notes may still be released: only the melody is kept', () => {
    // R.H. holds C4 for four beats and strikes C5 E5 G5 on beat 2: C4 is in the way, and it is not the melody.
    const moments = [
      moment(1, 0, chord('right', [60], 4), null),
      moment(1, 1, chord('right', [72, 76, 79], 1), null),
    ];
    const reach = computeHandReach(18, CONVENTIONAL);
    const c = rewriteScore(moments, reach, reach, CONVENTIONAL).moments[1]!.right!;
    expect(c.moves).toEqual([expect.objectContaining({ kind: 'release-held', pitch: 60 })]);
  });
});

describe('regression — under a held melody, an inner note is moved up past the struck top note, not left out (run 20)', () => {
  // Holdout review of run 19: the octave-shift search kept a shifted note below the highest note the hand
  // *strikes*, so under a held melody an inner note that would only fit above the struck top note was left out.
  // The melody is the held note; an inner note may go up as far as it, and no further.
  // R.H. holds D5 (a whole note) and strikes B3 and A4 on beat 2; the left hand strikes C2 there, so it cannot
  // take a note. B3 to D5 is a minor tenth wider than the hand can hold with D5; B3 up to B4 keeps it all.
  const held = (struck: MidiPitch[]): Moment[] => [
    moment(1, 0, chord('right', [74], 4), null),
    moment(1, 1, chord('right', struck, 1), chord('left', [36], 1)),
  ];
  const rightAt = (span: number, moments: Moment[]) => {
    const reach = computeHandReach(span, CONVENTIONAL);
    return rewriteScore(moments, reach, reach, CONVENTIONAL).moments[1]!.right!;
  };

  it('18 cm: B3 goes up to B4, below the held D5 and above the struck A4; nothing is left out', () => {
    const c = rightAt(18, held([59, 69]));
    expect(c.moves).toEqual([expect.objectContaining({ kind: 'octave-shift', pitch: 59, semitones: 12 })]);
    expect(pitchesOf(c.rewritten).sort((a, b) => a - b)).toEqual([69, 71]);
  });

  it('the struck top note is not the melody there, but it still stays where it is', () => {
    const c = rightAt(18, held([59, 69]));
    expect(c.rewritten.notes.map(n => n.pitch)).toContain(69);
    expect(c.moves.some(m => m.kind === 'omit' || m.kind === 'drop-double')).toBe(false);
  });

  it('a note is never moved up to the held melody or past it', () => {
    // G3 G4 under the held D5: whatever the engine does at these spans, no note lands on or above D5.
    for (const span of [14, 16, 18, 20.1]) {
      const c = rightAt(span, held([55, 67]));
      for (const m of c.moves) {
        if (m.kind === 'octave-shift') expect(m.pitch + m.semitones).toBeLessThan(74);
      }
    }
  });

  it('with no held melody the ceiling is still the struck top note (the melody of the chord)', () => {
    const reach = computeHandReach(18, CONVENTIONAL);
    const r = rewriteChord(chord('right', [59, 69], 1), reach, chord('left', [36], 1), reach, CONVENTIONAL);
    expect(Math.max(...pitchesOf(r.rewritten))).toBe(69);
  });
});

describe('regression — the left hand lets go of as few notes as it needs when it takes notes from under the melody (run 20)', () => {
  // Holdout review of run 19: the hand-off from under a held melody made the left hand let go of everything
  // it held, even when the notes it takes fit beside some of them. It now lets go of the fewest, lowest first.
  // R.H. holds D5 for four beats and strikes F#3 on beat 2: F#3 to D5 is too wide for the right hand.
  const under = (leftHeld: MidiPitch[]): Moment[] => [
    moment(1, 0, chord('right', [74], 4), chord('left', leftHeld, 4)),
    moment(1, 1, chord('right', [54], 1), null),
  ];
  const run = (span: number, moments: Moment[]) => {
    const reach = computeHandReach(span, CONVENTIONAL);
    const result = rewriteScore(moments, reach, reach, CONVENTIONAL);
    return { result, played: resolveMoments(result), moves: result.moments[1]!.right!.moves };
  };
  const releases = (moves: RewriteMove[]) =>
    moves.flatMap(m => (m.kind === 'release-held' ? [m.pitch] : []));

  it('lets go of nothing when the note it takes fits beside everything it holds', () => {
    // G2 E3 (43, 52) with F#3 (54): 43 to 54 is a seventh, which the hand reaches at 18 cm.
    const { moves, played } = run(18, under([43, 52]));
    expect(kinds(moves)).toEqual(['hand-off']);
    expect(moves[0]).toEqual(expect.objectContaining({ pitch: 54, toHand: 'left', underHeld: 74 }));
    expect(played[1]!.right).toBeNull();
    expect(pitchesOf(played[1]!.left)).toEqual([54]);
  });

  it('lets go of one held note, the one that is too far, and keeps the others under the fingers', () => {
    // C2 G2 E3 (36, 43, 52) with F#3 (54): C2 to F#3 is a tritone beyond the octave; without C2 it fits.
    const { moves } = run(18, under([36, 43, 52]));
    expect(kinds(moves)).toEqual(['hand-off', 'release-held']);
    expect(releases(moves)).toEqual([36]);
    expect(moves[1]).toEqual(expect.objectContaining({ hand: 'left', pitch: 36, atBeatOffset: 1 }));
  });

  it('lets go of two when one is not enough, lowest first, and keeps the one nearest the note it takes', () => {
    // A1 C2 G2 E3 (33, 36, 43, 52) with F#3: letting go of A1 alone still leaves C2 too far (36 to 54 is 18
    // semitones), so A1 and C2 go; G2 and E3 stay.
    const { moves } = run(18, under([33, 36, 43, 52]));
    expect(releases(moves)).toEqual([33, 36]);
  });

  it('with two choices of the same size, lets go of the lower one', () => {
    // The left hand holds E2 (40) and G#4 (68) and takes F#3 (54), under a held D6. Either one alone leaves a
    // ninth (14 semitones), which fits at 20.1 cm. The bass is what the pedal carries best, so E2 goes.
    const moments = [
      moment(1, 0, chord('right', [86], 4), chord('left', [40, 68], 4)),
      moment(1, 1, chord('right', [54], 1), null),
    ];
    const { moves } = run(20.1, moments);
    expect(releases(moves)).toEqual([40]);
  });

  it('a released note keeps its full length, and the other held notes are still under the left hand', () => {
    const { result } = run(18, under([36, 43, 52]));
    const sounding = resolveMoments(result);
    expect(sounding[0]!.left!.notes.map(n => n.durationBeats)).toEqual([4, 4, 4]);
    const fingers = heldWithFingers(writtenMoments(result));
    expect([...fingers[1]!.left].sort((a, b) => a - b)).toEqual([43, 52]);
  });

  it('the left hand still must start nothing then: with a note of its own at that moment the chord is left as written', () => {
    const moments = [
      moment(1, 0, chord('right', [74], 4), chord('left', [43], 4)),
      moment(1, 1, chord('right', [54], 1), chord('left', [45], 1)),
    ];
    expect(run(18, moments).moves).toEqual([]);
  });
});

describe('regression — an octave shift stays below the melody and above the bass', () => {
  // C minor prelude bar 3 beat 3: shifting Ab3 up to Ab4 would put it above the melody G4.
  it('does not move an inner note above the right-hand melody', () => {
    const reach = computeHandReach(15, CONVENTIONAL);
    const r = rewriteChord(chord('right', [56, 60, 67], 1), reach, chord('left', [29, 41], 1), reach, CONVENTIONAL);
    expect(Math.max(...pitchesOf(r.rewritten))).toBe(67);
  });
});

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

const arbSpan = fc.float({ min: 14, max: 24, noNaN: true });
const arbDuration = fc.constantFrom(0.5, 1, 2, 4);

function arbChord(hand: Hand): fc.Arbitrary<Chord> {
  const [min, max] = hand === 'right' ? [55, 84] : [28, 59];
  return fc
    .uniqueArray(fc.integer({ min, max }), { minLength: 1, maxLength: 5 })
    .chain(ps => fc.tuple(fc.constant(ps), fc.array(arbDuration, { minLength: ps.length, maxLength: ps.length })))
    .map(([ps, ds]) => ({ hand, beatOffset: 0, notes: ps.map((pitch, i) => ({ pitch, durationBeats: ds[i]! })) }));
}

/** A 4/4 score of up to 12 moments on increasing beats. */
const arbScore: fc.Arbitrary<Moment[]> = fc
  .array(
    fc.record({
      step: fc.constantFrom(0.5, 1, 2),
      right: fc.option(arbChord('right'), { nil: null }),
      left: fc.option(arbChord('left'), { nil: null }),
    }),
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

/** Notes of `hand` that started before moment `i` and still sound at it, in the given score. */
function heldBefore(moments: Moment[], i: number, hand: Hand): MidiPitch[] {
  const beats = absoluteBeats(moments);
  const out: MidiPitch[] = [];
  for (let j = 0; j < i; j++) {
    for (const n of moments[j]![hand]?.notes ?? []) if (beats[j]! + n.durationBeats > beats[i]! + 1e-6) out.push(n.pitch);
  }
  return out;
}

describe('Teacher rules — properties over random scores', () => {
  it('the right hand never lets go of its melody to the pedal: a released right-hand note is never its highest note there', () => {
    fc.assert(
      fc.property(arbScore, arbSpan, (moments, span) => {
        const reach = computeHandReach(span, CONVENTIONAL);
        const result = rewriteScore(moments, reach, reach, CONVENTIONAL);
        const heldAfter = heldWithFingers(writtenMoments(result));
        return result.moments.every((m, i) => {
          const released = [m.right, m.left]
            .flatMap(c => (c?.moves ?? []).map(mv => ({ mv, hand: c!.original.hand })))
            .filter(({ mv, hand }) => mv.kind === 'release-held' && (mv.hand ?? hand) === 'right')
            .map(({ mv }) => (mv as { pitch: MidiPitch }).pitch);
          if (released.length === 0) return true;
          // What the right hand sounds there with its fingers before the release: what it strikes, what it still
          // holds afterwards, and what it lets go of.
          const before = [...pitchesOf(moments[i]!.right), ...heldAfter[i]!.right, ...released];
          const top = Math.max(...before);
          return released.every(p => p < top);
        });
      }),
      { numRuns: runs(400) },
    );
  });

  it('a lowest note is taken early only when nothing of that hand sounds in the sixteenth before the beat', () => {
    fc.assert(
      fc.property(arbScore, arbSpan, (moments, span) => {
        const reach = computeHandReach(span, CONVENTIONAL);
        const result = rewriteScore(moments, reach, reach, CONVENTIONAL);
        const played = resolveMoments(result);
        const beats = absoluteBeats(moments);
        return result.moments.every((m, i) =>
          (['right', 'left'] as const).every(hand => {
            const early = (m[hand]?.moves ?? []).some(mv => mv.kind === 'roll' && mv.bassFirst !== undefined);
            if (!early) return true;
            // Every note the hand played before (as played, handed-off notes in the hand that took them) has
            // stopped a sixteenth before this beat.
            return played.slice(0, i).every((p, j) =>
              (p[hand]?.notes ?? []).every(n => beats[j]! + n.durationBeats <= beats[i]! - EARLY_BASS_BEATS + 1e-6));
          }),
        );
      }),
      { numRuns: runs(400) },
    );
  });

  it('a note is handed off only to a hand that is free then, and that can still reach what it plays while it holds the note', () => {
    fc.assert(
      fc.property(arbScore, arbSpan, (moments, span) => {
        const reach = computeHandReach(span, CONVENTIONAL);
        const result = rewriteScore(moments, reach, reach, CONVENTIONAL);
        // Held notes as the fingers hold them: a note handed off earlier is held by the hand that took it,
        // and a note let go of for the pedal is not held.
        const played = writtenMoments(result);
        const beats = absoluteBeats(moments);
        return result.moments.every((m, i) =>
          (['right', 'left'] as const).every(hand => {
            const c = m[hand];
            const handed = (c?.moves ?? []).filter(mv => mv.kind === 'hand-off');
            if (handed.length === 0) return true;
            const other = hand === 'right' ? 'left' : 'right';
            if (moments[i]![other]) return false;
            const notes = handed.map(mv => c!.original.notes.find(n => n.pitch === mv.pitch)!);
            // The other hand holds nothing, unless the notes are taken from under a held melody: it then keeps
            // the notes it did not need to let go of, and reaches the notes it takes together with them.
            const keptByOther = heldBefore(played, i, other);
            if (keptByOther.length > 0) {
              if (!handed.every(mv => mv.kind === 'hand-off' && mv.underHeld !== undefined)) return false;
              if (!chordFits(chord(other, [...notes.map(n => n.pitch), ...keptByOther]), reach, CONVENTIONAL)) return false;
            }
            // Every later onset of the receiving hand while a handed note still sounds.
            return moments.every((later, j) => {
              if (j <= i || !later[other]) return true;
              const still = notes.filter(n => beats[i]! + n.durationBeats > beats[j]! + 1e-6).map(n => n.pitch);
              if (still.length === 0) return true;
              const sounding = [...still, ...pitchesOf(later[other]), ...heldBefore(moments, j, other)];
              return chordFits(chord(other, sounding), reach, CONVENTIONAL);
            });
          }),
        );
      }),
      { numRuns: runs(400) },
    );
  });

  it('a roll is the last move, and only on a chord whose notes all last at least a half note or that nothing else can fit', () => {
    fc.assert(
      fc.property(arbScore, arbSpan, (moments, span) => {
        const reach = computeHandReach(span, CONVENTIONAL);
        const result = rewriteScore(moments, reach, reach, CONVENTIONAL);
        return result.moments.every(m =>
          [m.right, m.left].every(c => {
            if (!c) return true;
            const idx = c.moves.findIndex(mv => mv.kind === 'roll');
            if (idx === -1) return true;
            if (idx !== c.moves.length - 1) return false;
            const sustained = c.rewritten.notes.every(n => n.durationBeats >= ROLL_MIN_BEATS);
            return sustained || c.moves[idx]!.reason.startsWith('No other move');
          }),
        );
      }),
      { numRuns: runs(400) },
    );
  });

  it('a note left out as drop-double still sounds at that moment in another octave', () => {
    fc.assert(
      fc.property(arbScore, arbSpan, (moments, span) => {
        const reach = computeHandReach(span, CONVENTIONAL);
        const result = rewriteScore(moments, reach, reach, CONVENTIONAL);
        const played = resolveMoments(result);
        return result.moments.every((m, i) => {
          const sounding = new Set([...pitchesOf(played[i]!.right), ...pitchesOf(played[i]!.left)].map(pcOf));
          return [m.right, m.left].every(c =>
            (c?.moves ?? []).every(mv => mv.kind !== 'drop-double' || sounding.has(pcOf(mv.pitch))),
          );
        });
      }),
      { numRuns: runs(400) },
    );
  });

  it('the third and seventh of the harmony at each moment (both hands) still sound after the rewrite', () => {
    fc.assert(
      fc.property(arbScore, arbSpan, (moments, span) => {
        const reach = computeHandReach(span, CONVENTIONAL);
        const played = resolveMoments(rewriteScore(moments, reach, reach, CONVENTIONAL));
        return moments.every((m, i) => {
          // The harmony as the player hears it: the notes written here and what is still held, as played.
          const before = [...pitchesOf(m.right), ...pitchesOf(m.left), ...heldBefore(played, i, 'right'), ...heldBefore(played, i, 'left')];
          const { third, seventh } = chordTones(before);
          const after = new Set([...pitchesOf(played[i]!.right), ...pitchesOf(played[i]!.left)].map(pcOf));
          const startedHere = new Set([...pitchesOf(m.right), ...pitchesOf(m.left)].map(pcOf));
          // Only tones that start at this moment can be lost here.
          return [third, seventh].every(pc => pc === null || !startedHere.has(pc) || after.has(pc));
        });
      }),
      { numRuns: runs(400) },
    );
  });

  it('an octave shift lands strictly inside the hand (below the melody, above the bass) and does not cross the other hand', () => {
    fc.assert(
      fc.property(arbScore, arbSpan, (moments, span) => {
        const reach = computeHandReach(span, CONVENTIONAL);
        const result = rewriteScore(moments, reach, reach, CONVENTIONAL);
        const played = writtenMoments(result);
        return result.moments.every((m, i) =>
          (['right', 'left'] as const).every(hand => {
            const c = m[hand];
            if (!c) return true;
            const other = hand === 'right' ? 'left' : 'right';
            const otherPitches = [...pitchesOf(moments[i]![other]), ...heldBefore(played, i, other)];
            const orig = pitchesOf(c.original);
            // The right hand's melody is also the note it holds above the chord, when there is one.
            const heldAbove = hand === 'right' ? heldBefore(played, i, 'right') : [];
            const melodyOrBass = hand === 'right' ? Math.max(...orig, ...heldAbove) : Math.min(...orig);
            return c.moves.every(mv => {
              if (mv.kind !== 'octave-shift') return true;
              const to = mv.pitch + mv.semitones;
              const inside = hand === 'right' ? to < melodyOrBass : to > melodyOrBass;
              const crosses = otherPitches.length > 0
                && (hand === 'right' ? to <= Math.max(...otherPitches) : to >= Math.min(...otherPitches));
              return inside && !crosses;
            });
          }),
        );
      }),
      { numRuns: runs(400) },
    );
  });
});
