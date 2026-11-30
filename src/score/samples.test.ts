/**
 * Checks each built-in sample against the reference MIDI rendering of its
 * Mutopia LilyPond source (docs/sources/). A wrong transcription in
 * public/samples/ fails here.
 *
 * The comparison covers the first `lastMeasure` measures. Measure numbers
 * follow the LilyPond source: Rachmaninoff's pickup is measure 1, Brahms's
 * pickup is measure 0 and bar 1 is the first full measure.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compareSampleToMidi } from './sampleCheck.ts';

const SAMPLES_DIR = fileURLToPath(new URL('../../public/samples/', import.meta.url));
const SOURCES_DIR = fileURLToPath(new URL('../../docs/sources/', import.meta.url));

interface SampleCase {
  name: string;
  xml: string;
  midi: string;
  lastMeasure: number;
  measureCount: number;
}

const SAMPLES: SampleCase[] = [
  { name: 'Chopin, Op. 28 No. 20', xml: 'chopin-op28-no20.xml', midi: 'chopin-op28-no20.mid', lastMeasure: 13, measureCount: 13 },
  { name: 'Rachmaninoff, Op. 3 No. 2', xml: 'rachmaninoff-op3-no2.xml', midi: 'rachmaninoff-op3-no2.mid', lastMeasure: 13, measureCount: 13 },
  { name: 'Brahms, Op. 118 No. 2', xml: 'brahms-op118-no2.xml', midi: 'brahms-op118-no2.mid', lastMeasure: 16, measureCount: 17 },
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
  });
});
