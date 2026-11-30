/**
 * Chord rewrite engine.
 *
 * Rewrites only chords that exceed the hand's just-reachable limit, using
 * the five moves in the order the steering file gives (music-engine.md):
 * hand off, drop doubled octave, roll, octave shift, omit. It stops as soon
 * as the chord fits.
 *
 * What a teacher checks, and how the engine follows it:
 * - A note is handed off only to a hand that is free at that moment: it
 *   starts no note there and holds none from earlier.
 * - A doubled note is dropped only when another copy of it still sounds at
 *   that moment, in this hand or in the other hand's chord starting there,
 *   and only when dropping it narrows the chord. That includes a third or
 *   seventh: it is left out only when its pitch class still sounds elsewhere.
 * - A chord is rolled only when it is sustained (every note at least a half
 *   note). A roll ends the rewrite: the rolled chord keeps all its notes.
 *   When no move fits a short chord, its lowest note is taken just before the
 *   beat (a roll with `bassFirst`) so the rest stays on the beat.
 * - An octave shift never takes a note past the other hand, nor past its own
 *   hand's melody or bass.
 * - The third and seventh are those of the harmony at that moment, both hands
 *   and held notes included, not of one hand's notes alone.
 *
 * No React, no browser APIs, no OSMD imports.
 */

import { sortedPitches } from '../reach/geometry.ts';
import { chordFits, shortfallCm } from '../reach/reachModel.ts';
import { absoluteBeats } from './timing.ts';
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
  ScoreTiming,
} from './types.ts';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/**
 * Shortest note, in quarter-note beats, that lets a chord be rolled: a half
 * note. This is a notation rule, not a reach threshold. A sustained chord can
 * be spread from the bottom up without changing the music; a quarter or
 * shorter chord in a march, a repeated-chord passage or a fast figure cannot.
 */
export const ROLL_MIN_BEATS = 2;

/** Lowest and highest keys of an 88-key piano (A0, C8). */
const LOWEST_KEY = 21;
const HIGHEST_KEY = 108;

/** Tolerance when comparing beat positions. */
const BEAT_EPSILON = 1e-6;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const pcOf = (p: MidiPitch): number => ((p % 12) + 12) % 12;
const otherHand = (hand: Hand): Hand => (hand === 'right' ? 'left' : 'right');

function cloneChord(chord: Chord): Chord {
  return { ...chord, notes: chord.notes.map(n => ({ ...n })) };
}

function chordPitches(chord: Chord): MidiPitch[] {
  return chord.notes.map(n => n.pitch);
}

/** True when two pitch arrays contain the same set of pitch classes. */
function samePitchClasses(a: MidiPitch[], b: MidiPitch[]): boolean {
  const pcSet = (ps: MidiPitch[]) => new Set(ps.map(pcOf));
  const sa = pcSet(a);
  const sb = pcSet(b);
  if (sa.size !== sb.size) return false;
  for (const pc of sa) if (!sb.has(pc)) return false;
  return true;
}

/**
 * The note of a chord that the hand must keep where it is: the melody (the
 * highest right-hand note) or the bass (the lowest left-hand note).
 */
function protectedPitch(chord: Chord): MidiPitch | null {
  if (chord.notes.length === 0) return null;
  const sorted = sortedPitches(chordPitches(chord));
  return chord.hand === 'right' ? sorted[sorted.length - 1]! : sorted[0]!;
}

// ---------------------------------------------------------------------------
// Harmony
// ---------------------------------------------------------------------------

/**
 * The root, third and seventh (as pitch classes) of the harmony formed by
 * `pitches`, every note sounding at the moment in both hands.
 *
 * The root is the pitch class with the most of a third (3 or 4 semitones), a
 * fifth (7) and a seventh (10 or 11) above it among the notes; a tie goes to
 * the bass, then to the lowest-sounding pitch class. Returns nulls when fewer than three pitch
 * classes sound, since an interval has no third or seventh of its own.
 */
