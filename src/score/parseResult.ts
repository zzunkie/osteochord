import type { Moment, ScoreTiming } from '../engine/types.ts';
import type { VoiceHands } from './musicXmlModel.ts';

/**
 * How the notes were split between the hands.
 * - `voice`: MusicXML with two staves. Each note goes to the hand of its
 *   voice's home staff, so a note printed on the other staff stays with its
 *   own hand.
 * - `track`: MIDI with two tracks. MIDI has no voices: track 0 is the right
 *   hand and track 1 the left.
 * - `pitch`: one staff, or a MIDI file with one track or more than two. Notes
 *   from middle C up are right hand.
 */
export type HandSource = 'voice' | 'track' | 'pitch';

/** What reading a score file gives back. */
export type ParseResult = {
  moments: Moment[];
  /**
   * True when the score has one staff and the notes were split between the
   * hands at middle C (MIDI 60). The app tells the user once.
   */
  singleStaffWarning: boolean;
  /** Bar lengths and tempo, needed for playback and MIDI export. */
  timing: ScoreTiming;
  handsFrom: HandSource;
};

export type { VoiceHands };
