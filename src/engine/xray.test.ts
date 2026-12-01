import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { computeHandReach } from '../reach/reachModel.ts';
import { asciiAccidentals, earlyNoteCaption, moveLabel, moveReason, noteName, spellingForFifths } from './describe.ts';
import { resolveMoments } from './resolve.ts';
import { rewriteScore } from './rewriter.ts';
import type { Chord, Hand, KeyboardSize, Moment } from './types.ts';
import { assessRewrite, assessScore, changedChords, chordId, summarizeRewrite, withUndone, type HandsReach } from './xray.ts';
import { runs } from '../testRuns.ts';

const chord = (hand: Hand, pitches: number[], beatOffset = 0): Chord => ({
  hand,
  beatOffset,
  notes: pitches.map(pitch => ({ pitch, durationBeats: 1 })),
});

const reachOf = (span: number, kb: KeyboardSize = 'conventional'): HandsReach => ({
  right: computeHandReach(span, kb),
  left: computeHandReach(span, kb),
});

// A tenth in the right hand (unreachable at 18 cm), a fifth in the left.
const score: Moment[] = [
  { bar: 1, beatOffset: 0, right: chord('right', [61, 64, 68, 77]), left: chord('left', [37, 44]) },
  { bar: 1, beatOffset: 1, right: chord('right', [64, 68], 1), left: null },
  { bar: 2, beatOffset: 0, right: null, left: chord('left', [25, 37, 44]) },
];

describe('assessScore', () => {
  it('assesses every chord, right hand first, with a shortfall for the unreachable ones', () => {
    const out = assessScore(score, reachOf(18), 'conventional');
    expect(out.map(c => c.id)).toEqual(['1:0:right', '1:0:left', '1:1:right', '2:0:left']);
    expect(out[0]!.status).toBe('unreachable');
    expect(out[0]!.shortfallCm).toBeGreaterThan(0);
    expect(out[1]!.status).toBe('comfortable');
    expect(out[1]!.shortfallCm).toBe(0);
  });
});

describe('withUndone', () => {
  const reach = reachOf(16);
  const result = rewriteScore(score, reach.right, reach.left, 'conventional');

  it('returns the same result when nothing is undone', () => {
    expect(withUndone(result, new Set())).toBe(result);
  });

  it('puts an undone chord back as it was, and leaves the others', () => {
    const changes = changedChords(result);
    expect(changes.length).toBeGreaterThan(0);
    const first = changes[0]!;
    const undone = withUndone(result, new Set([first.id]));
    const played = resolveMoments(undone);
    const idx = score.findIndex(m => m.bar === first.bar && m.beatOffset === first.beatOffset);
    expect(undone.moments[idx]![first.hand]!.moves).toEqual([]);
    expect(played[idx]![first.hand]!.notes.map(n => n.pitch).sort()).toEqual(
      score[idx]![first.hand]!.notes.map(n => n.pitch).sort(),
    );
    expect(changedChords(undone).map(c => c.id)).toEqual(changes.slice(1).map(c => c.id));
  });

  it('undoing every change gives back the original score', () => {
    fc.assert(
      fc.property(fc.float({ min: 14, max: 24, noNaN: true }), span => {
        const r = reachOf(span);
        const res = rewriteScore(score, r.right, r.left, 'conventional');
        const all = new Set(changedChords(res).map(c => c.id));
        const back = resolveMoments(withUndone(res, all));
        expect(back.map(m => [m.right?.notes.map(n => n.pitch), m.left?.notes.map(n => n.pitch)])).toEqual(
          score.map(m => [m.right?.notes.map(n => n.pitch), m.left?.notes.map(n => n.pitch)]),
        );
      }),
      { numRuns: runs(100) },
    );
  });
});

describe('summarizeRewrite', () => {
  it('counts changed chords and reports melody and bass kept', () => {
    const reach = reachOf(16);
    const result = rewriteScore(score, reach.right, reach.left, 'conventional');
    const summary = summarizeRewrite(score, result);
    expect(summary.chordsChanged).toBe(changedChords(result).length);
    expect(summary.melodyKept).toBe(true);
    expect(summary.bassKept).toBe(true);
  });

  it('counts the melody as kept when notes under the held melody go to the left hand (Brahms Op. 118 No. 2, bar 1)', () => {
    const long = (hand: Hand, pitches: number[], beatOffset: number, durationBeats: number): Chord =>
      ({ hand, beatOffset, notes: pitches.map(pitch => ({ pitch, durationBeats })) });
    const brahms: Moment[] = [
      { bar: 1, beatOffset: 0, right: long('right', [66, 74], 0, 2), left: long('left', [33], 0, 1) },
      { bar: 1, beatOffset: 0.5, right: long('right', [62], 0.5, 0.5), left: null },
      { bar: 1, beatOffset: 1, right: long('right', [57], 1, 0.5), left: null },
    ];
    const reach = reachOf(15);
    const result = rewriteScore(brahms, reach.right, reach.left, 'conventional');
    expect(resolveMoments(result)[1]!.right).toBeNull();
    const summary = summarizeRewrite(brahms, result);
    expect(summary.melodyKept).toBe(true);
    expect(summary.bassKept).toBe(true);
    // The left hand's chord at beat 1.5 says it let go of A1 for the pedal.
    const atHalf = assessRewrite(result, reach, 'conventional').find(c => c.id === chordId(1, 0.5, 'left'))!;
    expect(atHalf.released?.map(m => m.kind === 'release-held' && m.pitch)).toEqual([33]);
  });

  it('reports nothing changed for a score that fits', () => {
    const reach = reachOf(28);
    const summary = summarizeRewrite(score, rewriteScore(score, reach.right, reach.left));
    expect(summary).toEqual({ chordsChanged: 0, notesLeftOut: 0, melodyKept: true, bassKept: true });
  });
});