function chordTones(pitches: MidiPitch[]): { root: number | null; third: number | null; seventh: number | null } {
  // Pitch classes from the bass up, so a tie goes to the lowest-sounding one.
  const pcs = [...new Set(sortedPitches(pitches).map(pcOf))];
  if (pcs.length < 3) return { root: null, third: null, seventh: null };
  const has = (root: number, intervals: number[]) =>
    pcs.find(pc => intervals.includes((pc - root + 12) % 12)) ?? null;
  const score = (root: number) =>
    (has(root, [3, 4]) !== null ? 1 : 0) + (has(root, [7]) !== null ? 1 : 0) + (has(root, [10, 11]) !== null ? 1 : 0);

  const bass = pcOf(Math.min(...pitches));
  let root = bass;
  let best = score(bass);
  for (const pc of pcs) {
    const s = score(pc);
    if (s > best) {
      best = s;
      root = pc;
    }
  }
  return { root, third: has(root, [3, 4]), seventh: has(root, [10, 11]) };
}

/**
 * True when the engine may leave out `pitch` from `chord`: it is not the
 * melody or bass, and its pitch class is not the third or seventh of the
 * harmony. `sounding` is every note sounding at the moment (both hands, held
 * notes included); it defaults to the chord's own notes.
 */
function isOmittable(pitch: MidiPitch, chord: Chord, sounding: MidiPitch[] = chordPitches(chord)): boolean {
  if (pitch === protectedPitch(chord)) return false;
  const { third, seventh } = chordTones(sounding);
  const pc = pcOf(pitch);
  return pc !== third && pc !== seventh;
}

// ---------------------------------------------------------------------------
// Context at a moment
// ---------------------------------------------------------------------------

/** What else is sounding when a chord starts. */
export type MomentContext = {
  /** Notes of the other hand that started earlier and are still held. */
  otherHeld: MidiPitch[];
  /** Notes of this hand that started earlier and are still held. */
  ownHeld: MidiPitch[];
  /**
   * What the other hand plays later, as written: for each later moment where
   * it starts notes, the beats from now and every note it is sounding then.
   * A note handed to that hand must still fit with these while it is held.
   */
  otherLater: { after: number; pitches: MidiPitch[] }[];
  /**
   * Notes either hand strikes later while this chord still sounds, as
   * written: for each later moment, the beats from now and the pitches that
   * start there. An octave shift must not land on a key that is struck again
   * while the shifted note is held.
   */
  laterStarts?: { after: number; pitches: MidiPitch[] }[];
};

const NO_CONTEXT: MomentContext = { otherHeld: [], ownHeld: [], otherLater: [] };

type Situation = {
  hand: Hand;
  reach: HandReach;
  keyboard: KeyboardSize;
  /** The other hand's chord starting at this moment, as written. */
  opposite: Chord | null;
  oppositeReach: HandReach;
  context: MomentContext;
};

/** Every pitch sounding at the moment, in both hands, held notes included. */
function soundingPitches(chord: Chord, s: Situation): MidiPitch[] {
  return [
    ...chordPitches(chord),
    ...(s.opposite ? chordPitches(s.opposite) : []),
    ...s.context.otherHeld,
    ...s.context.ownHeld,
  ];
}

/** The other hand is free: it starts nothing at this moment and holds nothing. */
function otherHandFree(s: Situation): boolean {
  return (!s.opposite || s.opposite.notes.length === 0) && s.context.otherHeld.length === 0;
}

/**
 * Pitch classes that stay sounding at this moment whatever the other hand's
 * rewrite does. When the other hand's chord already fits its reach, the
 * engine leaves it as written, so every one of its notes stays. Otherwise
 * only its melody or bass note is certain, since the engine never moves that.
 * (A copy in the other hand counts only when it is certain to stay, so two
 * hands can never each drop their copy because of the other.)
 */
function oppositeKeeps(s: Situation): Set<number> {
  if (!s.opposite || s.opposite.notes.length === 0) return new Set();
  if (chordFits(s.opposite, s.oppositeReach, s.keyboard)) return new Set(chordPitches(s.opposite).map(pcOf));
  const kept = protectedPitch(s.opposite);
  return new Set(kept === null ? [] : [pcOf(kept)]);
}

/**
 * The register boundary set by the other hand: a right-hand note may not go
 * down to or below the left hand's highest sounding note, a left-hand note
 * may not go up to or above the right hand's lowest.
 */
