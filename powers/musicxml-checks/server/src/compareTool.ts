/**
 * compare_musicxml_to_midi: the onset and pitch comparison from
 * src/score/sampleCheck.ts, run on two files.
 */

import { compareSampleToMidi, type SampleComparison } from '../../../../src/score/sampleCheck.ts';
import { readMidiFile, readXmlFile } from './files.ts';

export type CompareInput = {
  xmlPath: string;
  midiPath: string;
  /** Last measure number to compare, as printed in the MusicXML `number` attribute. */
  bars: number;
  /** How many differences to list. Default 10. */
  maxDifferences?: number;
};

export type CompareResult = SampleComparison & { bars: number };

export function compareMusicXmlToMidi(input: CompareInput): CompareResult {
  if (!Number.isInteger(input.bars) || input.bars < 0) throw new Error('bars must be a whole number of 0 or more.');
  const max = input.maxDifferences ?? 10;
  if (!Number.isInteger(max) || max < 1) throw new Error('maxDifferences must be a whole number of 1 or more.');
  const xml = readXmlFile(input.xmlPath);
  const midi = readMidiFile(input.midiPath);
  return { ...compareSampleToMidi(xml, midi, input.bars, max), bars: input.bars };
}

export function formatCompare(r: CompareResult): string {
  const lines = [
    `${r.ok ? 'MATCH' : 'DIFFERENT'}: measures up to number ${r.bars}`,
    `XML notes ${r.xmlNoteCount}, reference MIDI notes ${r.midiNoteCount}, grace notes matched ${r.graceNoteCount}`,
    `${r.measureCount} measures, ${r.staves} staves`,
  ];
  if (r.problems.length) lines.push('Structural problems:', ...r.problems.map((p) => `  - ${p}`));
  if (r.differences.length) lines.push('Differences:', ...r.differences.map((d) => `  - ${d}`));
  return lines.join('\n');
}
