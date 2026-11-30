/**
 * What the X-ray screen needs from the reach model and the rewrite engine:
 * a reach status for every chord, a rewrite with some changes undone, and a
 * summary of what a rewrite kept.
 *
 * No React, no browser APIs.
 */

import { assessChord, shortfallCm } from '../reach/reachModel.ts';
import { resolveMoments } from './resolve.ts';
import type {
  ChordOverlay,
  Hand,
  HandReach,
  KeyboardSize,
  MidiPitch,
  Moment,
  RewriteResult,
  RewrittenChord,
} from './types.ts';

export const HANDS: readonly Hand[] = ['right', 'left'];

/** Reach limits for both hands. */
export type HandsReach = Record<Hand, HandReach>;

/** Identifies one chord of one hand: `bar:beatOffset:hand`. */
export function chordId(bar: number, beatOffset: number, hand: Hand): string {
  return `${bar}:${beatOffset}:${hand}`;
}

/** A chord's reach status, with how far out of reach it is. */
export type AssessedChord = ChordOverlay & {
  id: string;
  /** cm of span the chord needs beyond the just-reachable limit; 0 when reachable. */
  shortfallCm: number;
  /** The rewrite rolls this chord, so the hand moves across it instead of holding it. */
  rolled: boolean;
  /**
   * The rewrite has the lowest note taken just before the beat, with the rest
   * on the beat (not a roll). This is that note.
   */
  earlyNote?: MidiPitch;
};

/** Reach status of every chord with at least one note, in score order, right hand first. */
export function assessScore(moments: Moment[], reach: HandsReach, keyboard: KeyboardSize): AssessedChord[] {
  const out: AssessedChord[] = [];
  for (const m of moments) {
    for (const hand of HANDS) {
      const chord = m[hand];
      if (!chord || chord.notes.length === 0) continue;
      const pitches = chord.notes.map(n => n.pitch);
      out.push({
        id: chordId(m.bar, m.beatOffset, hand),
        bar: m.bar,
        beatOffset: m.beatOffset,
        hand,
        status: assessChord(pitches, reach[hand], keyboard),
        shortfallCm: shortfallCm(pitches, reach[hand], keyboard),
        rolled: false,
      });
    }
  }
  return out;
}

function undoChord(chord: RewrittenChord): RewrittenChord {
  const copy = { ...chord.original, notes: chord.original.notes.map(n => ({ ...n })) };
  return { original: chord.original, rewritten: copy, moves: [] };
}

/**
 * The rewrite with the chords in `undone` put back as they were. Undoing a
 * chord also takes back the notes it handed to the other hand, because those
 * are recorded in the undone chord's moves.
 */
export function withUndone(result: RewriteResult, undone: ReadonlySet<string>): RewriteResult {
  if (undone.size === 0) return result;
  return {
    moments: result.moments.map(m => {
      const fix = (hand: Hand): RewrittenChord | null => {
        const chord = m[hand];
        return chord && undone.has(chordId(m.bar, m.beatOffset, hand)) ? undoChord(chord) : chord;
      };
      return { ...m, right: fix('right'), left: fix('left') };
    }),
  };
}

/** One chord the rewrite changed. */
export type ChordChange = {
  id: string;
  bar: number;
  beatOffset: number;
  hand: Hand;
  chord: RewrittenChord;
};

/** Every chord with at least one move, in score order, right hand first. */
export function changedChords(result: RewriteResult): ChordChange[] {
  return result.moments.flatMap(m =>
    HANDS.flatMap(hand => {
      const chord = m[hand];
      return chord && chord.moves.length > 0
        ? [{ id: chordId(m.bar, m.beatOffset, hand), bar: m.bar, beatOffset: m.beatOffset, hand, chord }]
        : [];
    }),
  );
}

/** What a rewrite changed and kept. */
export type RewriteSummary = {
  /** Chords with at least one move. */
  chordsChanged: number;
  /** Notes left out (omit and drop-double moves). */
  notesLeftOut: number;
  /** The highest right-hand note at every moment is unchanged. */
  melodyKept: boolean;
  /** The lowest left-hand note at every moment is unchanged. */
  bassKept: boolean;
};

function extreme(moment: Moment, hand: Hand): number | null {
  const pitches = moment[hand]?.notes.map(n => n.pitch) ?? [];
  if (pitches.length === 0) return null;
  return hand === 'right' ? Math.max(...pitches) : Math.min(...pitches);
}

/**
 * Compares the rewrite, as it will be played (handed-off notes in the hand
 * that plays them), with the original moments.
 */
export function summarizeRewrite(original: Moment[], result: RewriteResult): RewriteSummary {
  const played = resolveMoments(result);
  let melodyKept = true;
  let bassKept = true;
  original.forEach((m, i) => {
    const after = played[i];
    if (!after) return;
    // A hand that was silent may receive a handed-off note; that is not a change of melody or bass.
    const melody = extreme(m, 'right');
    const bass = extreme(m, 'left');
    if (melody !== null && melody !== extreme(after, 'right')) melodyKept = false;
    if (bass !== null && bass !== extreme(after, 'left')) bassKept = false;
  });
  const changes = changedChords(result);
  const notesLeftOut = changes
    .flatMap(c => c.chord.moves)
    .filter(move => move.kind === 'omit' || move.kind === 'drop-double').length;
  return { chordsChanged: changes.length, notesLeftOut, melodyKept, bassKept };
}

/**
 * Reach status of every chord of the rewrite as it will be played. A chord the
 * rewrite rolls and that is still too wide to hold is marked `rolled`: its
 * notes are played one after another, so the hand does not hold its width.
 */
export function assessRewrite(result: RewriteResult, reach: HandsReach, keyboard: KeyboardSize): AssessedChord[] {
  const rolled = new Set(
    changedChords(result)
      .filter(c => c.chord.moves.some(move => move.kind === 'roll'))
      .map(c => c.id),
  );
  const early = new Map<string, MidiPitch>();
  for (const c of changedChords(result)) {
    for (const move of c.chord.moves) if (move.kind === 'roll' && move.bassFirst !== undefined) early.set(c.id, move.bassFirst);
  }
  // A roll only matters for a chord still too wide to hold; when later moves made it fit, it is held.
  return assessScore(resolveMoments(result), reach, keyboard).map(c => {
    if (!rolled.has(c.id) || c.status !== 'unreachable') return c;
    const earlyNote = early.get(c.id);
    return earlyNote === undefined ? { ...c, rolled: true } : { ...c, rolled: true, earlyNote };
  });
}