function crossesOtherHand(pitch: MidiPitch, s: Situation): boolean {
  const other = [...(s.opposite ? chordPitches(s.opposite) : []), ...s.context.otherHeld];
  if (other.length === 0) return false;
  return s.hand === 'right' ? pitch <= Math.max(...other) : pitch >= Math.min(...other);
}

// ---------------------------------------------------------------------------
// Moves
// ---------------------------------------------------------------------------

/** Index of the first note with this pitch (moves name a pitch; the first match is the one acted on). */
const indexOfPitch = (chord: Chord, pitch: MidiPitch) => chord.notes.findIndex(n => n.pitch === pitch);

function withoutIndex(chord: Chord, idx: number): Chord {
  return { ...chord, notes: chord.notes.filter((_, i) => i !== idx) };
}

/**
 * Move 1 — Hand off.
 * Moves the note at the inner edge (lowest right-hand note, highest left-hand
 * note) to the other hand, when that hand is free at this moment (starts and
 * holds nothing) and can reach the note together with everything it plays
 * while it holds it. Repeats while the chord is still too wide, never
 * handing off the melody or bass.
 */
function handOff(chord: Chord, s: Situation): { chord: Chord; received: Note[]; moves: RewriteMove[] } {
  const moves: RewriteMove[] = [];
  const received: Note[] = [];
  let current = chord;
  if (!otherHandFree(s)) return { chord, received, moves };

  const toHand = otherHand(s.hand);
  while (!chordFits(current, s.reach, s.keyboard) && current.notes.length > 1) {
    const sorted = sortedPitches(chordPitches(current));
    const pitch = s.hand === 'right' ? sorted[0]! : sorted[sorted.length - 1]!;
    const idx = indexOfPitch(current, pitch);
    const note = current.notes[idx]!;
    const receiving: Chord = { hand: toHand, beatOffset: chord.beatOffset, notes: [...received, note] };
    if (!chordFits(receiving, s.oppositeReach, s.keyboard)) break;
    // While the other hand holds the note, it must still reach what it plays next.
    const laterFits = s.context.otherLater.every(later => {
      const stillHeld = receiving.notes.filter(n => n.durationBeats > later.after + BEAT_EPSILON).map(n => n.pitch);
      if (stillHeld.length === 0) return true;
      const pitches = [...stillHeld, ...later.pitches];
      return chordFits({ hand: toHand, beatOffset: 0, notes: pitches.map(pitch => ({ pitch, durationBeats: 0 })) }, s.oppositeReach, s.keyboard);
    });
    if (!laterFits) break;
    received.push({ ...note });
    current = withoutIndex(current, idx);
    moves.push({
      kind: 'hand-off',
      pitch,
      toHand,
      reason: `Moved to ${toHand} hand, which is free here, to bring chord within reach`,
    });
  }
  return { chord: current, received, moves };
}

/**
 * True when another copy of `pitch` (same pitch class, another octave) still
 * sounds at this moment without the note at `idx`.
 */
function doubledElsewhere(chord: Chord, idx: number, s: Situation): boolean {
  const pitch = chord.notes[idx]!.pitch;
  const pc = pcOf(pitch);
  const inChord = chord.notes.some((n, i) => i !== idx && n.pitch !== pitch && pcOf(n.pitch) === pc);
  return inChord || oppositeKeeps(s).has(pc);
}

/**
 * Move 2 — Drop doubled octave.
 * Removes an outer note of the chord (the lowest or highest, the only ones
 * whose removal narrows it) when another copy of it sounds an octave or more
 * away. The melody and bass are never dropped. Repeats while the chord is
 * still too wide; prefers the drop that makes it fit, then the one that
 * narrows it most.
 */
function dropDoubles(chord: Chord, s: Situation): { chord: Chord; moves: RewriteMove[] } {
  const moves: RewriteMove[] = [];
  let current = chord;
  while (!chordFits(current, s.reach, s.keyboard) && current.notes.length > 1) {
    const sorted = sortedPitches(chordPitches(current));
    const edges = [...new Set([sorted[0]!, sorted[sorted.length - 1]!])];
    const keep = protectedPitch(current);
    let best: { chord: Chord; pitch: MidiPitch; shortfall: number } | null = null;
    for (const pitch of edges) {
      if (pitch === keep) continue;
      const idx = indexOfPitch(current, pitch);
      if (!doubledElsewhere(current, idx, s)) continue;
      const next = withoutIndex(current, idx);
      const shortfall = shortfallCm(chordPitches(next), s.reach, s.keyboard);
      if (!best || shortfall < best.shortfall) best = { chord: next, pitch, shortfall };
    }
    if (!best) break;
    current = best.chord;
    moves.push({
      kind: 'drop-double',
      pitch: best.pitch,
      reason: 'Removed doubled octave (kept one copy of the note)',
    });
  }
  return { chord: current, moves };
}

