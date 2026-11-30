/**
 * Reads a MIDI file into Moments.
 *
 * Hands: track 0 is the right hand and track 1 the left. A file with one
 * track, or with more than two, has no staff information, so notes are split
 * at middle C (MIDI 60) and `singleStaffWarning` is set. Tracks without notes
 * (a tempo track) and percussion tracks are not counted. Files written by
 * OsteoChord name their tracks, and those names decide the hands, so a score
 * with an empty hand reads back correctly.
 *
 * Bars come from the time-signature events, 4/4 when there are none. Notes
 * that start within one tick of each other form one chord.
 */

import { Midi } from '@tonejs/midi';
import type { Hand, MidiPitch, Moment, ScoreTiming } from '../engine/types.ts';
import { roundBeat, SPLIT_PITCH } from './musicXmlModel.ts';
import { ParseError } from './parseError.ts';
import type { ParseResult } from './parseResult.ts';

export const RIGHT_HAND_TRACK_NAME = 'Right hand';
export const LEFT_HAND_TRACK_NAME = 'Left hand';

/** Tempo of a MIDI file that sets none: the MIDI standard says 120. */
const MIDI_DEFAULT_BPM = 120;

/** Notes this many ticks apart or less count as starting together. */
const CHORD_TOLERANCE_TICKS = 1;

type TickNote = { ticks: number; durationTicks: number; pitch: MidiPitch; hand: Hand };

/** Region of the score with one time signature. */
type BarRegion = { startTick: number; barTicks: number; firstBar: number };

function readMidi(buffer: ArrayBuffer): Midi {
  try {
    // A Uint8Array view is accepted from any realm; the library's own ArrayBuffer check is not.
    return new Midi(new Uint8Array(buffer));
  } catch {
    throw new ParseError('This file is not a MIDI file, or it is damaged.');
  }
}

/** Splits the notes into hands. Returns the notes and whether they were split by pitch. */
function assignHands(midi: Midi): { notes: TickNote[]; splitByPitch: boolean } {
  const tracks = midi.tracks.filter(t => t.notes.length > 0 && !t.instrument.percussion);
  if (tracks.length === 0) throw new ParseError('This MIDI file has no notes in it.');

  const named = tracks.filter(t => t.name === RIGHT_HAND_TRACK_NAME || t.name === LEFT_HAND_TRACK_NAME);
  let handOf: (trackIndex: number) => Hand | null;
  let splitByPitch = false;

  if (named.length === tracks.length) {
    handOf = i => (tracks[i]!.name === RIGHT_HAND_TRACK_NAME ? 'right' : 'left');
  } else if (tracks.length === 2) {
    handOf = i => (i === 0 ? 'right' : 'left');
  } else {
    handOf = () => null;
    splitByPitch = true;
  }

  const notes: TickNote[] = [];
  tracks.forEach((track, i) => {
    for (const n of track.notes) {
      notes.push({
        ticks: n.ticks,
        durationTicks: n.durationTicks,
        pitch: n.midi,
        hand: handOf(i) ?? (n.midi >= SPLIT_PITCH ? 'right' : 'left'),
      });
    }
  });
  return { notes, splitByPitch };
}

/**
 * Bar regions from the time-signature events; 4/4 from tick 0 when the file
 * has none. Several events at the same tick (LilyPond writes the time
 * signature once per track) count once, the last one winning.
 */
function barRegions(midi: Midi, lastTick: number): BarRegion[] {
  const ppq = midi.header.ppq;
  const sorted = [...midi.header.timeSignatures].sort((a, b) => a.ticks - b.ticks);
  const events = sorted.filter((e, i) => sorted[i + 1]?.ticks !== e.ticks);
  const signatures = events.length > 0 && events[0]!.ticks === 0
    ? events
    : [{ ticks: 0, timeSignature: [4, 4] }, ...events];

  const regions: BarRegion[] = [];
  let firstBar = 1;
  signatures.forEach((sig, i) => {
    const [numerator, denominator] = sig.timeSignature;
    const barTicks = Math.round(((numerator ?? 4) * 4 * ppq) / (denominator ?? 4));
    regions.push({ startTick: sig.ticks, barTicks, firstBar });
    const nextStart = signatures[i + 1]?.ticks ?? lastTick + 1;
    firstBar += Math.max(1, Math.ceil((nextStart - sig.ticks) / barTicks));
  });
  return regions;
}

function locate(tick: number, regions: BarRegion[]): { bar: number; offsetTicks: number } {
  let region = regions[0]!;
  for (const r of regions) if (r.startTick <= tick) region = r;
  const index = Math.floor((tick - region.startTick) / region.barTicks);
  return { bar: region.firstBar + index, offsetTicks: tick - region.startTick - index * region.barTicks };
}

/**
 * Reads a MIDI file and also returns the bar lengths and tempo that
 * `Moment[]` cannot carry. Throws ParseError for a file that is not MIDI or
 * has no notes.
 */
export function parseMidiScore(buffer: ArrayBuffer): ParseResult {
  const midi = readMidi(buffer);
  const ppq = midi.header.ppq;
  const { notes, splitByPitch } = assignHands(midi);
  notes.sort((a, b) => a.ticks - b.ticks || a.pitch - b.pitch);

  // Cluster notes that start within the tolerance of the first note of the cluster.
  const clusters: TickNote[][] = [];
  for (const note of notes) {
    const current = clusters[clusters.length - 1];
    if (current && note.ticks - current[0]!.ticks <= CHORD_TOLERANCE_TICKS) current.push(note);
    else clusters.push([note]);
  }

  const lastTick = clusters[clusters.length - 1]![0]!.ticks;
  const regions = barRegions(midi, lastTick);

  const moments: Moment[] = clusters.map(cluster => {
    const { bar, offsetTicks } = locate(cluster[0]!.ticks, regions);
    const beatOffset = roundBeat(offsetTicks / ppq);
    const chord = (hand: Hand) => {
      const inHand = cluster.filter(n => n.hand === hand);
      return inHand.length === 0
        ? null
        : {
            hand,
            beatOffset,
            notes: inHand.map(n => ({ pitch: n.pitch, durationBeats: roundBeat(n.durationTicks / ppq) })),
          };
    };
    return { bar, beatOffset, right: chord('right'), left: chord('left') };
  });

  // One entry per bar from bar 1 to the last bar that has a note.
  const lastBar = moments[moments.length - 1]!.bar;
  const bars: ScoreTiming['bars'] = [];
  regions.forEach((region, i) => {
    const endBar = regions[i + 1] ? regions[i + 1]!.firstBar - 1 : lastBar;
    for (let bar = region.firstBar; bar <= endBar; bar += 1) {
      bars.push({ bar, beats: roundBeat(region.barTicks / ppq) });
    }
  });

  const bpm = midi.header.tempos[0]?.bpm;
  return {
    moments,
    singleStaffWarning: splitByPitch,
    handsFrom: splitByPitch ? 'pitch' : 'track',
    timing: { bars, bpm: bpm !== undefined && bpm > 0 ? bpm : MIDI_DEFAULT_BPM },
  };
}

/** Reads a MIDI file into Moments. See `parseMidiScore` for bar lengths and tempo. */
export function parseMidi(buffer: ArrayBuffer): Moment[] {
  return parseMidiScore(buffer).moments;
}
