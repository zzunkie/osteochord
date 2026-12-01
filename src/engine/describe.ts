/**
 * Plain-English text for rewrite moves: a full sentence for the app and a
 * short label for the score.
 *
 * No React, no browser APIs.
 */

import type { Hand, MidiPitch, RewriteMove, ScoreTiming } from './types.ts';

/** How to spell black keys: with sharps (C♯) or flats (D♭). */
export type Spelling = 'sharps' | 'flats';

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] as const;

/**
 * Scientific pitch name with the sharp and flat signs, middle C = C4:
 * 61 → "C♯4" (or "D♭4"). Text meant for plain-ASCII files goes through
 * {@link asciiAccidentals}.
 */
export function noteName(pitch: MidiPitch, spelling: Spelling = 'sharps'): string {
  const pc = ((pitch % 12) + 12) % 12;
  const names = spelling === 'flats' ? FLAT_NAMES : SHARP_NAMES;
  return `${names[pc]}${Math.floor(pitch / 12) - 1}`;
}

/** The same text with "#" and "b" in place of the sharp and flat signs: "A♭2" → "Ab2". */
export function asciiAccidentals(text: string): string {
  return text.replace(/♯/g, '#').replace(/♭/g, 'b');
}

/** Spelling that suits a key signature given as MusicXML `<fifths>`. */
export function spellingForFifths(fifths: number | null): Spelling {
  return fifths !== null && fifths < 0 ? 'flats' : 'sharps';
}

/**
 * Whether `bar` is the pickup: the bar numbered 0, or a first bar that is
 * shorter than the one after it (a Rachmaninoff-style pickup numbered 1).
 */
export function isPickupBar(bar: number, timing?: ScoreTiming): boolean {
  if (bar === 0) return true;
  const [first, second] = timing?.bars ?? [];
  return first !== undefined && second !== undefined && first.bar === bar && first.beats < second.beats - 1e-6;
}

/** How the screen names a bar: "bar 3", or "pickup" for the pickup bar. */
export function barName(bar: number, timing?: ScoreTiming): string {
  return isPickupBar(bar, timing) ? 'pickup' : `bar ${bar}`;
}