/** Move 3 — Roll. Allowed only on a sustained chord: every note lasts at least a half note. */
function canRoll(chord: Chord): boolean {
  return chord.notes.length > 1 && chord.notes.every(n => n.durationBeats >= ROLL_MIN_BEATS - BEAT_EPSILON);
}

const rollMove = (reason: string): RewriteMove => ({ kind: 'roll', reason });

/**
 * Last resort for a chord that is not sustained: take the lowest note just
 * before the beat, held by the pedal, and play the rest together on the beat.
 * A full roll would break a march or repeated-chord texture; this keeps the
 * upper notes on the beat. Used only when the chord without its lowest note
 * fits, after dropping doubled octaves from it if needed.
 */
function bassFirst(chord: Chord, s: Situation): { chord: Chord; moves: RewriteMove[] } | null {
  if (chord.notes.length < 3) return null;
  const bass = Math.min(...chordPitches(chord));
  const bassIdx = indexOfPitch(chord, bass);
  const upper = dropDoubles(withoutIndex(chord, bassIdx), s);
  if (!chordFits(upper.chord, s.reach, s.keyboard)) return null;
  return {
    chord: { ...chord, notes: [{ ...chord.notes[bassIdx]! }, ...upper.chord.notes.map(n => ({ ...n }))] },
    moves: [
      ...upper.moves,
      {
        kind: 'roll',
        bassFirst: bass,
        reason: 'No other move fits this short chord; take the lowest note just before the beat with the pedal',
      },
    ],
  };
}

/** One option for one note in the octave-shift and omit search. */
type Choice = { kind: 'keep' } | { kind: 'shift'; semitones: number } | { kind: 'remove' };

/**
 * Moves 4 and 5 — Octave shift, then omit.
 *
 * Searches every combination of shifting notes by an octave and leaving
 * notes out, and keeps the one that fits with, in this order: the fewest
 * pitch classes lost from the moment, the fewest notes left out, the fewest
 * notes shifted. So a fit by octave shifts alone is always preferred, and a
 * note is left out only when shifting cannot do it.
 *
 * The melody and bass never move. A shifted note stays on the keyboard,
 * does not land on a pitch the chord already has or that is already sounding,
 * is not struck again by either hand while it is held, stays below the melody
 * (right hand) or above the bass (left hand), and does not cross the other
 * hand. A note left out is never the third or seventh of the harmony;
 * leaving out a note whose pitch class still sounds is recorded as
 * drop-double, otherwise as omit.
 */
