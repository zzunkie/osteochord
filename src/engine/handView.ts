/**
 * What the skeleton hand shows for one hand at one moment of the score: the
 * notes it strikes, the notes it still holds with its fingers, and the
 * hand-offs that move notes between the hands there.
 *
 * The hand panel used to show only the chosen chord. A hand that strikes
 * nothing at a moment but holds a note (the right hand holding the melody
 * while the left hand takes the notes under it) then looked empty, and the
 * hand that received a handed-off note was not shown at all. This module
 * answers for any hand at any moment, so a selection never has to name a
 * chord that exists.
 *
 * No React, no browser APIs.
 */

import { assessChord, formatCm, shortfallCm } from '../reach/reachModel.ts';
import { barName, handOffCaption, heldNoteText, earlyNoteCaption, noteName, releaseCaption, type Spelling } from './describe.ts';
import { writtenMoments } from './resolve.ts';
import { heldWithFingers } from './timing.ts';
import type { Hand, KeyboardSize, MidiPitch, Moment, ReachStatus, RewriteMove, RewriteResult, ScoreTiming } from './types.ts';
import type { AssessedChord, HandsReach } from './xray.ts';

/** A version of the score as the screen shows it, with what the hand panel needs to read it. */
export type ShownVersion = {
  /** The notes as they are played: handed-off notes are in the hand that plays them. */
  moments: Moment[];
  /** Per moment, the notes each hand still holds with its fingers (as written: a note let go of for the pedal is not held). */
  held: Record<Hand, MidiPitch[]>[];
  /** Reach status of every chord of this version. */
  chords: AssessedChord[];
  /** The rewrite with undone changes put back; null for the original. */
  rewrite: RewriteResult | null;
  reach: HandsReach;
  keyboard: KeyboardSize;
};

/**
 * Reads a version of the score for the hand panel. `moments` are the notes as
 * played; `rewrite` is the stitched version (undone changes already put
 * back) or null for the original, whose written moments are `moments`.
 */
export function shownVersion(
  moments: Moment[],
  rewrite: RewriteResult | null,
  chords: AssessedChord[],
  reach: HandsReach,
  keyboard: KeyboardSize,
  timing?: ScoreTiming,
): ShownVersion {
  const written = rewrite ? writtenMoments(rewrite) : moments;
  return { moments, held: heldWithFingers(written, timing), chords, rewrite, reach, keyboard };
}

type HandOffMove = Extract<RewriteMove, { kind: 'hand-off' }>;

/** What one hand does at one moment. */
export type HandAtMoment = {
  bar: number;
  beatOffset: number;
  hand: Hand;
  /** Notes the hand strikes here, as played in this version, low to high. */
  struck: MidiPitch[];
  /** Every note the hand still holds with a finger here, low to high. */
  held: MidiPitch[];
  /** What the skeleton hand is drawn on, low to high. */
  pitches: MidiPitch[];
  /** The hand's chord here, when it strikes one. */
  chord: AssessedChord | null;
  status: ReachStatus;
  shortfallCm: number;
  rolled: boolean;
  /** Hand-offs this hand's chord makes to the other hand. */
  gives: HandOffMove[];
  /** Hand-offs the other hand's chord makes to this hand. */
  takes: HandOffMove[];
};

const sorted = (pitches: MidiPitch[]): MidiPitch[] => [...new Set(pitches)].sort((a, b) => a - b);

function handOffsOf(version: ShownVersion, bar: number, beatOffset: number, from: Hand): HandOffMove[] {
  const moment = version.rewrite?.moments.find(m => m.bar === bar && m.beatOffset === beatOffset);
  return (moment?.[from]?.moves ?? []).filter((m): m is HandOffMove => m.kind === 'hand-off');
}

