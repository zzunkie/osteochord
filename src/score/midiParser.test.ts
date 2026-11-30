// @vitest-environment jsdom
/**
 * Tests for the MIDI parser. Small files are built with @tonejs/midi so each
 * rule (hands, chord tolerance, bars) is checked on its own, and the
 * reference MIDI of each built-in sample is compared with the MusicXML parse.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Midi } from '@tonejs/midi';
import { parseMidi, parseMidiScore, LEFT_HAND_TRACK_NAME, RIGHT_HAND_TRACK_NAME } from './midiParser.ts';
import { parseMusicXml } from './musicXmlParser.ts';
import { ParseError } from './parseError.ts';
import { absoluteBeats } from '../engine/timing.ts';

// ---------------------------------------------------------------------------
// Building small MIDI files
// ---------------------------------------------------------------------------

const PPQ = 480;

type NoteSpec = { midi: number; ticks: number; durationTicks?: number };

type FileSpec = {
  tracks: { name?: string; notes: NoteSpec[]; percussion?: boolean }[];
  timeSignatures?: { ticks: number; timeSignature: [number, number] }[];
  bpm?: number;
};

function buildMidi(spec: FileSpec): ArrayBuffer {
  const midi = new Midi();
  if (spec.bpm) midi.header.setTempo(spec.bpm);
  for (const ts of spec.timeSignatures ?? []) midi.header.timeSignatures.push(ts);
  midi.header.update();
  spec.tracks.forEach((t, i) => {
    const track = midi.addTrack();
    if (t.name) track.name = t.name;
    track.channel = t.percussion ? 9 : i;
    for (const n of t.notes) {
      track.addNote({ midi: n.midi, ticks: n.ticks, durationTicks: n.durationTicks ?? PPQ, velocity: 0.7 });
    }
  });
  const bytes = midi.toArray();
  const out = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(out).set(bytes);
  return out;
}

const pitches = (chord: { notes: { pitch: number }[] } | null): number[] => (chord ? chord.notes.map(n => n.pitch) : []);

// ---------------------------------------------------------------------------
// Hands
// ---------------------------------------------------------------------------

describe('two tracks', () => {
  const buffer = buildMidi({
    tracks: [
      { notes: [{ midi: 60, ticks: 0 }, { midi: 64, ticks: 0 }, { midi: 67, ticks: 0, durationTicks: 2 * PPQ }, { midi: 62, ticks: PPQ }] },
      { notes: [{ midi: 36, ticks: 0, durationTicks: 4 * PPQ }, { midi: 48, ticks: 2 * PPQ }] },
    ],
  });
  const { moments, singleStaffWarning } = parseMidiScore(buffer);

  it('reads track 0 as the right hand and track 1 as the left', () => {
    expect(singleStaffWarning).toBe(false);
    expect(pitches(moments[0]!.right)).toEqual([60, 64, 67]);
    expect(pitches(moments[0]!.left)).toEqual([36]);
    expect(moments[0]!.right!.hand).toBe('right');
    expect(moments[0]!.left!.hand).toBe('left');
  });

  it('groups notes that start together into one chord per hand', () => {
    expect(moments.map(m => m.beatOffset)).toEqual([0, 1, 2]);
    expect(moments[1]!.left).toBeNull();
    expect(pitches(moments[2]!.left)).toEqual([48]);
    expect(moments[2]!.right).toBeNull();
  });

  it('gives durations in quarter-note beats', () => {
    expect(moments[0]!.right!.notes.map(n => n.durationBeats)).toEqual([1, 1, 2]);
    expect(moments[0]!.left!.notes[0]!.durationBeats).toBe(4);
  });

  it('parseMidi returns the same moments', () => {
    expect(parseMidi(buffer)).toEqual(moments);
  });

  it('ignores a leading track without notes', () => {
    const withTempoTrack = buildMidi({ tracks: [{ notes: [] }, { notes: [{ midi: 72, ticks: 0 }] }, { notes: [{ midi: 40, ticks: 0 }] }] });
    const result = parseMidiScore(withTempoTrack);
    expect(result.singleStaffWarning).toBe(false);
    expect(pitches(result.moments[0]!.right)).toEqual([72]);
    expect(pitches(result.moments[0]!.left)).toEqual([40]);
  });

  it('skips a percussion track', () => {
    const result = parseMidiScore(buildMidi({
      tracks: [{ notes: [{ midi: 72, ticks: 0 }] }, { notes: [{ midi: 40, ticks: 0 }] }, { notes: [{ midi: 36, ticks: 0 }], percussion: true }],
    }));
    expect(result.singleStaffWarning).toBe(false);
    expect(result.moments).toHaveLength(1);
  });
});

describe('single track', () => {
  const buffer = buildMidi({
    tracks: [{ notes: [{ midi: 60, ticks: 0 }, { midi: 59, ticks: 0 }, { midi: 72, ticks: PPQ }, { midi: 40, ticks: PPQ }] }],
  });
  const { moments, singleStaffWarning } = parseMidiScore(buffer);

  it('splits the hands at middle C and sets the warning', () => {
    expect(singleStaffWarning).toBe(true);
    expect(pitches(moments[0]!.right)).toEqual([60]);
    expect(pitches(moments[0]!.left)).toEqual([59]);
    expect(pitches(moments[1]!.right)).toEqual([72]);
    expect(pitches(moments[1]!.left)).toEqual([40]);
  });

  it('does the same when there are more than two tracks', () => {
    const three = buildMidi({
      tracks: [{ notes: [{ midi: 72, ticks: 0 }] }, { notes: [{ midi: 74, ticks: 0 }] }, { notes: [{ midi: 40, ticks: 0 }] }],
    });
    const result = parseMidiScore(three);
    expect(result.singleStaffWarning).toBe(true);
    expect(pitches(result.moments[0]!.right)).toEqual([72, 74]);
    expect(pitches(result.moments[0]!.left)).toEqual([40]);
  });
});

describe('tracks written by OsteoChord', () => {
  it('uses the track names, even when one hand has no notes', () => {
    const rightOnly = buildMidi({ tracks: [{ name: RIGHT_HAND_TRACK_NAME, notes: [{ midi: 50, ticks: 0 }] }] });
    const result = parseMidiScore(rightOnly);
    expect(result.singleStaffWarning).toBe(false);
    expect(pitches(result.moments[0]!.right)).toEqual([50]);
    expect(result.moments[0]!.left).toBeNull();

    const leftOnly = buildMidi({ tracks: [{ name: RIGHT_HAND_TRACK_NAME, notes: [] }, { name: LEFT_HAND_TRACK_NAME, notes: [{ midi: 80, ticks: 0 }] }] });
    const second = parseMidiScore(leftOnly);
    expect(pitches(second.moments[0]!.left)).toEqual([80]);
    expect(second.moments[0]!.right).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Chord tolerance
// ---------------------------------------------------------------------------

describe('notes that start close together', () => {
  const at = (...ticks: number[]) => parseMidi(buildMidi({
    tracks: [{ notes: ticks.map((t, i) => ({ midi: 60 + i, ticks: t })) }],
  }));

  it('joins notes within one tick into one chord', () => {
    expect(at(0, 1, 1)).toHaveLength(1);
    expect(pitches(at(0, 1)[0]!.right)).toEqual([60, 61]);
  });

  it('keeps notes two or more ticks apart as separate moments', () => {
    expect(at(0, 2)).toHaveLength(2);
  });

  it('measures the tolerance from the first note of the chord, so a slow roll does not chain', () => {
    expect(at(0, 1, 2)).toHaveLength(2);
  });

  it('puts notes from different hands that start together in one moment', () => {
    const [moment] = parseMidi(buildMidi({
      tracks: [{ notes: [{ midi: 72, ticks: 0 }] }, { notes: [{ midi: 40, ticks: 1 }] }],
    }));
    expect(moment!.right).not.toBeNull();
    expect(moment!.left).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Bars
// ---------------------------------------------------------------------------

describe('bars', () => {
  const place = (ticks: number[], extra: Partial<FileSpec> = {}) =>
    parseMidiScore(buildMidi({ tracks: [{ notes: ticks.map(t => ({ midi: 72, ticks: t })) }, { notes: [] }], ...extra }));

  it('assumes 4/4 when the file has no time signature', () => {
    const { moments, timing } = place([0, 4 * PPQ, 5.5 * PPQ, 8 * PPQ]);
    expect(moments.map(m => [m.bar, m.beatOffset])).toEqual([[1, 0], [2, 0], [2, 1.5], [3, 0]]);
    expect(timing.bars).toEqual([{ bar: 1, beats: 4 }, { bar: 2, beats: 4 }, { bar: 3, beats: 4 }]);
  });

  it('uses the time signature of the file', () => {
    const { moments, timing } = place([0, 3 * PPQ, 4 * PPQ], { timeSignatures: [{ ticks: 0, timeSignature: [3, 4] }] });
    expect(moments.map(m => [m.bar, m.beatOffset])).toEqual([[1, 0], [2, 0], [2, 1]]);
    expect(timing.bars.every(b => b.beats === 3)).toBe(true);
  });

  it('counts the same time signature written twice at one tick once, as LilyPond writes it', () => {
    const { moments, timing } = place([0, 3 * PPQ], {
      timeSignatures: [{ ticks: 0, timeSignature: [3, 4] }, { ticks: 0, timeSignature: [3, 4] }],
    });
    expect(moments.map(m => [m.bar, m.beatOffset])).toEqual([[1, 0], [2, 0]]);
    expect(timing.bars).toEqual([{ bar: 1, beats: 3 }, { bar: 2, beats: 3 }]);
  });

  it('counts a bar of 6/8 as three quarter notes', () => {
    const { moments, timing } = place([0, 3 * PPQ], { timeSignatures: [{ ticks: 0, timeSignature: [6, 8] }] });
    expect(moments.map(m => m.bar)).toEqual([1, 2]);
    expect(timing.bars[0]!.beats).toBe(3);
  });

  it('follows a change of time signature', () => {
    const { moments, timing } = place([0, 4 * PPQ, 8 * PPQ, 11 * PPQ], {
      timeSignatures: [{ ticks: 0, timeSignature: [4, 4] }, { ticks: 8 * PPQ, timeSignature: [3, 4] }],
    });
    expect(moments.map(m => [m.bar, m.beatOffset])).toEqual([[1, 0], [2, 0], [3, 0], [4, 0]]);
    expect(timing.bars.map(b => b.beats)).toEqual([4, 4, 3, 3]);
  });

  it('reads the tempo, and falls back to the MIDI default of 120', () => {
    expect(place([0], { bpm: 96 }).timing.bpm).toBeCloseTo(96, 3);
    expect(place([0]).timing.bpm).toBe(120);
  });

  it('gives a note a bar beat that matches the tick when it is not on a beat', () => {
    const { moments } = place([PPQ / 3]);
    expect(moments[0]!.beatOffset).toBeCloseTo(1 / 3, 6);
  });
});

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

describe('error path', () => {
  it('throws ParseError for bytes that are not MIDI', () => {
    const junk = new TextEncoder().encode('this is not a midi file').buffer as ArrayBuffer;
    expect(() => parseMidi(junk)).toThrow(ParseError);
    expect(() => parseMidi(junk)).toThrow(/not a MIDI file/);
  });

  it('throws ParseError for an empty buffer', () => {
    expect(() => parseMidi(new ArrayBuffer(0))).toThrow(ParseError);
  });

  it('throws ParseError for a MIDI file with no notes', () => {
    expect(() => parseMidi(buildMidi({ tracks: [{ notes: [] }] }))).toThrow(/no notes/);
  });
});

// ---------------------------------------------------------------------------
// The reference MIDI of each sample agrees with the MusicXML parse
// ---------------------------------------------------------------------------

const HERE = dirname(fileURLToPath(import.meta.url));

describe.each([
  { file: 'brahms-op39-no15', name: 'Brahms waltz' },
  { file: 'chopin-op28-no20', name: 'Chopin' },
  { file: 'rachmaninoff-op3-no2', name: 'Rachmaninoff' },
  { file: 'brahms-op118-no2', name: 'Brahms' },
])('reference MIDI: $name', ({ file }) => {
  const xml = parseMusicXml(readFileSync(resolve(HERE, `../../public/samples/${file}.xml`), 'utf8'));
  const bytes = readFileSync(resolve(HERE, `../../docs/sources/${file}.mid`));
  const midi = parseMidiScore(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);

  // Compare by position from the start of the score, because the MIDI file has no pickup bar.
  const notesByBeat = (moments: typeof midi.moments, beats: number[], endBeat: number) =>
    new Set(
      moments.flatMap((m, i) =>
        [m.right, m.left].flatMap(c => (c && beats[i]! < endBeat ? c.notes.map(n => `${Math.round(beats[i]! * 1000)}|${n.pitch}`) : [])),
      ),
    );
  const xmlBeats = absoluteBeats(xml.moments, xml.timing);
  const midiBeats = absoluteBeats(midi.moments, midi.timing);
  const endBeat = xml.timing.bars.reduce((sum, b) => sum + b.beats, 0);

  it('has the same notes at the same positions as the MusicXML sample', () => {
    expect(notesByBeat(midi.moments, midiBeats, endBeat)).toEqual(notesByBeat(xml.moments, xmlBeats, endBeat));
  });

  it('splits the hands by track, as MIDI has no voices (Rachmaninoff has four tracks, so by pitch)', () => {
    expect(midi.handsFrom).toBe(file.startsWith('rachmaninoff') ? 'pitch' : 'track');
  });

  it('reads the tempo and a bar length from the file', () => {
    expect(midi.timing.bpm).toBeGreaterThan(0);
    expect(midi.timing.bars[0]!.beats).toBe(file.startsWith('brahms') ? 3 : 4);
  });
});
