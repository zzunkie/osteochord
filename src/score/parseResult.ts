import type { Moment, ScoreTiming } from '../engine/types.ts';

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
};
