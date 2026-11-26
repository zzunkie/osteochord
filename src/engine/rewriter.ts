/**
 * Chord rewrite engine.
 *
 * Rewrites only chords that exceed the hand's just-reachable limit, using
 * the five moves in the order specified by the product brief.
 *
 * No React, no browser APIs, no OSMD imports.
 */

import { sortedPitches } from '../reach/geometry.ts';
import { chordFits } from '../reach/reachModel.ts';
import type {
  Chord,
  Hand,
  HandReach,
  KeyboardSize,
  Moment,
  MidiPitch,
  Note,
  RewriteMove,
  RewriteResult,
  RewrittenChord,
  RewrittenMoment,
} from './types.ts';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function cloneChord(chord: Chord): Chord {
  return { ...chord, notes: chord.notes.map(n => ({ ...n })) };
}

function chordPitches(chord: Chord): MidiPitch[] {
  return chord.notes.map(n => n.pitch);
}

/** True when two pitch arrays contain the same set of pitch classes. */
function samePitchClasses(a: MidiPitch[], b: MidiPitch[]): boolean {
  const pcSet = (ps: MidiPitch[]) => new Set(ps.map(p => ((p % 12) + 12) % 12));
  const sa = pcSet(a);
  const sb = pcSet(b);
  if (sa.size !== sb.size) return false;
  for (const pc of sa) if (!sb.has(pc)) return false;
  return true;
}

/**
 * Identify the pitch class of the third and seventh of the chord, using
 * the lowest note as the root.  Returns null for each if the chord has
 * fewer than three notes.
 */
function chordTones(pitches: MidiPitch[]): { third: number | null; seventh: number | null } {
  if (pitches.length < 3) return { third: null, seventh: null };
  const sorted = sortedPitches(pitches);
  const root   = ((sorted[0]! % 12) + 12) % 12;
  const pcs    = sorted.map(p => ((p % 12) + 12) % 12);

  // The third is 3 or 4 semitones above root; the seventh is 10 or 11.
  const third   = pcs.find(pc => [3, 4].includes(((pc - root + 12) % 12))) ?? null;
  const seventh = pcs.find(pc => [10, 11].includes(((pc - root + 12) % 12))) ?? null;
  return { third, seventh };
}

function isOmittable(
  pitch: MidiPitch,
  chord: Chord,
): boolean {
  const pitches = chordPitches(chord);
  const sorted  = sortedPitches(pitches);

  // Melody = highest RH note; bass = lowest LH note.
  if (chord.hand === 'right' && pitch === sorted[sorted.length - 1]) return false;
  if (chord.hand === 'left'  && pitch === sorted[0])                 return false;

  // Third and seventh of the chord are protected.
  const { third, seventh } = chordTones(pitches);
  const pc = ((pitch % 12) + 12) % 12;
  if (third   !== null && pc === third)   return false;
  if (seventh !== null && pc === seventh) return false;

  return true;
}

// ---------------------------------------------------------------------------
// Individual move implementations
// ---------------------------------------------------------------------------

/**
 * Move 1 — Hand-off.
 * Tries to move the note at the extreme (lowest for RH, highest for LH) to
 * the opposite hand.  Returns null if the opposite hand cannot absorb it.
 */
function tryHandOff(
  chord: Chord,
  opposite: Chord | null,
  oppositeReach: HandReach,
  keyboard: KeyboardSize,
): { chord: Chord; opposite: Chord; move: RewriteMove } | null {
  const sorted = sortedPitches(chordPitches(chord));
  if (sorted.length < 2) return null;

  // Pick the extreme note to hand off.
  const candidatePitch =
    chord.hand === 'right'
      ? sorted[0]!                        // lowest RH note → move to LH
      : sorted[sorted.length - 1]!;       // highest LH note → move to RH

  // Find the first note with that pitch (preserves duration correctly).
  const candidateNote = chord.notes.find(n => n.pitch === candidatePitch);
  if (!candidateNote) return null;

  // Build the candidate opposite chord.
  const oppositeNotes: Note[] = [
    ...(opposite?.notes ?? []),
    { ...candidateNote },
  ];
  const oppositeHand: Hand = chord.hand === 'right' ? 'left' : 'right';
  const oppositeChord: Chord = {
    hand: oppositeHand,
    notes: oppositeNotes,
    beatOffset: chord.beatOffset,
  };

  if (!chordFits(oppositeChord, oppositeReach, keyboard)) return null;

  // Remove exactly one instance of the candidate note (by index).
  const idx = chord.notes.findIndex(n => n.pitch === candidatePitch);
  const newNotes = chord.notes.filter((_, i) => i !== idx);
  const newChord: Chord = { ...chord, notes: newNotes };

  const toHand: Hand = oppositeHand;
  return {
    chord: newChord,
    opposite: oppositeChord,
    move: {
      kind: 'hand-off',
      pitch: candidatePitch,
      toHand,
      reason: `Moved to ${toHand} hand to bring chord within reach`,
    },
  };
}

