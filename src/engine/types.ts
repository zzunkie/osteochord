/**
 * Shared data types for the reach model and rewrite engine.
 * No React, no browser APIs, no OSMD imports allowed in this file.
 */

/** MIDI pitch number: 60 = middle C (C4). */
export type MidiPitch = number;

/** Which hand a note or chord belongs to. */
export type Hand = 'right' | 'left';

/** Keyboard size presets. */
export type KeyboardSize = 'conventional' | 'DS6.0' | 'DS5.5';

/** A single note within a chord. */
export type Note = {
  /** MIDI pitch number. */
  pitch: MidiPitch;
  /** Duration in quarter-note beats (e.g. 1 = quarter, 0.5 = eighth). */
  durationBeats: number;
};

/** A chord: simultaneous notes in one hand at one moment. */
export type Chord = {
  hand: Hand;
  notes: Note[];
  /** Beat position within the measure (0-indexed). */
  beatOffset: number;
};

/** A moment in a score: simultaneous left and right hand chords. */
export type Moment = {
  /** Bar number (1-indexed). */
  bar: number;
  beatOffset: number;
  right: Chord | null;
  left: Chord | null;
};

/** Whether a chord is within comfortable reach, reachable with strain, or unreachable. */
export type ReachStatus = 'comfortable' | 'strain' | 'unreachable';

/** The two reach limits computed for one hand. */
export type HandReach = {
  /** Widest physical span in cm the user can cover, outer-edge, with strain. */
  justReachableCm: number;
  /** Widest span reachable without tension. */
  comfortableCm: number;
};

// ---------------------------------------------------------------------------
// Rewrite engine types
// ---------------------------------------------------------------------------

/** Specific rewrite operations the engine may apply to a chord. */
export type RewriteMove =
  | { kind: 'hand-off'; pitch: MidiPitch; toHand: Hand; reason: string }
  | { kind: 'drop-double'; pitch: MidiPitch; reason: string }
  | { kind: 'roll'; reason: string }
  | { kind: 'octave-shift'; pitch: MidiPitch; semitones: number; reason: string }
  | { kind: 'omit'; pitch: MidiPitch; reason: string };

/** The rewritten form of one chord, with an audit trail. */
export type RewrittenChord = {
  original: Chord;
  rewritten: Chord;
  /** Moves applied, in order. Empty when the chord already fit. */
  moves: RewriteMove[];
};

/** Full result of running the rewrite engine over a score. */
export type RewriteResult = {
  moments: RewrittenMoment[];
};

export type RewrittenMoment = {
  bar: number;
  beatOffset: number;
  right: RewrittenChord | null;
  left: RewrittenChord | null;
};
