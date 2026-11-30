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

describe('Brahms, Waltz Op. 39 No. 15, bars 1–16 (the default sample)', () => {
  const file = 'brahms-op39-no15.xml';

  it('at 20.1 cm has six left-hand tenths too wide, on beat 3 of bars 5, 6, 7, 13, 14 and 15', () => {
    const chords = assess(file, AVERAGE_SPAN_CM.woman);
    expect(ids(chords, 'unreachable')).toEqual([
      '5:2:left', // A-flat 2, E-flat 3, C4
      '6:2:left',
      '7:2:left', // G2, F3, B3
      '13:2:left',
      '14:2:left',
      '15:2:left',
    ]);
    expect(ids(chords, 'strain')).toEqual([]);
    const byId = new Map(chords.map(c => [c.id, c]));
    expect(byId.get('5:2:left')!.shortfallCm.toFixed(2)).toBe('2.65');
    expect(byId.get('7:2:left')!.shortfallCm.toFixed(2)).toBe('1.50');
    const { moments } = parseMusicXml(readFileSync(`${SAMPLES_DIR}${file}`, 'utf8'));
    const notesAt = (bar: number, beat: number) =>
      moments.find(m => m.bar === bar && m.beatOffset === beat)!.left!.notes.map(n => n.pitch).sort((a, b) => a - b);
    expect(notesAt(5, 2)).toEqual([44, 51, 60]);
    expect(notesAt(7, 2)).toEqual([43, 53, 59]);
  });

  it('at 18.0 cm the same six are too wide and eight chords are a stretch', () => {
    const chords = assess(file, 18);
    expect(ids(chords, 'unreachable')).toEqual(['5:2:left', '6:2:left', '7:2:left', '13:2:left', '14:2:left', '15:2:left']);
    expect(ids(chords, 'strain')).toEqual(['3:1:left', '5:1:left', '6:1:left', '7:0:right', '11:1:left', '13:1:left', '14:1:left', '15:0:right']);
  });

  it('at 22.6 cm the A-flat 2 to C4 tenths are still too wide and the G2 to B3 tenths are a stretch', () => {
    const chords = assess(file, AVERAGE_SPAN_CM.man);
    expect(ids(chords, 'unreachable')).toEqual(['5:2:left', '6:2:left', '13:2:left', '14:2:left']);
    expect(ids(chords, 'strain')).toEqual(['7:2:left', '15:2:left']);
  });
});

describe('Chopin, Op. 28 No. 15 ("Raindrop"), bars 1–12', () => {
  const file = 'chopin-op28-no15.xml';

  it('reads the left-hand notes printed on the upper staff in bars 3, 4, 7 and 8 as left hand', () => {
    const { moments } = parseMusicXml(readFileSync(`${SAMPLES_DIR}${file}`, 'utf8'));
    const at = (bar: number, beat: number) => moments.find(m => m.bar === bar && m.beatOffset === beat)!;
    const sorted = (c: { notes: { pitch: number }[] } | null) => (c ? c.notes.map(n => n.pitch).sort((a, b) => a - b) : []);
    // Bar 3, beat 1: the right hand plays E-flat 5; the left hand plays G-flat 4 and holds C4.
    expect(sorted(at(3, 0).right)).toEqual([75]);
    expect(sorted(at(3, 0).left)).toEqual([60, 66]);
    // Bar 3, beat 4: the right hand plays F5; the left hand plays D-flat 4 and A-flat 4.
    expect(sorted(at(3, 3).right)).toEqual([77]);
    expect(sorted(at(3, 3).left)).toEqual([61, 68]);
    // Bar 4, beat 1: right F5; left A-flat 4 and C4.
    expect(sorted(at(4, 0).right)).toEqual([77]);
    expect(sorted(at(4, 0).left)).toEqual([60, 68]);
  });

  it('has one chord too wide at every span from 17.0 to 22.6 cm: the left-hand tenth in bar 9', () => {
    for (const span of [17, 18, AVERAGE_SPAN_CM.woman, AVERAGE_SPAN_CM.man]) {
      const chords = assess(file, span);
      expect(ids(chords, 'unreachable')).toEqual(['9:3:left']); // D-flat 3, C-flat 4, F4
      expect(ids(chords, 'strain')).toEqual([]);
    }
    expect(assess(file, AVERAGE_SPAN_CM.woman).find(c => c.id === '9:3:left')!.shortfallCm.toFixed(2)).toBe('2.65');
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

describe.each(['brahms-op39-no15.xml', 'chopin-op28-no15.xml', 'chopin-op28-no20.xml', 'rachmaninoff-op3-no2.xml', 'brahms-op118-no2.xml'])(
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