/**
 * Move 2 — Drop doubled octave.
 * Removes one copy of a pitch that appears in two octaves (12 semitones apart).
 * Prefers to drop the copy that is not melody/bass.
 */
function tryDropDouble(chord: Chord): { chord: Chord; move: RewriteMove } | null {
  const sorted = sortedPitches(chordPitches(chord));
  const melody = sorted[sorted.length - 1]!;
  const bass   = sorted[0]!;

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i]!;
    const b = sorted[i + 1]!;
    if (b - a === 12) {
      // Prefer to drop the copy that is not melody or bass.
      // If both are protected (e.g. the interval is exactly one octave and both
      // endpoints are melody and bass), skip this pair — dropping either would
      // violate the preservation invariant.
      const toDrop = (a === bass || a === melody) ? b : a;
      if (toDrop === melody || toDrop === bass) continue;

      // Remove exactly one instance by index.
      const dropIdx = chord.notes.findIndex(n => n.pitch === toDrop);
      const newNotes = chord.notes.filter((_, i) => i !== dropIdx);
      const newChord: Chord = { ...chord, notes: newNotes };
      return {
        chord: newChord,
        move: {
          kind: 'drop-double',
          pitch: toDrop,
          reason: `Removed doubled octave (kept one copy of the note)`,
        },
      };
    }
  }
  return null;
}

/**
 * Move 3 — Roll.
 * Marks the chord as arpeggiated.  Does not remove notes; always succeeds.
 */
function applyRoll(chord: Chord): { chord: Chord; move: RewriteMove } {
  return {
    chord,
    move: { kind: 'roll', reason: 'Arpeggiate (roll) this chord to ease the stretch' },
  };
}

/**
 * Move 4 — Octave shift.
 * Moves an inner note (not melody, not bass) by an octave in the direction
 * that reduces the span.  Melody and bass are never shifted — they are
 * protected by the product brief's melody/bass preservation invariant.
 * Uses index-based note matching to avoid ambiguity when two notes share a pitch.
 */
function tryOctaveShift(
  chord: Chord,
  reach: HandReach,
  keyboard: KeyboardSize,
): { chord: Chord; move: RewriteMove } | null {
  const sorted  = sortedPitches(chordPitches(chord));
  if (sorted.length < 3) return null; // need at least one inner note

  const melody  = sorted[sorted.length - 1]!;
  const bass    = sorted[0]!;

  for (let idx = 0; idx < chord.notes.length; idx++) {
    const note = chord.notes[idx]!;
    // Skip melody and bass — they must be preserved at their original pitch.
    if (note.pitch === melody || note.pitch === bass) continue;

    for (const delta of [-12, +12] as const) {
      const shifted = note.pitch + delta;
      if (shifted < 21 || shifted > 108) continue;
      // Guard: don't create a duplicate pitch.
      const otherPitches = chord.notes.filter((_, i) => i !== idx).map(n => n.pitch);
      if (otherPitches.includes(shifted)) continue;

      const newNotes: Note[] = chord.notes.map((n, i) =>
        i === idx ? { ...n, pitch: shifted } : n,
      );
      const candidate: Chord = { ...chord, notes: newNotes };
      if (chordFits(candidate, reach, keyboard)) {
        return {
          chord: candidate,
          move: {
            kind: 'octave-shift',
            pitch: note.pitch,
            semitones: delta,
            reason: `Moved inner note ${delta > 0 ? 'up' : 'down'} an octave to reduce span`,
          },
        };
      }
    }
  }

  return null;
}

/**
 * Move 5 — Omit.
 * Removes the first omittable note (not melody, bass, third, or seventh).
 * Iterates from the note that contributes least to the harmonic content
 * (innermost, not a chord tone) outward.
 */
