// @vitest-environment jsdom
/**
 * Task 22: each built-in sample, read with parseMusicXml and assessed with the
 * reach model the app uses, gives the chords that are too wide or a stretch
 * that are really in the file.
 *
 * A chord counts together with the notes its hand still holds from earlier, and
 * a chord at most 0.25 cm (0.1 inch, the paper's precision) beyond the span is a
 * stretch, not too wide. Where a chord is wide only because of a held note, the
 * test says which note.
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
  const { moments, timing } = parseMusicXml(readFileSync(`${SAMPLES_DIR}${file}`, 'utf8'));
  const reach = computeHandReach(span, 'conventional');
  return assessScore(moments, { right: reach, left: reach }, 'conventional', timing);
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

  it('at 22.6 cm the A-flat 2 to C4 tenths are 0.15 cm short, inside the 0.25 cm the paper measures to, so all six are a stretch', () => {
    const chords = assess(file, AVERAGE_SPAN_CM.man);
    expect(ids(chords, 'unreachable')).toEqual([]);
    expect(ids(chords, 'strain')).toEqual(['5:2:left', '6:2:left', '7:2:left', '13:2:left', '14:2:left', '15:2:left']);
    const byId = new Map(chords.map(c => [c.id, c]));
    expect(byId.get('5:2:left')!.shortfallCm).toBeCloseTo(0.15, 6);
    expect(byId.get('7:2:left')!.shortfallCm).toBe(0);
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

  it('has the left-hand tenth in bar 9 too wide from 17.0 to 20.1 cm, and 0.15 cm short (a stretch) at 22.6 cm', () => {
    for (const span of [17, 18, AVERAGE_SPAN_CM.woman]) {
      expect(ids(assess(file, span), 'unreachable')).toContain('9:3:left'); // D-flat 3, C-flat 4, F4
    }
    expect(assess(file, AVERAGE_SPAN_CM.woman).find(c => c.id === '9:3:left')!.shortfallCm.toFixed(2)).toBe('2.65');
    const at226 = assess(file, AVERAGE_SPAN_CM.man);
    expect(ids(at226, 'unreachable')).toEqual([]);
    expect(ids(at226, 'strain')).toEqual(['9:3:left']);
  });

  // Bars 3 and 7: the left hand holds B-flat 4 (A#4, two beats from beat 2) and plays A-flat 3 (G#3)
  // eighths under it. The eighths are a ninth below the held note: too wide at 17 and 18 cm, a
  // stretch at 20.1 cm, comfortable at 22.6 cm. A chord alone would not show this.
  it('finds the left hand holding B-flat 4 while it plays the A-flat 3 eighths in bars 3 and 7', () => {
    const wide = (span: number) => ids(assess(file, span), 'unreachable');
    const heldNote = (span: number, id: string) => assess(file, span).find(c => c.id === id)!.held;
    for (const span of [17, 18]) {
      expect(wide(span)).toEqual(['3:1:left', '3:1.5:left', '3:2:left', '3:2.5:left', '7:1:left', '7:1.5:left', '7:2:left', '7:2.5:left', '9:3:left']);
    }
    expect(heldNote(18, '3:1.5:left')).toEqual([70]); // B-flat 4, written A#4
    expect(heldNote(18, '3:1:left')).toEqual([56]);   // the A-flat 3 struck at beat 1.5 is still held when B-flat 4 is struck at beat 2
    expect(ids(assess(file, AVERAGE_SPAN_CM.woman), 'strain')).toEqual([
      '3:1:left', '3:1.5:left', '3:2:left', '3:2.5:left', '7:1:left', '7:1.5:left', '7:2:left', '7:2.5:left',
    ]);
    expect(ids(assess(file, AVERAGE_SPAN_CM.man), 'strain')).toEqual(['9:3:left']);
  });
});

describe('the other samples', () => {
  it('Chopin, Op. 28 No. 20: three ninths too wide at 18.0 cm, a stretch at 20.1 cm', () => {
    expect(ids(assess('chopin-op28-no20.xml', 18), 'unreachable')).toEqual(['2:2:right', '6:1:right', '10:1:right']);
    const at201 = assess('chopin-op28-no20.xml', AVERAGE_SPAN_CM.woman);
    expect(ids(at201, 'unreachable')).toEqual([]);
    expect(ids(at201, 'strain')).toEqual(['2:2:right', '6:1:right', '10:1:right']);
  });

  // No chord of this score is wider than an octave on its own. Every problem is a long bass or inner
  // note that is written held (C#1 for six beats, say) while the same hand strikes chords above it.
  // The staccato quarters of bars 3 to 12 are marked in the file, so the finger is off them by the
  // next eighth and they are not counted as held.
  it('Rachmaninoff, Op. 3 No. 2: no chord is too wide by itself; every problem is a note the hand is still holding', () => {
    for (const [span, tooWide, strain] of [[17, 64, 84], [18, 64, 84], [AVERAGE_SPAN_CM.woman, 63, 1], [AVERAGE_SPAN_CM.man, 62, 1]] as const) {
      const chords = assess('rachmaninoff-op3-no2.xml', span);
      const wide = chords.filter(c => c.status === 'unreachable');
      expect(wide).toHaveLength(tooWide);
      expect(wide.every(c => (c.held ?? []).length > 0)).toBe(true);
      expect(ids(chords, 'strain')).toHaveLength(strain);
    }
    // Bar 3, beat 1.5, left hand: C#1 is held from bar 2 while the chord above it is struck.
    const first = assess('rachmaninoff-op3-no2.xml', 17).find(c => c.id === '3:0.5:left')!;
    expect(first.status).toBe('unreachable');
    expect(first.held).toEqual([25]);
  });

  it('Brahms, Op. 118 No. 2: the right-hand F-sharp 4 to A5 in bars 2 and 10 is too wide at 20.1 cm, 0.35 cm short', () => {
    const chords = assess('brahms-op118-no2.xml', AVERAGE_SPAN_CM.woman);
    const alone = chords.filter(c => c.status === 'unreachable' && (c.held ?? []).length === 0);
    expect(alone.map(c => c.id)).toEqual(['2:0:right', '10:0:right']);
    expect(alone.map(c => c.shortfallCm.toFixed(2))).toEqual(['0.35', '0.35']);
    // At 22.6 cm they are inside the edge of reach (a stretch).
    const man = assess('brahms-op118-no2.xml', AVERAGE_SPAN_CM.man);
    expect(ids(man, 'strain')).toEqual(['2:0:right', '10:0:right']);
  });

  // Bar 1 beat 2: the right hand holds D5 and plays chords below it. That is too wide at 20.1 cm and
  // at 22.6 cm, which no chord shows by itself.
  it('Brahms, Op. 118 No. 2: the right hand holds D5 while it plays below it in bars 1, 5, 9 and 13', () => {
    for (const span of [AVERAGE_SPAN_CM.woman, AVERAGE_SPAN_CM.man]) {
      const heldD5 = assess('brahms-op118-no2.xml', span).filter(c => c.status === 'unreachable' && (c.held ?? []).includes(74));
      expect(heldD5.map(c => c.id)).toEqual(['1:1:right', '1:1.5:right', '5:1:right', '5:1.5:right', '9:1:right', '9:1.5:right', '13:1:right', '13:1.5:right']);
    }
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