function shiftOrOmit(chord: Chord, s: Situation): { chord: Chord; moves: RewriteMove[] } | null {
  const keep = protectedPitch(chord);
  const sounding = soundingPitches(chord, s);
  const original = new Set(chordPitches(chord));
  const keepIdx = keep === null ? -1 : indexOfPitch(chord, keep);
  const candidates = chord.notes.map((n, i) => ({ note: n, idx: i })).filter(c => c.idx !== keepIdx);
  const { third, seventh } = chordTones(sounding);

  const alreadySounding = new Set([
    ...(s.opposite ? chordPitches(s.opposite) : []),
    ...s.context.otherHeld,
    ...s.context.ownHeld,
  ]);
  // A key struck again while the shifted note still sounds would cut it off or double it.
  const struckWhileHeld = (to: MidiPitch, duration: number): boolean =>
    (s.context.laterStarts ?? []).some(l => l.after < duration - BEAT_EPSILON && l.pitches.includes(to));

  const optionsFor = (pitch: MidiPitch, idx: number): Choice[] => {
    const options: Choice[] = [{ kind: 'keep' }];
    const duration = chord.notes[idx]!.durationBeats;
    for (const semitones of [-12, 12]) {
      const to = pitch + semitones;
      if (to < LOWEST_KEY || to > HIGHEST_KEY || original.has(to) || crossesOtherHand(to, s)) continue;
      if (alreadySounding.has(to) || struckWhileHeld(to, duration)) continue;
      // Stay inside the hand's own outer voices: below the melody, above the bass.
      if (keep !== null && (s.hand === 'right' ? to >= keep : to <= keep)) continue;
      options.push({ kind: 'shift', semitones });
    }
    if (isOmittable(pitch, chord, sounding) || doubledElsewhere(chord, idx, s)) options.push({ kind: 'remove' });
    return options;
  };
  const options = candidates.map(c => optionsFor(c.note.pitch, c.idx));

  type Cost = [lost: number, removed: number, shifted: number];
  const better = (a: Cost, b: Cost) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  let best: { cost: Cost; choices: Choice[] } | null = null;

  const build = (choices: Choice[]): Chord => {
    const notes: Note[] = [];
    chord.notes.forEach((n, i) => {
      const k = candidates.findIndex(c => c.idx === i);
      const choice = k === -1 ? { kind: 'keep' as const } : choices[k]!;
      if (choice.kind === 'remove') return;
      notes.push(choice.kind === 'shift' ? { ...n, pitch: n.pitch + choice.semitones } : { ...n });
    });
    return { ...chord, notes };
  };

  const costOf = (choices: Choice[], result: Chord): Cost => {
    const remainingPcs = new Set([...chordPitches(result), ...oppositeKeeps(s)].map(pcOf));
    let lost = 0;
    let removed = 0;
    let shifted = 0;
    choices.forEach((c, k) => {
      if (c.kind === 'shift') shifted++;
      if (c.kind === 'remove') {
        removed++;
        if (!remainingPcs.has(pcOf(candidates[k]!.note.pitch))) lost++;
      }
    });
    return [lost, removed, shifted];
  };

  // A third or seventh may lose a copy, but must still sound.
  const losesChordTone = (choices: Choice[], result: Chord): boolean => {
    const remainingPcs = new Set([...chordPitches(result), ...oppositeKeeps(s)].map(pcOf));
    return choices.some((c, k) => {
      if (c.kind !== 'remove') return false;
      const pc = pcOf(candidates[k]!.note.pitch);
      return (pc === third || pc === seventh) && !remainingPcs.has(pc);
    });
  };

  // Depth-first over the choices, pruning by a lower bound on the cost.
  const choices: Choice[] = [];
  const visit = (k: number, removed: number, shifted: number) => {
    if (best && better([0, removed, shifted], best.cost) >= 0) return;
    if (k === candidates.length) {
      const result = build(choices);
      if (result.notes.length === 0 || !chordFits(result, s.reach, s.keyboard)) return;
      if (losesChordTone(choices, result)) return;
      const cost = costOf(choices, result);
      if (!best || better(cost, best.cost) < 0) best = { cost, choices: [...choices] };
      return;
    }
    for (const option of options[k]!) {
      choices.push(option);
      visit(k + 1, removed + (option.kind === 'remove' ? 1 : 0), shifted + (option.kind === 'shift' ? 1 : 0));
      choices.pop();
    }
  };
  // The full search is small for real chords (a hand rarely has more than six notes).
  if (candidates.length <= 8) visit(0, 0, 0);
  const found = best as { cost: Cost; choices: Choice[] } | null;
  if (!found) return null;

  const result = build(found.choices);
  const remainingPcs = new Set([...chordPitches(result), ...oppositeKeeps(s)].map(pcOf));
  const moves: RewriteMove[] = [];
  found.choices.forEach((c, k) => {
    if (c.kind !== 'shift') return;
    const pitch = candidates[k]!.note.pitch;
    moves.push({
      kind: 'octave-shift',
      pitch,
      semitones: c.semitones,
      reason: `Moved inner note ${c.semitones > 0 ? 'up' : 'down'} an octave to reduce span`,
    });
  });
  found.choices.forEach((c, k) => {
    if (c.kind !== 'remove') return;
    const pitch = candidates[k]!.note.pitch;
    moves.push(
      remainingPcs.has(pcOf(pitch))
        ? { kind: 'drop-double', pitch, reason: 'Removed doubled octave (kept one copy of the note)' }
        : { kind: 'omit', pitch, reason: 'Omitted inner note (not melody, bass, third, or seventh) to fit the span' },
    );
  });
  return { chord: result, moves };
}

