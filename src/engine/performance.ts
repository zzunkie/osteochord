/**
 * How a rewritten score is played, as opposed to how it is written.
 *
 * Two of the rewrite's moves ask the player for something that two notes at
 * the same beat cannot say:
 * - A rolled chord is played from the bottom up, about 40 ms per note, and
 *   every note still ends where it was written to end.
 * - A chord whose lowest note is taken early (a roll with `bassFirst`) has
 *   that note played a sixteenth before the beat and held with the pedal, so
 *   it still ends where it was written to end. It never starts before the
 *   hand's previous chord.
 *
 * Playback and the MIDI export both play the same notes, so they take them
 * from here. Notes a hand lets go of for the pedal (`release-held`) keep their
 * full length, since the pedal keeps them sounding.
 *
 * No React, no browser APIs.
 */

import { resolveMoments } from './resolve.ts';
import { absoluteBeats, DEFAULT_BPM } from './timing.ts';
import type { Hand, MidiPitch, RewriteResult, ScoreTiming } from './types.ts';

/** Seconds between the notes of a rolled chord ("about 40 ms per note"). */
export const ROLL_SECONDS_PER_NOTE = 0.04;

/** How far before the beat the lowest note of an early-bass chord is played: a sixteenth note. */
export const EARLY_BASS_BEATS = 0.25;

/** The shortest a roll leaves a note, in quarter notes (so a very short note starts a little early instead). */
const MIN_BEATS = 0.02;

/** One note as it is played. */
export type PerformedNote = {
  hand: Hand;
  pitch: MidiPitch;
  /** Quarter notes from the start of the score (may be a little off the beat). */
  beat: number;
  durationBeats: number;
};

/**
 * Every note of the rewritten score with the time it is played, in order of
 * onset (then pitch). Notes of a hand-off sound in the hand that plays them.
 */
export function performedNotes(result: RewriteResult, timing?: ScoreTiming): PerformedNote[] {
  const moments = resolveMoments(result);
  const at = absoluteBeats(moments, timing);
  const bpm = timing?.bpm ?? DEFAULT_BPM;
  const rollBeats = (ROLL_SECONDS_PER_NOTE * bpm) / 60;
  const out: PerformedNote[] = [];
  /** Where each hand's latest chord began. */
  const lastChord: Record<Hand, number> = { right: -Infinity, left: -Infinity };

  moments.forEach((moment, i) => {
    const beat = at[i]!;
    for (const hand of ['right', 'left'] as const) {
      const chord = moment[hand];
      if (!chord) continue;
      const rewrite = result.moments[i]![hand];
      const ownCount = rewrite?.rewritten.notes.length ?? chord.notes.length;
      const moves = rewrite?.moves ?? [];
      const rolled = moves.some(m => m.kind === 'roll' && m.bassFirst === undefined);
      const early = moves.find(m => m.kind === 'roll' && m.bassFirst !== undefined);
      const earlyPitch = early && early.kind === 'roll' ? early.bassFirst : undefined;

      // The chord's own notes come first; notes handed over by the other hand follow and sound on the beat.
      const own = chord.notes.slice(0, ownCount).map((n, k) => ({ ...n, k }));
      const rank = new Map(
        [...own].sort((a, b) => a.pitch - b.pitch || a.k - b.k).map((n, r) => [n.k, r] as const),
      );

      chord.notes.forEach((n, k) => {
        let start = beat;
        let duration = n.durationBeats;
        if (k < ownCount && rolled) {
          // A note too short to wait its turn (the roll of a short chord is a last resort) starts as late
          // as it can and still ends where it was written to end.
          const offset = Math.min(rank.get(k)! * rollBeats, Math.max(0, duration - MIN_BEATS));
          start = beat + offset;
          duration -= offset;
        } else if (k < ownCount && earlyPitch !== undefined && n.pitch === earlyPitch) {
          // A sixteenth early, but not before the hand's previous chord, and not before the score begins.
          start = Math.max(beat - EARLY_BASS_BEATS, lastChord[hand], 0);
          duration = n.durationBeats + (beat - start);
        }
        out.push({ hand, pitch: n.pitch, beat: start, durationBeats: duration });
      });
      lastChord[hand] = beat;
    }
  });

  return out.sort((a, b) => a.beat - b.beat || a.pitch - b.pitch);
}
