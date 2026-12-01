/**
 * Turns a RewriteResult back into plain moments.
 *
 * A RewrittenChord keeps only the notes that stay in its own hand. A note moved
 * by a hand-off is recorded in `moves` and is missing from the other hand's
 * `rewritten` chord. Playback, MIDI export and the round-trip checks need the
 * score as it will actually be played, so this puts each handed-off note into
 * the hand that receives it.
 *
 * No React, no browser APIs.
 */

import type { Chord, Hand, Moment, Note, RewriteResult, RewrittenChord } from './types.ts';

/**
 * Notes the chord hands to `toHand`, with their original durations. A
 * hand-off names the pitch as it was in the original chord (hand-off is the
 * first move the engine applies).
 */
function handedOffTo(chord: RewrittenChord | null, toHand: Hand): Note[] {
  if (!chord) return [];
  const remaining = chord.original.notes.map(n => ({ ...n }));
  const handed: Note[] = [];
  for (const move of chord.moves) {
    if (move.kind !== 'hand-off') continue;
    const idx = remaining.findIndex(n => n.pitch === move.pitch);
    if (idx === -1) continue;
    const [note] = remaining.splice(idx, 1);
    if (move.toHand === toHand) handed.push(note!);
  }
  return handed;
}

function chordOf(hand: Hand, beatOffset: number, own: Note[], received: Note[]): Chord | null {
  const notes = [...own, ...received].map(n => ({ ...n }));
  return notes.length === 0 ? null : { hand, notes, beatOffset };
}

/**
 * The moments of the rewritten score, with handed-off notes in the hand that
 * plays them. The result lines up with `result.moments`: a moment with no
 * notes in either hand is kept with both chords null.
 */
export function resolveMoments(result: RewriteResult): Moment[] {
  return result.moments.map(m => ({
    bar: m.bar,
    beatOffset: m.beatOffset,
    right: chordOf('right', m.beatOffset, m.right?.rewritten.notes ?? [], handedOffTo(m.left, 'right')),
    left:  chordOf('left',  m.beatOffset, m.left?.rewritten.notes  ?? [], handedOffTo(m.right, 'left')),
  }));
}

/**
 * The score as it is written after the rewrite. It is `resolveMoments` with
 * one difference: a note that a `release-held` move lets go of for the pedal
 * ends where the finger lets go (`keptBeats` after it began), not where it
 * stops sounding. Playback and MIDI keep the note's full length because the
 * pedal sustains it; the notation, the reach check of the rewritten score and
 * a second rewrite all see the shorter note.
 *
 * A release with `hand` shortens that hand's note (the left hand letting go of
 * its bass to take a note from under the right hand's held melody).
 *
 * A move whose note is not found (its chord was put back as it was, for
 * example) changes nothing.
 */
export function writtenMoments(result: RewriteResult): Moment[] {
  const moments = resolveMoments(result);
  result.moments.forEach((m, i) => {
    for (const chordHand of ['right', 'left'] as const) {
      for (const move of m[chordHand]?.moves ?? []) {
        if (move.kind !== 'release-held') continue;
        const hand = move.hand ?? chordHand;
        for (let j = 0; j <= i; j++) {
          const struck = moments[j]!;
          if (struck.bar !== move.fromBar || struck.beatOffset !== move.fromBeatOffset) continue;
          const note = struck[hand]?.notes.find(n => n.pitch === move.pitch && n.durationBeats > move.keptBeats + 1e-6);
          if (!note) continue;
          note.durationBeats = move.keptBeats;
          break;
        }
      }
    }
  });
  return moments;
}