/** {@link barName} to begin a sentence or a list entry: "Bar 3", "Pickup". */
export function barNameCapital(bar: number, timing?: ScoreTiming): string {
  const name = barName(bar, timing);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

/** "A3", "A3 and F♯3", "A3, C4 and E4". */
function nameList(pitches: MidiPitch[], spelling: Spelling): string {
  const names = [...new Set(pitches)].sort((a, b) => a - b).map(p => noteName(p, spelling));
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

type HandOffMove = Extract<RewriteMove, { kind: 'hand-off' }>;

/**
 * The sentence under the hand for the hand-offs of one chord, from either
 * hand's side: "The left hand takes A3, so the right hand can keep holding D5,
 * the melody." Hand-offs with the same reason are named together.
 */
export function handOffCaption(moves: RewriteMove[], spelling: Spelling = 'sharps'): string {
  const groups = new Map<string, HandOffMove[]>();
  for (const m of moves) {
    if (m.kind !== 'hand-off') continue;
    const key = `${m.toHand}|${m.underHeld ?? ''}`;
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  return [...groups.values()]
    .map(group => {
      const first = group[0]!;
      const names = nameList(group.map(m => m.pitch), spelling);
      return first.underHeld !== undefined
        ? `The ${handName(first.toHand)} takes ${names}, so the ${handName(otherHandOf(first.toHand))} can keep holding ${noteName(first.underHeld, spelling)}, the melody.`
        : `The ${handName(first.toHand)} takes ${names}, since it is free here and can reach it.`;
    })
    .join(' ');
}

const handName = (hand: Hand): string => (hand === 'right' ? 'right hand' : 'left hand');
const handShort = (hand: Hand): string => (hand === 'right' ? 'R.H.' : 'L.H.');
const otherHandOf = (hand: Hand): Hand => (hand === 'right' ? 'left' : 'right');

/** One full sentence explaining the move, for the change list. */
export function moveReason(move: RewriteMove, spelling: Spelling = 'sharps'): string {
  switch (move.kind) {
    case 'hand-off':
      return move.underHeld !== undefined
        ? `The ${handName(move.toHand)} takes ${noteName(move.pitch, spelling)}, so the ${handName(otherHandOf(move.toHand))} can keep holding ${noteName(move.underHeld, spelling)}, the melody.`
        : `The ${handName(move.toHand)} takes ${noteName(move.pitch, spelling)}, since it is free here and can reach it.`;
    case 'drop-double':
      return `Left out ${noteName(move.pitch, spelling)}, which doubles another note an octave away. That note still sounds.`;
    case 'roll':
      return move.bassFirst !== undefined
        ? `Take ${noteName(move.bassFirst, spelling)} just before the beat and hold it with the pedal, then play the rest of the chord on the beat.`
        : 'Roll the chord from the bottom up, so the hand can move across it instead of stretching.';
    case 'octave-shift': {
      const to = move.pitch + move.semitones;
      const dir = move.semitones > 0 ? 'up' : 'down';
      return `Moved ${noteName(move.pitch, spelling)} ${dir} an octave to ${noteName(to, spelling)} to narrow the chord.`;
    }
    case 'omit':
      return `Left out ${noteName(move.pitch, spelling)}. It is not the melody, the bass, the third or the seventh.`;
    case 'release-held':
      return releaseSentence(move, spelling);
  }
}

/** The beat as a person counts it: 1 for the first beat of the bar. */
export function beatNumber(beatOffset: number): number {
  return Math.round((beatOffset + 1) * 100) / 100;
}

type ReleaseMove = Extract<RewriteMove, { kind: 'release-held' }>;

/** "Release C3 on beat 2 and hold it with the pedal." */
function releaseSentence(move: ReleaseMove, spelling: Spelling): string {
  const who = move.hand ? ` in the ${handName(move.hand)}` : '';
  return `Release ${noteName(move.pitch, spelling)}${who} on beat ${beatNumber(move.atBeatOffset)} and hold it with the pedal.`;
}

/** The caption under the hand for a chord that lets go of held notes to the pedal. */
export function releaseCaption(moves: RewriteMove[], spelling: Spelling = 'sharps'): string {
  const sentences = moves.filter((m): m is ReleaseMove => m.kind === 'release-held').map(m => releaseSentence(m, spelling));
  return `${sentences.join(' ')} Your fingers then only cover the new notes.`;
}

/** Words for a problem chord that is wide only because of a note the hand is still holding. */
export function heldNoteText(held: MidiPitch[], spelling: Spelling = 'sharps'): string {
  const names = [...new Set(held)].sort((a, b) => a - b).map(p => noteName(p, spelling));
  if (names.length === 0) return '';
  return names.length === 1 ? `while ${names[0]} is still held` : `while ${names.join(' and ')} are still held`;
}

/** The caption under the hand for a chord whose lowest note is taken just before the beat. */
export function earlyNoteCaption(pitch: MidiPitch, spelling: Spelling = 'sharps'): string {
  return `Lowest note early: take ${noteName(pitch, spelling)} just before the beat and hold it with the pedal, then play the rest of the chord together on the beat.`;
}

/** A few words for the score, such as "roll" or "L.H. takes E4". */
export function moveLabel(move: RewriteMove, spelling: Spelling = 'sharps'): string {
  switch (move.kind) {
    case 'hand-off':
      return `${handShort(move.toHand)} takes ${noteName(move.pitch, spelling)}`;
    case 'drop-double':
      return `drop ${noteName(move.pitch, spelling)}`;
    case 'roll':
      return move.bassFirst !== undefined ? `${noteName(move.bassFirst, spelling)} early` : 'roll';
    case 'octave-shift':
      return `${noteName(move.pitch, spelling)} octave ${move.semitones > 0 ? 'up' : 'down'}`;
    case 'omit':
      return `omit ${noteName(move.pitch, spelling)}`;
    case 'release-held':
      return move.hand
        ? `${handShort(move.hand)} releases ${noteName(move.pitch, spelling)} to pedal`
        : `release ${noteName(move.pitch, spelling)} to pedal`;
  }
}
