// @vitest-environment jsdom
/**
 * Task 22: each built-in sample, read with parseMusicXml and assessed with the
 * reach model the app uses, gives the chords that are too wide or a stretch
 * that are really in the file.
 *
 * Spans are the study's averages, 20.1 cm for women and 22.6 cm for men, and
 * the 17.0 and 18.0 cm the earlier default used (Boyle, Boyle & Booker 2015).
 * A chord is named `bar:beatOffset:hand`, with beatOffset counted from 0.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { problemBars } from '../components/ProblemList.tsx';
import { assessScore, type AssessedChord } from '../engine/xray.ts';
import { AVERAGE_SPAN_CM, computeHandReach } from '../reach/reachModel.ts';
import { parseMusicXml } from './musicXmlParser.ts';

const SAMPLES_DIR = `${resolve(dirname(fileURLToPath(import.meta.url)), '../../public/samples')}/`;

function assess(file: string, span: number): AssessedChord[] {
  const { moments } = parseMusicXml(readFileSync(`${SAMPLES_DIR}${file}`, 'utf8'));
  const reach = computeHandReach(span, 'conventional');
  return assessScore(moments, { right: reach, left: reach }, 'conventional');
}

const ids = (chords: AssessedChord[], status: AssessedChord['status']) =>
  chords.filter(c => c.status === status).map(c => c.id);

describe('Chopin, Op. 28 No. 15 ("Raindrop"), bars 1–12', () => {
  const file = 'chopin-op28-no15.xml';

  it('at 20.1 cm has eight chords too wide: seven right-hand tenths and wider, and one left-hand tenth', () => {
    const chords = assess(file, AVERAGE_SPAN_CM.woman);
    expect(ids(chords, 'unreachable')).toEqual([
      '3:0:right', // C4 G-flat 4 E-flat 5, a tenth
      '3:3:right', // D-flat 4 A-flat 4 F5, a tenth
      '4:0:right', // C4 A-flat 4 F5, an eleventh
      '4:3:right', // C4 G-flat 4 and the E-flat 5 that starts the run
      '7:0:right',
      '7:3:right',
      '8:0:right',
      '9:3:left', // D-flat 3 C-flat 4 F4, a tenth
    ]);
    expect(ids(chords, 'strain')).toEqual([]);
    const short = Object.fromEntries(chords.filter(c => c.status === 'unreachable').map(c => [c.id, c.shortfallCm.toFixed(2)]));
    expect(short['3:0:right']).toBe('0.35');
    expect(short['3:3:right']).toBe('2.65');
    expect(short['4:0:right']).toBe('3.80');
    expect(short['9:3:left']).toBe('2.65');
  });

  it('at 22.6 cm still has five chords too wide and three a stretch', () => {
    const chords = assess(file, AVERAGE_SPAN_CM.man);
    expect(ids(chords, 'unreachable')).toEqual(['3:3:right', '4:0:right', '7:3:right', '8:0:right', '9:3:left']);
    expect(ids(chords, 'strain')).toEqual(['3:0:right', '4:3:right', '7:0:right']);
  });
});

describe('the other samples', () => {
  it('Chopin, Op. 28 No. 20: three ninths too wide at 18.0 cm, a stretch at 20.1 cm', () => {
    expect(ids(assess('chopin-op28-no20.xml', 18), 'unreachable')).toEqual(['2:2:right', '6:1:right', '10:1:right']);
    const at201 = assess('chopin-op28-no20.xml', AVERAGE_SPAN_CM.woman);
    expect(ids(at201, 'unreachable')).toEqual([]);
    expect(ids(at201, 'strain')).toEqual(['2:2:right', '6:1:right', '10:1:right']);
  });

  it('Rachmaninoff, Op. 3 No. 2: nothing wider than an octave, so nothing too wide even at 17.0 cm', () => {
    const at17 = assess('rachmaninoff-op3-no2.xml', 17);
    expect(ids(at17, 'unreachable')).toEqual([]);
    expect(ids(at17, 'strain')).toHaveLength(142);
    expect(ids(assess('rachmaninoff-op3-no2.xml', 18), 'strain')).toHaveLength(142);
    expect(assess('rachmaninoff-op3-no2.xml', AVERAGE_SPAN_CM.woman).every(c => c.status === 'comfortable')).toBe(true);
  });

  it('Brahms, Op. 118 No. 2: the right-hand F-sharp 4 to A5 in bars 2 and 10 is too wide at 20.1 cm', () => {
    const chords = assess('brahms-op118-no2.xml', AVERAGE_SPAN_CM.woman);
    expect(ids(chords, 'unreachable')).toEqual(['2:0:right', '10:0:right']);
    expect(chords.filter(c => c.status === 'unreachable').map(c => c.shortfallCm.toFixed(2))).toEqual(['0.35', '0.35']);
    expect(ids(assess('brahms-op118-no2.xml', AVERAGE_SPAN_CM.man), 'unreachable')).toEqual([]);
  });
});

describe.each(['chopin-op28-no15.xml', 'chopin-op28-no20.xml', 'rachmaninoff-op3-no2.xml', 'brahms-op118-no2.xml'])(
  '%s',
  file => {
    it('is read as two staves, with no middle-C split', () => {
      expect(parseMusicXml(readFileSync(`${SAMPLES_DIR}${file}`, 'utf8')).singleStaffWarning).toBe(false);
    });

    it.each([17, 18, AVERAGE_SPAN_CM.woman, AVERAGE_SPAN_CM.man])(
      'at %s cm the problem list holds exactly the bars with a chord that is a stretch or too wide',
      span => {
        const chords = assess(file, span);
        const expected = new Set(chords.filter(c => c.status !== 'comfortable').map(c => `${c.bar}|${c.hand}|${c.status}`));
        const listed = problemBars(chords).map(p => `${p.bar}|${p.hand}|${p.status}`);
        expect(new Set(listed)).toEqual(expected);
        expect(listed).toHaveLength(expected.size);
      },
    );
  },
);