// ---------------------------------------------------------------------------
// Per-chord rewrite
// ---------------------------------------------------------------------------

/** A rewritten chord with the notes it handed to the other hand. */
type ChordRewrite = RewrittenChord & { received: Note[] };

function rewriteInSituation(chord: Chord, s0: Situation): ChordRewrite {
  if (chordFits(chord, s0.reach, s0.keyboard)) {
    return { original: chord, rewritten: cloneChord(chord), moves: [], received: [] };
  }

  const moves: RewriteMove[] = [];
  let current = cloneChord(chord);
  const done = (): ChordRewrite => ({ original: chord, rewritten: current, moves, received });

  // Move 1: hand off.
  const off = handOff(current, s0);
  const received = off.received;
  moves.push(...off.moves);
  current = off.chord;
  if (chordFits(current, s0.reach, s0.keyboard)) return done();

  // From here on, the notes handed off sound in the other hand.
  const s: Situation = received.length === 0 ? s0 : {
    ...s0,
    opposite: {
      hand: otherHand(s0.hand),
      beatOffset: chord.beatOffset,
      notes: [...(s0.opposite?.notes ?? []), ...received].map(n => ({ ...n })),
    },
  };

  // Move 2: drop doubled octave.
  const dropped = dropDoubles(current, s);
  moves.push(...dropped.moves);
  current = dropped.chord;
  if (chordFits(current, s.reach, s.keyboard)) return done();

  // Move 3: roll, on a sustained chord. All notes stay; the hand moves across the chord.
  if (canRoll(current)) {
    moves.push(rollMove('Arpeggiate (roll) this sustained chord to ease the stretch'));
    return done();
  }

  // Moves 4 and 5: octave shift, then omit. The search starts again from the
  // chord before any doubled octave was dropped, so that it decides every
  // removal at once: a drop justified by a copy that the search then removes
  // would lose the note altogether.
  const fitted = shiftOrOmit(off.chord, s);
  if (fitted) {
    moves.splice(off.moves.length);
    moves.push(...fitted.moves);
    current = fitted.chord;
    return done();
  }

  // Nothing fits without giving up the melody, the bass, the third or the
  // seventh. The chord is short (a sustained one was rolled above), so take
  // its lowest note early if the rest then fits; otherwise roll it, keeping
  // every note.
  const spread = bassFirst(current, s);
  if (spread) {
    moves.push(...spread.moves);
    current = spread.chord;
    return done();
  }
  moves.push(rollMove('No other move fits this chord without losing the melody, bass, third or seventh; roll it'));
  return done();
}

/**
 * Rewrite one chord so it fits within `reach`, applying moves in order.
 * `opposite` is the chord the other hand starts at the same moment (may be
 * null) and `oppositeReach` that hand's reach. `context` lists the notes
 * still held from earlier in either hand; without it nothing is held.
 *
 * Returns a RewrittenChord. If the chord already fits, moves is empty and
 * rewritten is a copy of original. A rolled chord may still be wider than the
 * hand: rolling is how it is played.
 */
export function rewriteChord(
  chord: Chord,
  reach: HandReach,
  opposite: Chord | null,
  oppositeReach: HandReach,
  keyboard: KeyboardSize,
  context: MomentContext = NO_CONTEXT,
): RewrittenChord {
  const { received: _received, ...rewritten } = rewriteInSituation(chord, {
    hand: chord.hand,
    reach,
    keyboard,
    opposite,
    oppositeReach,
    context,
  });
  return rewritten;
}

// ---------------------------------------------------------------------------
// Score-level rewrite
// ---------------------------------------------------------------------------

type Sounding = { pitch: MidiPitch; end: number };

/**
 * Rewrite every moment in a score.
 *
 * Works through the score in order and keeps track of the notes each hand is
 * still holding, as rewritten (a note handed to the left hand is held by the
 * left hand). A hand that holds a note is not free for a hand-off.
 *
 * @param moments      Ordered array of score moments.
 * @param rightReach   Reach limits for the right hand.
 * @param leftReach    Reach limits for the left hand.
 * @param keyboard     Keyboard size.
 * @param timing       Bar lengths, so notes held across a bar line are seen.
 *                     Without it every bar is taken as 4/4.
 */