function tryOmit(
  chord: Chord,
  reach: HandReach,
  keyboard: KeyboardSize,
): { chord: Chord; move: RewriteMove } | null {
  const sorted = sortedPitches(chordPitches(chord));
  for (const pitch of sorted) {
    if (!isOmittable(pitch, chord)) continue;
    const omitIdx = chord.notes.findIndex(n => n.pitch === pitch);
    const newNotes = chord.notes.filter((_, i) => i !== omitIdx);
    const newChord: Chord = { ...chord, notes: newNotes };
    if (chordFits(newChord, reach, keyboard)) {
      return {
        chord: newChord,
        move: {
          kind: 'omit',
          pitch,
          reason: `Omitted inner note (not melody, bass, third, or seventh) to fit the span`,
        },
      };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Per-chord rewrite
// ---------------------------------------------------------------------------

/**
 * Rewrite one chord so it fits within `reach`, applying moves in order.
 * `opposite` is the simultaneously sounding chord in the other hand (may be null).
 * `oppositeReach` is the other hand's reach (needed for hand-off).
 *
 * Returns a RewrittenChord.  If the chord already fits, moves is empty and
 * rewritten is a copy of original.  If no combination of moves achieves a fit
 * (e.g. even two notes alone exceed reach), the best available reduction is
 * returned and the chord may still not fit — callers should check.
 */
export function rewriteChord(
  chord: Chord,
  reach: HandReach,
  opposite: Chord | null,
  oppositeReach: HandReach,
  keyboard: KeyboardSize,
): RewrittenChord {
  if (chordFits(chord, reach, keyboard)) {
    return { original: chord, rewritten: cloneChord(chord), moves: [] };
  }

  const moves: RewriteMove[] = [];
  let current = cloneChord(chord);
  let currentOpposite = opposite ? cloneChord(opposite) : null;

  // Move 1: hand-off
  if (!chordFits(current, reach, keyboard)) {
    const result = tryHandOff(current, currentOpposite, oppositeReach, keyboard);
    if (result) {
      moves.push(result.move);
      current         = result.chord;
      currentOpposite = result.opposite;
    }
  }

  // Move 2: drop doubled octave
  if (!chordFits(current, reach, keyboard)) {
    const result = tryDropDouble(current);
    if (result) {
      moves.push(result.move);
      current = result.chord;
    }
  }

  // Move 3: roll (annotation only — doesn't change physical width; we continue)
  if (!chordFits(current, reach, keyboard)) {
    const { move } = applyRoll(current);
    moves.push(move);
  }

  // Move 4: octave shift
  if (!chordFits(current, reach, keyboard)) {
    const result = tryOctaveShift(current, reach, keyboard);
    if (result) {
      moves.push(result.move);
      current = result.chord;
    }
  }

  // Move 5: omit (repeat until it fits or we run out of omittable notes)
  while (!chordFits(current, reach, keyboard) && current.notes.length > 1) {
    const result = tryOmit(current, reach, keyboard);
    if (!result) break;
    moves.push(result.move);
    current = result.chord;
  }

  return { original: chord, rewritten: current, moves };
}

// ---------------------------------------------------------------------------
// Score-level rewrite
// ---------------------------------------------------------------------------

/**
 * Rewrite every moment in a score.
 *
 * @param moments      Ordered array of score moments.
 * @param rightReach   Reach limits for the right hand.
 * @param leftReach    Reach limits for the left hand.
 * @param keyboard     Keyboard size.
 */
export function rewriteScore(
  moments: Moment[],
  rightReach: HandReach,
  leftReach: HandReach,
  keyboard: KeyboardSize = 'conventional',
): RewriteResult {
  const rewrittenMoments: RewrittenMoment[] = moments.map(moment => {
    const right = moment.right
      ? rewriteChord(moment.right, rightReach, moment.left, leftReach, keyboard)
      : null;
    const left = moment.left
      ? rewriteChord(moment.left, leftReach, moment.right, rightReach, keyboard)
      : null;

    return { bar: moment.bar, beatOffset: moment.beatOffset, right, left };
  });

  return { moments: rewrittenMoments };
}

// ---------------------------------------------------------------------------
// Utility exports for tests
// ---------------------------------------------------------------------------
export { samePitchClasses, chordTones, isOmittable };