describe('chordId', () => {
  it('joins bar, beat and hand', () => {
    expect(chordId(3, 1.5, 'left')).toBe('3:1.5:left');
  });
});

describe('move text', () => {
  it('names notes with middle C as C4, in sharps or flats', () => {
    expect(noteName(60)).toBe('C4');
    expect(noteName(61)).toBe('C♯4');
    expect(noteName(63, 'flats')).toBe('E♭4');
    expect(noteName(21)).toBe('A0');
    expect(spellingForFifths(-3)).toBe('flats');
    expect(spellingForFifths(4)).toBe('sharps');
    expect(spellingForFifths(null)).toBe('sharps');
  });

  it('writes the sharp and flat signs on screen, and # and b for plain-text files', () => {
    expect(noteName(68, 'flats')).toBe('A♭4');
    expect(noteName(66)).toBe('F♯4');
    expect(asciiAccidentals('A♭2, E♭3, F♯3 and C4')).toBe('Ab2, Eb3, F#3 and C4');
    for (let p = 21; p <= 108; p++) {
      for (const spelling of ['sharps', 'flats'] as const) {
        expect(asciiAccidentals(noteName(p, spelling))).toMatch(/^[A-G][#b]?-?\d$/);
      }
    }
  });

  it('gives short labels for the score', () => {
    expect(moveLabel({ kind: 'roll', reason: '' })).toBe('roll');
    expect(moveLabel({ kind: 'hand-off', pitch: 64, toHand: 'left', reason: '' })).toBe('L.H. takes E4');
    expect(moveLabel({ kind: 'octave-shift', pitch: 68, semitones: 12, reason: '' })).toBe('G♯4 octave up');
    expect(moveLabel({ kind: 'omit', pitch: 63, reason: '' }, 'flats')).toBe('omit E♭4');
    expect(moveLabel({ kind: 'drop-double', pitch: 73, reason: '' })).toBe('drop C♯5');
  });

  it('gives one sentence per move for the app', () => {
    const moves = [
      { kind: 'roll', reason: '' },
      { kind: 'hand-off', pitch: 64, toHand: 'left', reason: '' },
      { kind: 'octave-shift', pitch: 68, semitones: -12, reason: '' },
      { kind: 'omit', pitch: 63, reason: '' },
      { kind: 'drop-double', pitch: 73, reason: '' },
    ] as const;
    for (const move of moves) {
      const text = moveReason(move);
      expect(text).toMatch(/^[A-Z].*\.$/);
      expect(text).not.toContain('\n');
    }
    expect(moveReason(moves[2])).toContain('G♯4 down an octave to G♯3');
  });
});

describe('assessRewrite', () => {
  it('marks rolled chords and finds every other chord within reach', () => {
    fc.assert(
      fc.property(fc.float({ min: 14, max: 24, noNaN: true }), span => {
        const r = reachOf(span);
        const res = rewriteScore(score, r.right, r.left, 'conventional');
        for (const c of assessRewrite(res, r, 'conventional')) {
          if (!c.rolled) expect(c.status).not.toBe('unreachable');
        }
      }),
      { numRuns: runs(100) },
    );
  });
});

describe('assessRewrite — a lowest note taken early', () => {
  // C minor prelude, bar 3 beat 3, 15 cm: quarter-note Ab3 C4 G4 over F1 F2. The lowest note is taken
  // just before the beat; the caption must say so and not describe a roll.
  const early = (durations: number): Moment[] => [
    {
      bar: 3,
      beatOffset: 2,
      right: { hand: 'right', beatOffset: 2, notes: [56, 60, 67].map(pitch => ({ pitch, durationBeats: durations })) },
      left: { hand: 'left', beatOffset: 2, notes: [29, 41].map(pitch => ({ pitch, durationBeats: durations })) },
    },
  ];

  it('names the early note, and gives it its own caption', () => {
    const r = reachOf(15);
    const chordOut = assessRewrite(rewriteScore(early(1), r.right, r.left, 'conventional'), r, 'conventional').find(c => c.id === '3:2:right')!;
    expect(chordOut.rolled).toBe(true);
    expect(chordOut.earlyNote).toBe(56);
    const text = earlyNoteCaption(chordOut.earlyNote!);
    expect(text).toContain('take G♯3 just before the beat');
    expect(text).toContain('just before the beat');
    expect(text).not.toContain('bottom up');
  });

  it('a sustained chord is rolled in full and has no early note', () => {
    const r = reachOf(15);
    const chordOut = assessRewrite(rewriteScore(early(2), r.right, r.left, 'conventional'), r, 'conventional').find(c => c.id === '3:2:right')!;
    expect(chordOut.rolled).toBe(true);
    expect(chordOut.earlyNote).toBeUndefined();
  });

  it('spells the note with flats in a flat key', () => {
    expect(earlyNoteCaption(56, 'flats')).toContain('take A♭3 just before the beat');
  });
});
