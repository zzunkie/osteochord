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
  /**
   * The score marks the note staccato. The finger lets go of it after half its
   * written length, so the hand is not holding it for the whole duration.
   */
  staccato?: boolean;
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
  /**
   * Bar number as the score prints it. Usually 1-indexed. A pickup bar keeps
   * its printed number, so it may be 0 (Brahms sample) or 1 (Rachmaninoff).
   */
  bar: number;
  beatOffset: number;
  right: Chord | null;
  left: Chord | null;
};

/** Whether a chord is within comfortable reach, reachable with strain, or unreachable. */
export type ReachStatus = 'comfortable' | 'strain' | 'unreachable';

/** The two reach limits computed for one hand. */
export type HandReach = {
  /** Widest physical span in cm the user can cover, outer-edge, with strain. The user's 1-5 span. */
  justReachableCm: number;
  /**
   * The span available for comfortable playing: also the user's 1-5 span. It is
   * compared with `comfortableSpanCm`, whose allowance holds the study's 19.3 cm
   * comfortable octave, so it must not be capped again.
   */
  comfortableCm: number;
};

// ---------------------------------------------------------------------------
// Rewrite engine types
// ---------------------------------------------------------------------------

/** Specific rewrite operations the engine may apply to a chord. */
export type RewriteMove =
  /**
   * Move the note to the other hand. With `underHeld`, the note is struck
   * while this hand holds `underHeld` above it, the melody, which a teacher
   * never lets go of to the pedal; the other hand plays the note instead.
   */
  | { kind: 'hand-off'; pitch: MidiPitch; toHand: Hand; reason: string; underHeld?: MidiPitch }
  | { kind: 'drop-double'; pitch: MidiPitch; reason: string }
  /**
   * Arpeggiate. With `bassFirst`, only that lowest note is taken just before
   * the beat (held by the pedal) and the rest of the chord sounds together.
   */
  | { kind: 'roll'; reason: string; bassFirst?: MidiPitch }
  | { kind: 'octave-shift'; pitch: MidiPitch; semitones: number; reason: string }
  | { kind: 'omit'; pitch: MidiPitch; reason: string }
  /**
   * The hand still holds `pitch` with its fingers from an earlier chord when
   * this chord is struck, and the two together are too wide. The finger lets
   * go of the held note as this chord is struck and the sustain pedal keeps it
   * sounding. The chord that struck the held note keeps its note as it sounds;
   * it is written shorter, ending `keptBeats` after it began.
   *
   * `hand` is set when the hand that lets go is not the hand of the chord
   * that records the move: the other hand lets go of its held notes to take
   * a note this chord hands to it (a hand-off with `underHeld`).
   */
  | {
      kind: 'release-held';
      /** The hand that lets go, when it is the other hand. */
      hand?: Hand;
      /** The held note, as it is in the rewrite (after any octave shift). */
      pitch: MidiPitch;
      /** Where the held note was struck. */
      fromBar: number;
      fromBeatOffset: number;
      /** Beat position within the bar where the finger lets go: this chord's beat. */
      atBeatOffset: number;
      /** Quarter notes the finger holds the note, from when it was struck to the release. */
      keptBeats: number;
      reason: string;
    };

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

// ---------------------------------------------------------------------------
// UI-facing data shapes (no React or browser dependency)
// ---------------------------------------------------------------------------

/** Tells the score viewer which chord to colour. Carries no reach logic. */
export type ChordOverlay = {
  bar: number;
  beatOffset: number;
  hand: Hand;
  status: ReachStatus;
};

/** What the user entered on the measure step. */
export type UserProfile = {
  /** Thumb-tip to little-finger-tip span in cm, validated to [10.0, 30.0]. */
  span15Cm: number;
  keyboard: KeyboardSize;
};

/** A loaded score, whatever its source or format. */
export type ScoreFile = {
  name: string;
  source: 'builtin' | 'upload';
  /** Present for MusicXML files. */
  xmlString?: string;
  /** Present for MIDI files. */
  midiBuffer?: ArrayBuffer;
};

// ---------------------------------------------------------------------------
// Score timing
// ---------------------------------------------------------------------------

/** Length of one bar in quarter-note beats. A pickup bar is shorter than the rest. */
export type BarTiming = {
  bar: number;
  beats: number;
};

/**
 * What a `Moment[]` cannot say by itself: how long each bar is and how fast to
 * play. Needed to turn (bar, beatOffset) into a position in time for playback
 * and MIDI export.
 */
export type ScoreTiming = {
  /** Bars in score order. */
  bars: BarTiming[];
  /** Quarter notes per minute. */
  bpm: number;
};