/** The hand at a moment of a version, or null when the score has no such moment. */
export function handAtMoment(version: ShownVersion, bar: number, beatOffset: number, hand: Hand): HandAtMoment | null {
  const index = version.moments.findIndex(m => m.bar === bar && m.beatOffset === beatOffset);
  if (index === -1) return null;
  const struck = sorted(version.moments[index]![hand]?.notes.map(n => n.pitch) ?? []);
  const held = sorted(version.held[index]![hand]);
  const other: Hand = hand === 'right' ? 'left' : 'right';
  const gives = handOffsOf(version, bar, beatOffset, hand);
  const takes = handOffsOf(version, bar, beatOffset, other).filter(m => m.toHand === hand);
  const chord = version.chords.find(c => c.bar === bar && c.beatOffset === beatOffset && c.hand === hand) ?? null;

  // The fingers are on every held note when the hand gives a note away, takes one, or strikes nothing;
  // otherwise on the chord and the held note that widens it.
  const everything = gives.length > 0 || takes.length > 0 || struck.length === 0;
  const pitches = sorted(everything ? [...struck, ...held] : [...struck, ...(chord?.held ?? [])]);

  let status: ReachStatus = 'comfortable';
  let shortfall = 0;
  if (chord) {
    status = chord.status;
    shortfall = chord.shortfallCm;
  } else if (pitches.length > 0) {
    status = assessChord(pitches, version.reach[hand], version.keyboard);
    shortfall = shortfallCm(pitches, version.reach[hand], version.keyboard);
  }
  return { bar, beatOffset, hand, struck, held, pitches, chord, status, shortfallCm: shortfall, rolled: chord?.rolled ?? false, gives, takes };
}

/**
 * The hand to show first for a chosen chord: the hand that takes the notes
 * when the chord hands notes off, else the chord's own hand.
 */
export function defaultHand(version: ShownVersion, bar: number, beatOffset: number, hand: Hand): Hand {
  return handOffsOf(version, bar, beatOffset, hand)[0]?.toHand ?? hand;
}

/** Parses `bar:beatOffset:hand`; null when it is not a chord id. */
export function parseChordId(id: string | null): { bar: number; beatOffset: number; hand: Hand } | null {
  if (!id) return null;
  const [bar, beat, hand] = id.split(':');
  if ((hand !== 'right' && hand !== 'left') || bar === undefined || beat === undefined) return null;
  const b = Number(bar);
  const o = Number(beat);
  return Number.isFinite(b) && Number.isFinite(o) ? { bar: b, beatOffset: o, hand } : null;
}

const beatText = (beatOffset: number) => `beat ${Math.round((beatOffset + 1) * 100) / 100}`;
const names = (pitches: MidiPitch[], spelling: Spelling) => pitches.map(p => noteName(p, spelling)).join(', ');

/** The sentence about the reach, for a hand with something to play. */
function reachSentence(v: HandAtMoment, spanCm: number, spelling: Spelling): string {
  const span = `${formatCm(spanCm)} cm`;
  const c = v.chord;
  const holding = c?.held?.length ? ` ${heldNoteText(c.held, spelling)}` : '';
  if (c?.released?.length) return releaseCaption(c.released, spelling);
  if (c?.rolled && c.earlyNote !== undefined) return earlyNoteCaption(c.earlyNote, spelling);
  if (c?.rolled) return 'Rolled: play the notes from the bottom up, and the hand moves across without stretching.';
  if (v.status === 'unreachable') return `This chord is too wide${holding}. Your span of ${span} is ${formatCm(v.shortfallCm)} cm short.`;
  if (v.status === 'strain') return `Reachable at full stretch with your ${span} span, but not comfortably${holding ? `,${holding}` : ''}.`;
  return `Fits your ${span} span comfortably.`;
}

/**
 * The text under the hand, for a user whose 1-5 span is `spanCm`.
 *
 * - A chord with nothing special: "Left hand, bar 5, beat 3: A♭2, E♭3, C4. This chord is too wide…"
 * - A hand that takes or gives notes: says which hand takes what, and why.
 * - A hand that only holds: "Right hand, bar 1, beat 2: no new notes, still holding D5."
 */
export function handCaption(v: HandAtMoment, spanCm: number, spelling: Spelling, timing?: ScoreTiming): string {
  const who = v.hand === 'right' ? 'Right' : 'Left';
  const where = `${who} hand, ${barName(v.bar, timing)}, ${beatText(v.beatOffset)}`;
  const handOffs = handOffCaption([...v.gives, ...v.takes], spelling);
  const reach = (): string => reachSentence(v, spanCm, spelling);

  if (v.struck.length === 0) {
    const text = v.held.length > 0
      ? `${where}: no new notes, still holding ${names(v.held, spelling)}.`
      : `${where}: no notes here in this version.`;
    return [text, handOffs, v.status === 'comfortable' ? '' : reach()].filter(Boolean).join(' ');
  }
  if (handOffs === '') return `${where}: ${names(v.pitches, spelling)}. ${reach()}`;
  const holding = v.held.length > 0 ? ` Still holding ${names(v.held, spelling)}.` : '';
  return `${where}: ${names(v.struck, spelling)}.${holding} ${handOffs} ${reach()}`;
}
