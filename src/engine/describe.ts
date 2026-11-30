/**
 * Plain-English text for rewrite moves: a full sentence for the app and a
 * short label for the score.
 *
 * No React, no browser APIs.
 */

import type { Hand, MidiPitch, RewriteMove } from './types.ts';

/** How to spell black keys: with sharps (C♯) or flats (D♭). */
export type Spelling = 'sharps' | 'flats';

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

/** Scientific pitch name, middle C = C4: 61 → "C#4" (or "Db4"). */
export function noteName(pitch: MidiPitch, spelling: Spelling = 'sharps'): string {
  const pc = ((pitch % 12) + 12) % 12;
  const names = spelling === 'flats' ? FLAT_NAMES : SHARP_NAMES;
  return `${names[pc]}${Math.floor(pitch / 12) - 1}`;
}

/** Spelling that suits a key signature given as MusicXML `<fifths>`. */
export function spellingForFifths(fifths: number | null): Spelling {
  return fifths !== null && fifths < 0 ? 'flats' : 'sharps';
}

const handName = (hand: Hand): string => (hand === 'right' ? 'right hand' : 'left hand');
const handShort = (hand: Hand): string => (hand === 'right' ? 'R.H.' : 'L.H.');

/** One full sentence explaining the move, for the change list. */
export function moveReason(move: RewriteMove, spelling: Spelling = 'sharps'): string {
  switch (move.kind) {
    case 'hand-off':
      return `The ${handName(move.toHand)} takes ${noteName(move.pitch, spelling)}, since it is free here and can reach it.`;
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
  }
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
  }
}