export function rewriteScore(
  moments: Moment[],
  rightReach: HandReach,
  leftReach: HandReach,
  keyboard: KeyboardSize = 'conventional',
  timing?: ScoreTiming,
): RewriteResult {
  const beats = absoluteBeats(moments, timing);
  // What each hand plays at each moment, as written, for the hand-off check.
  const written = (hand: Hand, i: number): MidiPitch[] => {
    const out: MidiPitch[] = [];
    for (let j = 0; j <= i; j++) {
      for (const n of moments[j]![hand]?.notes ?? []) {
        if (j === i || beats[j]! + n.durationBeats > beats[i]! + BEAT_EPSILON) out.push(n.pitch);
      }
    }
    return out;
  };
  /** Later moments where `hand` starts notes, up to `horizon` beats after moment i. */
  const laterOf = (hand: Hand, i: number, horizon: number) => {
    const out: { after: number; pitches: MidiPitch[] }[] = [];
    for (let j = i + 1; j < moments.length && beats[j]! - beats[i]! < horizon - BEAT_EPSILON; j++) {
      if ((moments[j]![hand]?.notes.length ?? 0) > 0) out.push({ after: beats[j]! - beats[i]!, pitches: written(hand, j) });
    }
    return out;
  };
  /** Later moments up to `horizon` beats after moment i, with the pitches either hand starts there. */
  const startsAfter = (i: number, horizon: number) => {
    const out: { after: number; pitches: MidiPitch[] }[] = [];
    for (let j = i + 1; j < moments.length && beats[j]! - beats[i]! < horizon - BEAT_EPSILON; j++) {
      const pitches = [...(moments[j]!.right?.notes ?? []), ...(moments[j]!.left?.notes ?? [])].map(n => n.pitch);
      if (pitches.length > 0) out.push({ after: beats[j]! - beats[i]!, pitches });
    }
    return out;
  };
  const held: Record<Hand, Sounding[]> = { right: [], left: [] };
  const reachOf: Record<Hand, HandReach> = { right: rightReach, left: leftReach };

  const rewrittenMoments: RewrittenMoment[] = moments.map((moment, i) => {
    const now = beats[i]!;
    for (const hand of ['right', 'left'] as const) {
      held[hand] = held[hand].filter(n => n.end > now + BEAT_EPSILON);
    }
    const heldPitches = (hand: Hand) => held[hand].map(n => n.pitch);

    const rewriteHand = (hand: Hand): ChordRewrite | null => {
      const chord = moment[hand];
      if (!chord) return null;
      const other = otherHand(hand);
      return rewriteInSituation(chord, {
        hand,
        reach: reachOf[hand],
        keyboard,
        opposite: moment[other],
        oppositeReach: reachOf[other],
        context: {
          otherHeld: heldPitches(other),
          ownHeld: heldPitches(hand),
          otherLater: laterOf(other, i, Math.max(0, ...chord.notes.map(n => n.durationBeats))),
          laterStarts: startsAfter(i, Math.max(0, ...chord.notes.map(n => n.durationBeats))),
        },
      });
    };
    const right = rewriteHand('right');
    const left = rewriteHand('left');

    const start = (hand: Hand, notes: Note[]) => {
      for (const n of notes) held[hand].push({ pitch: n.pitch, end: now + n.durationBeats });
    };
    start('right', [...(right?.rewritten.notes ?? []), ...(left?.received ?? [])]);
    start('left', [...(left?.rewritten.notes ?? []), ...(right?.received ?? [])]);

    const strip = (c: ChordRewrite | null): RewrittenChord | null => {
      if (!c) return null;
      const { received: _received, ...rest } = c;
      return rest;
    };
    return { bar: moment.bar, beatOffset: moment.beatOffset, right: strip(right), left: strip(left) };
  });

  return { moments: rewrittenMoments };
}

// ---------------------------------------------------------------------------
// Utility exports for tests
// ---------------------------------------------------------------------------
export { samePitchClasses, chordTones, isOmittable };
