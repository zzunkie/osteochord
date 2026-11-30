/**
 * Checks each built-in sample against the reference MIDI rendering of its
 * Mutopia LilyPond source (docs/sources/). A wrong transcription in
 * public/samples/ fails here.
 *
 * The comparison is per printed staff: notes on the upper staff against the
 * upper track, whatever hand plays them (see musicXmlParser.test.ts for hands).
 *
 * The comparison covers the first `lastMeasure` measures. Measure numbers
 * follow the LilyPond source: Rachmaninoff's pickup is measure 1, Brahms's
 * pickup is measure 0 and bar 1 is the first full measure.
 *
 * Raindrop (Chopin, Op. 28 No. 15) has the two things a plain onset check
 * would miss: grace notes (bar 4 before the run, bar 11 before beat 4) and a
 * run of seven eighths in the time of two (bar 4, beat 4). The grace notes
 * must sound just before their main note in the reference, and each note of
 * the run must start within a tick of k/7 of the beat.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compareSampleToMidi, ONSET_TOLERANCE_QUARTERS, readMidi, readMusicXml } from './sampleCheck.ts';

const SAMPLES_DIR = fileURLToPath(new URL('../../public/samples/', import.meta.url));
const SOURCES_DIR = fileURLToPath(new URL('../../docs/sources/', import.meta.url));

interface SampleCase {
  name: string;
  xml: string;
  midi: string;
  lastMeasure: number;
  measureCount: number;
  /** Grace notes in the compared measures. */
  graceNotes: number;
}

const SAMPLES: SampleCase[] = [
  { name: 'Brahms, Op. 39 No. 15', xml: 'brahms-op39-no15.xml', midi: 'brahms-op39-no15.mid', lastMeasure: 16, measureCount: 16, graceNotes: 0 },
  { name: 'Chopin, Op. 28 No. 15', xml: 'chopin-op28-no15.xml', midi: 'chopin-op28-no15.mid', lastMeasure: 12, measureCount: 12, graceNotes: 4 },
  { name: 'Chopin, Op. 28 No. 20', xml: 'chopin-op28-no20.xml', midi: 'chopin-op28-no20.mid', lastMeasure: 13, measureCount: 13, graceNotes: 0 },
  { name: 'Rachmaninoff, Op. 3 No. 2', xml: 'rachmaninoff-op3-no2.xml', midi: 'rachmaninoff-op3-no2.mid', lastMeasure: 13, measureCount: 13, graceNotes: 0 },
  { name: 'Brahms, Op. 118 No. 2', xml: 'brahms-op118-no2.xml', midi: 'brahms-op118-no2.mid', lastMeasure: 16, measureCount: 17, graceNotes: 0 },
];

describe.each(SAMPLES)('$name', (sample) => {
  const xml = readFileSync(`${SAMPLES_DIR}${sample.xml}`, 'utf8');
  const midi = new Uint8Array(readFileSync(`${SOURCES_DIR}${sample.midi}`));

  it('is a two-staff score with the expected number of measures', () => {
    const result = compareSampleToMidi(xml, midi, sample.lastMeasure);
    expect(result.staves).toBe(2);
    expect(result.measureCount).toBe(sample.measureCount);
  });

  it('matches the reference MIDI onset and pitch for every note in the first measures', () => {
    const result = compareSampleToMidi(xml, midi, sample.lastMeasure);
    expect(result.problems).toEqual([]);
    expect(result.differences).toEqual([]);
    expect(result.xmlNoteCount).toBeGreaterThan(0);
    expect(result.graceNoteCount).toBe(sample.graceNotes);
  });
});

describe('Chopin, Op. 28 No. 15: grace notes and the run in bar 4', () => {
  const xml = readFileSync(`${SAMPLES_DIR}chopin-op28-no15.xml`, 'utf8');
  const midi = new Uint8Array(readFileSync(`${SOURCES_DIR}chopin-op28-no15.mid`));
  const read = readMusicXml(xml, 12);
  const reference = readMidi(midi, read.endQuarters);
  const names = (ps: number[]) => ps.join(' ');

  it('has a slashed grace E-flat before the run and three grace notes before bar 11, beat 4', () => {
    // Bar 4 beat 4 is 15 quarters from the start; bar 11 beat 4 is 43.
    expect(read.graceNotes).toEqual([
      { before: 15, midi: 75, staff: 1 },
      { before: 43, midi: 71, staff: 1 },
      { before: 43, midi: 70, staff: 1 },
      { before: 43, midi: 68, staff: 1 },
    ]);
    // The reference plays them just before the beat, in that order.
    const before = (onset: number) =>
      reference.filter(r => r.onset > onset - 0.5 && r.onset < onset - ONSET_TOLERANCE_QUARTERS).map(r => r.midi);
    expect(names(before(15))).toBe('75');
    expect(names(before(43))).toBe('71 70 68');
  });

  it('plays the seven notes of the run at k/7 of beat 4 in bar 4, matching the reference within a tick', () => {
    const run = read.notes.filter(x => x.onset >= 15 && x.onset < 16 && x.midi >= 74).sort((a, b) => a.onset - b.onset);
    expect(names(run.map(x => x.midi))).toBe('75 77 75 74 75 77 78');
    run.forEach((x, k) => {
      expect(x.onset).toBeCloseTo(15 + k / 7, 6);
      const match = reference.find(r => r.midi === x.midi && Math.abs(r.onset - x.onset) <= ONSET_TOLERANCE_QUARTERS);
      expect(match, `run note ${k + 1}`).toBeDefined();
    });
  });
});
