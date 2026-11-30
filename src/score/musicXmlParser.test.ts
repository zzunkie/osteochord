// @vitest-environment jsdom
/**
 * Tests for the MusicXML parser: small scores that isolate each feature, and
 * the built-in samples.
 *
 * The samples are also checked against two independent sources: the notes read
 * by `sampleCheck.ts` (which the reference MIDI already validated) and the
 * upper and lower tracks of the reference MIDI itself.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Midi } from '@tonejs/midi';
import { readScoreModel } from './musicXmlModel.ts';
import { parseMusicXml, ParseError, readVoiceHands } from './musicXmlParser.ts';
import { parseXml } from './xml.ts';
import { matchNotes, readMusicXml, type SoundingNote } from './sampleCheck.ts';
import { n, score } from './testScores.ts';
import type { Moment } from '../engine/types.ts';

const pitches = (chord: Moment['right']): number[] => (chord ? chord.notes.map(x => x.pitch) : []);

// ---------------------------------------------------------------------------
// Two staves, single staff, errors
// ---------------------------------------------------------------------------

describe('two-staff score', () => {
  const xml = score(
    [
      n('C', 4, 16, { staff: 1 }) + n('E', 4, 16, { staff: 1, chord: true }) + n('G', 4, 16, { staff: 1, chord: true }) +
        `<backup><duration>16</duration></backup>` +
        n('C', 2, 16, { staff: 2, voice: 2 }),
    ],
    { staves: 2 },
  );

  it('maps staff 1 to the right hand and staff 2 to the left, one chord per hand per moment', () => {
    const { moments, singleStaffWarning } = parseMusicXml(xml);
    expect(singleStaffWarning).toBe(false);
    expect(moments[0]!.bar).toBe(1);
    expect(moments[0]!.beatOffset).toBe(0);
    expect(pitches(moments[0]!.right)).toEqual([60, 64, 67]);
    expect(pitches(moments[0]!.left)).toEqual([36]);
    expect(moments[0]!.right!.hand).toBe('right');
    expect(moments[0]!.left!.hand).toBe('left');
  });
});

describe('hands follow voices, not the printed staff', () => {
  // Bar 1 of each case is 4/4 with divisions 4: a quarter is 4, the bar is 16.
  const back = (d: number) => `<backup><duration>${d}</duration></backup>`;
  const fwd = (d: number) => `<forward><duration>${d}</duration></forward>`;

  it('a left-hand note printed on the upper staff stays left hand and does not join the right-hand chord', () => {
    // Right hand: E-flat 5 (voice 1). Left hand, voice 5: G-flat 4 printed on staff 1, then A-flat 3 on staff 2.
    const xml = score(
      [
        n('E', 5, 16, { alter: -1, staff: 1, voice: 1 }) + back(16) +
          n('G', 4, 4, { alter: -1, staff: 1, voice: 5 }) + n('A', 3, 4, { alter: -1, staff: 2, voice: 5 }) +
          n('A', 3, 4, { alter: -1, staff: 2, voice: 5 }) + n('A', 3, 4, { alter: -1, staff: 2, voice: 5 }),
      ],
      { staves: 2 },
    );
    const { moments, handsFrom } = parseMusicXml(xml);
    expect(handsFrom).toBe('voice');
    expect(pitches(moments[0]!.right)).toEqual([75]);
    expect(pitches(moments[0]!.left)).toEqual([66]);
    expect(moments.slice(1).every(m => m.right === null)).toBe(true);
  });

  it('a right-hand voice that dips to the lower staff stays right hand', () => {
    const xml = score(
      [
        n('D', 5, 4, { staff: 1, voice: 1 }) + n('A', 3, 4, { staff: 2, voice: 1 }) + n('F', 4, 8, { staff: 1, voice: 1 }) + back(16) +
          n('A', 1, 16, { staff: 2, voice: 5 }),
      ],
      { staves: 2 },
    );
    const { moments } = parseMusicXml(xml);
    expect(pitches(moments[1]!.right)).toEqual([57]);
    expect(moments[1]!.left).toBeNull();
    expect(pitches(moments[0]!.left)).toEqual([33]);
  });

  it('counts unprinted rests: a voice whose notes are all on the upper staff but whose rests are on the lower one is left hand', () => {
    const xml = score(
      [
        n('C', 5, 16, { staff: 1, voice: 1 }) + back(16) +
          n('C', 3, 16, { staff: 2, voice: 5 }) + back(16) +
          n('', 0, 4, { rest: true, staff: 2, voice: 8 }) + n('B', 4, 8, { alter: -1, staff: 1, voice: 8 }) + n('', 0, 4, { rest: true, staff: 2, voice: 8 }),
      ],
      { staves: 2 },
    );
    const { moments } = parseMusicXml(xml);
    const at1 = moments.find(m => m.beatOffset === 1)!;
    expect(pitches(at1.left)).toEqual([70]);
    expect(at1.right).toBeNull();
  });

  it('reads a voice number used on both staves at once as two lines, one per staff', () => {
    // Voice 1 on staff 1 and voice 1 on staff 2 at the same time, as some programs write.
    const xml = score(
      [
        n('C', 5, 8, { staff: 1, voice: 1 }) + n('D', 5, 8, { staff: 1, voice: 1 }) + back(16) +
          n('C', 3, 8, { staff: 2, voice: 1 }) + n('G', 2, 8, { staff: 2, voice: 1 }),
        n('E', 5, 8, { staff: 1, voice: 1 }) + back(8) + fwd(8) + n('F', 2, 8, { staff: 2, voice: 1 }),
      ],
      { staves: 2 },
    );
    const { moments } = parseMusicXml(xml);
    expect(pitches(moments[0]!.right)).toEqual([72]);
    expect(pitches(moments[0]!.left)).toEqual([48]);
    expect(pitches(moments[1]!.right)).toEqual([74]);
    expect(pitches(moments[1]!.left)).toEqual([43]);
    // Bar 2 has no overlap of its own, but voice 1 is already known to be two lines.
    expect(pitches(moments[3]!.left)).toEqual([41]);
  });

  it('lists the hand of every printed staff and voice for the score viewer', () => {
    const xml = score(
      [
        n('E', 5, 16, { staff: 1, voice: 1 }) + back(16) +
          n('G', 4, 4, { staff: 1, voice: 5 }) + n('A', 3, 4, { staff: 2, voice: 5 }) + n('A', 3, 8, { staff: 2, voice: 5 }),
      ],
      { staves: 2 },
    );
    expect(readVoiceHands(xml)).toEqual({ '1|1': 'right', '1|5': 'left', '2|5': 'left' });
  });
});

describe('one-staff score', () => {
  const xml = score([n('C', 4, 4) + n('B', 3, 4) + n('C', 2, 4, { chord: false }) + n('G', 5, 4)]);

  it('splits the hands at middle C and sets the warning', () => {
    const { moments, singleStaffWarning } = parseMusicXml(xml);
    expect(singleStaffWarning).toBe(true);
    expect(pitches(moments[0]!.right)).toEqual([60]);
    expect(moments[0]!.left).toBeNull();
    expect(moments[1]!.right).toBeNull();
    expect(pitches(moments[1]!.left)).toEqual([59]);
    expect(pitches(moments[3]!.right)).toEqual([79]);
  });

  it('puts simultaneous notes either side of middle C in different hands', () => {
    const chord = score([n('E', 3, 4) + n('G', 4, 4, { chord: true })]);
    const [moment] = parseMusicXml(chord).moments;
    expect(pitches(moment!.left)).toEqual([52]);
    expect(pitches(moment!.right)).toEqual([67]);
  });
});

describe('error path', () => {
  it('throws ParseError for text that is not XML', () => {
    expect(() => parseMusicXml('this is not xml')).toThrow(ParseError);
    expect(() => parseMusicXml('<score-partwise><part></score-partwise>')).toThrow(/not valid XML/);
  });

  it('throws ParseError for an empty file', () => {
    expect(() => parseMusicXml('')).toThrow(ParseError);
    expect(() => parseMusicXml('  \n ')).toThrow(/empty/);
  });

  it('names the problem for XML that is not a MusicXML score', () => {
    expect(() => parseMusicXml('<html><body/></html>')).toThrow(/not a MusicXML score/);
  });

  it('asks for a partwise export when given a timewise score', () => {
    expect(() => parseMusicXml('<score-timewise version="3.1"/>')).toThrow(/partwise/);
  });

  it('rejects a score with several parts', () => {
    const two = score([n('C', 4, 16)]).replace('</part>', '</part><part id="P2"><measure number="1"/></part>');
    expect(() => parseMusicXml(two)).toThrow(/2 parts/);
  });

  it('rejects a score with more than two staves', () => {
    expect(() => parseMusicXml(score([n('C', 4, 16, { staff: 3 })], { staves: 3 }))).toThrow(/3 staves/);
  });

  it('rejects a score with no notes', () => {
    expect(() => parseMusicXml(score([n('C', 4, 16, { rest: true })]))).toThrow(/no notes/);
  });

  it('names the bar when a backup runs past the start of the bar', () => {
    const bad = score([n('C', 4, 4) + `<backup><duration>8</duration></backup>` + n('D', 4, 4)]);
    expect(() => parseMusicXml(bad)).toThrow(/Bar 1.*backup/);
  });

  it('names the bar for a pitch that cannot be read', () => {
    const bad = score([n('H', 4, 16)]);
    expect(() => parseMusicXml(bad)).toThrow(/Bar 1.*pitch/);
  });

  it('is a subclass of Error with its own name', () => {
    try {
      parseMusicXml('nope');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(Error);
      expect((err as Error).name).toBe('ParseError');
    }
  });
});

// ---------------------------------------------------------------------------
// Voices, backup and forward
// ---------------------------------------------------------------------------

describe('several voices per staff', () => {
  // Staff 1, voice 1: C5 D5 E5(half). Voice 2 after a backup: G4(half) E4(half).
  // Staff 2, voice 3 after another backup: a forward of one beat, then C3.
  const xml = score(
    [
      n('C', 5, 4, { staff: 1 }) + n('D', 5, 4, { staff: 1 }) + n('E', 5, 8, { staff: 1 }) +
        `<backup><duration>16</duration></backup>` +
        n('G', 4, 8, { staff: 1, voice: 2 }) + n('E', 4, 8, { staff: 1, voice: 2 }) +
        `<backup><duration>16</duration></backup>` +
        `<forward><duration>4</duration><voice>3</voice><staff>2</staff></forward>` +
        n('C', 3, 12, { staff: 2, voice: 3 }),
    ],
    { staves: 2 },
  );
  const { moments, timing } = parseMusicXml(xml);

  it('puts voices that start together in one chord', () => {
    expect(moments.map(m => m.beatOffset)).toEqual([0, 1, 2]);
    expect(pitches(moments[0]!.right)).toEqual([72, 67]);
    expect(pitches(moments[1]!.right)).toEqual([74]);
    expect(pitches(moments[2]!.right)).toEqual([76, 64]);
  });

  it('keeps each note its own duration', () => {
    expect(moments[0]!.right!.notes.map(x => x.durationBeats)).toEqual([1, 2]);
    expect(moments[2]!.right!.notes.map(x => x.durationBeats)).toEqual([2, 2]);
  });

  it('moves the cursor with forward', () => {
    expect(moments[1]!.beatOffset).toBe(1);
    expect(pitches(moments[1]!.left)).toEqual([48]);
    expect(moments[1]!.left!.notes[0]!.durationBeats).toBe(3);
    expect(moments[0]!.left).toBeNull();
  });

  it('measures the bar from what its voices fill', () => {
    expect(timing.bars).toEqual([{ bar: 1, beats: 4 }]);
  });
});

describe('chords', () => {
  it('counts every chord member once and keeps the order of the file', () => {
    const xml = score([
      n('E', 4, 4) + n('C', 4, 4, { chord: true }) + n('G', 4, 4, { chord: true }) + n('A', 4, 12),
    ]);
    const { moments } = parseMusicXml(xml);
    expect(moments).toHaveLength(2);
    expect(pitches(moments[0]!.right)).toEqual([64, 60, 67]);
    expect(pitches(moments[1]!.right)).toEqual([69]);
  });

  it('reads sharps and flats from alter', () => {
    const xml = score([n('F', 4, 8, { alter: 1 }) + n('B', 3, 8, { alter: -1, staff: 1 })]);
    expect(pitches(parseMusicXml(xml).moments[0]!.right)).toEqual([66]);
    expect(pitches(parseMusicXml(xml).moments[1]!.left)).toEqual([58]);
  });
});

// ---------------------------------------------------------------------------
// Ties, grace notes, pickups, tempo
// ---------------------------------------------------------------------------

describe('ties', () => {
  it('counts a tied note once, at its first onset, with the length of the whole tie', () => {
    const xml = score([
      n('C', 4, 16, { tie: 'start' }),
      n('C', 4, 8, { tie: 'both' }) + n('C', 4, 8, { tie: 'stop' }),
    ]);
    const { moments } = parseMusicXml(xml);
    expect(moments).toHaveLength(1);
    expect(moments[0]!.right!.notes).toEqual([{ pitch: 60, durationBeats: 8 }]);
  });

  it('keeps a note without a matching tie start as an attack', () => {
    const xml = score([n('C', 4, 8, { tie: 'stop' }) + n('D', 4, 8)]);
    expect(parseMusicXml(xml).moments).toHaveLength(2);
  });

  it('does not tie across different pitches', () => {
    const xml = score([n('C', 4, 16, { tie: 'start' }), n('D', 4, 16, { tie: 'stop' })]);
    expect(parseMusicXml(xml).moments).toHaveLength(2);
  });

  it('reads a tie written only as a notation', () => {
    const start = n('C', 4, 16).replace('</note>', '<notations><tied type="start"/></notations></note>');
    const stop = n('C', 4, 16).replace('</note>', '<notations><tied type="stop"/></notations></note>');
    const { moments } = parseMusicXml(score([start, stop]));
    expect(moments).toHaveLength(1);
    expect(moments[0]!.right!.notes[0]!.durationBeats).toBe(8);
  });
});

describe('grace notes', () => {
  const xml = score([
    n('D', 5, 0, { grace: true }) + n('C', 5, 4) +
      n('B', 4, 0, { grace: true }) + n('B', 4, 0, { grace: true, chord: true }) + n('E', 5, 12),
  ]);
  const { moments } = parseMusicXml(xml);

  it('leaves grace notes out of the moments', () => {
    expect(moments.map(m => pitches(m.right))).toEqual([[72], [76]]);
  });

  it('does not let grace notes move later notes', () => {
    expect(moments.map(m => m.beatOffset)).toEqual([0, 1]);
  });
});

describe('pickup measure', () => {
  const xml = score(
    [n('G', 4, 4), n('C', 5, 16), n('D', 5, 16)],
    {},
    ['0', '1', '2'],
  ).replace('<measure number="0">', '<measure number="0" implicit="yes">');
  const { moments, timing } = parseMusicXml(xml);

  it('keeps the printed number of the pickup bar', () => {
    expect(moments.map(m => m.bar)).toEqual([0, 1, 2]);
  });

  it('gives the pickup the length of its notes, not the time signature', () => {
    expect(timing.bars).toEqual([
      { bar: 0, beats: 1 },
      { bar: 1, beats: 4 },
      { bar: 2, beats: 4 },
    ]);
  });

  it('numbers measures 1, 2, 3 when the printed numbers cannot be used', () => {
    const odd = score([n('C', 4, 16), n('D', 4, 16)], {}, ['12a', '12b']);
    expect(parseMusicXml(odd).moments.map(m => m.bar)).toEqual([1, 2]);
    const repeated = score([n('C', 4, 16), n('D', 4, 16)], {}, ['1', '1']);
    expect(parseMusicXml(repeated).moments.map(m => m.bar)).toEqual([1, 2]);
  });
});

describe('timing', () => {
  it('uses the tempo the score gives, or 80 when it gives none', () => {
    expect(parseMusicXml(score([n('C', 4, 16)], { tempo: 96 })).timing.bpm).toBe(96);
    expect(parseMusicXml(score([n('C', 4, 16)])).timing.bpm).toBe(80);
  });

  it('measures bars in quarter notes whatever the time signature', () => {
    const xml = score([n('C', 4, 4) + n('D', 4, 4) + n('E', 4, 4)], { beats: 3, beatType: 4 });
    expect(parseMusicXml(xml).timing.bars).toEqual([{ bar: 1, beats: 3 }]);
    const compound = score([n('C', 4, 12, { rest: false })], { beats: 6, beatType: 8 });
    expect(parseMusicXml(compound).timing.bars).toEqual([{ bar: 1, beats: 3 }]);
  });

  it('follows a change of divisions inside a score', () => {
    const second = score([''], { divisions: 2 })
      .match(/<attributes>.*<\/attributes>/)![0];
    const xml = score([n('C', 4, 16), n('D', 4, 8)]).replace(
      /(<measure number="2">)/,
      `$1${second}`,
    );
    const { moments, timing } = parseMusicXml(xml);
    expect(moments[1]!.right!.notes[0]!.durationBeats).toBe(4);
    expect(timing.bars).toEqual([{ bar: 1, beats: 4 }, { bar: 2, beats: 4 }]);
  });
});

// ---------------------------------------------------------------------------
// The built-in samples
// ---------------------------------------------------------------------------

// jsdom replaces the global URL, so build the paths from the file path as a string.
const HERE = dirname(fileURLToPath(import.meta.url));
const SAMPLES_DIR = `${resolve(HERE, '../../public/samples')}/`;
const SOURCES_DIR = `${resolve(HERE, '../../docs/sources')}/`;

type SampleCase = {
  file: string;
  name: string;
  /** Number of `<measure>` elements, pickup included. */
  measures: number;
  firstBar: number;
  lastBar: number;
  /** Moments with a chord in each hand. */
  rightMoments: number;
  leftMoments: number;
  totalMoments: number;
  /** Length in quarter notes of the pickup bar, and of every other bar. */
  pickupBeats: number;
  barBeats: number;
  /** Reference MIDI tracks of the upper and lower staff. */
  upperTracks: number[];
  lowerTracks: number[];
  /**
   * Notes printed on the other hand's staff, from the LilyPond source, as
   * `bar:beatOffset:midi:hand`. Every other note is played by the hand of the
   * staff it is printed on.
   */
  crossStaff: string[];
};

// Raindrop, sec1.ly: the left-hand voice writes these on the upper staff with \csrh.
const RAINDROP_BARS_3_7 = (bar: number) => [
  `${bar}:0:60:left`, `${bar}:0:66:left`, `${bar}:0.75:68:left`, `${bar}:1:70:left`, `${bar}:3:61:left`, `${bar}:3:68:left`,
];
// Brahms Op. 118 No. 2: the upper staff's second voice goes down to the lower staff (\m) for A3 and F-sharp 3.
const BRAHMS_118_DOWN = (bar: number) => [`${bar}:1:57:right`, `${bar}:1.5:54:right`];

const SAMPLES: SampleCase[] = [
  {
    file: 'brahms-op39-no15', name: 'Brahms, Op. 39 No. 15',
    measures: 16, firstBar: 1, lastBar: 16, rightMoments: 66, leftMoments: 48, totalMoments: 78,
    pickupBeats: 3, barBeats: 3, upperTracks: [0], lowerTracks: [1],
    crossStaff: [],
  },
  {
    file: 'chopin-op28-no15', name: 'Chopin, Op. 28 No. 15',
    measures: 12, firstBar: 1, lastBar: 12, rightMoments: 54, leftMoments: 98, totalMoments: 107,
    pickupBeats: 4, barBeats: 4, upperTracks: [0], lowerTracks: [1],
    crossStaff: [
      ...RAINDROP_BARS_3_7(3),
      '4:0:60:left', '4:0:68:left', '4:1:66:left', '4:2:61:left', '4:2:65:left', '4:3:60:left', '4:3:66:left',
      ...RAINDROP_BARS_3_7(7),
      '8:0:60:left', '8:0:68:left', '8:1:63:left',
    ],
  },
  {
    file: 'chopin-op28-no20', name: 'Chopin, Op. 28 No. 20',
    measures: 13, firstBar: 1, lastBar: 13, rightMoments: 61, leftMoments: 49, totalMoments: 61,
    pickupBeats: 4, barBeats: 4, upperTracks: [0], lowerTracks: [1],
    crossStaff: [],
  },
  {
    // The source changes staff 92 times, all from bar 36 on; bars 1-13 have none.
    file: 'rachmaninoff-op3-no2', name: 'Rachmaninoff, Op. 3 No. 2',
    measures: 13, firstBar: 1, lastBar: 13, rightMoments: 90, leftMoments: 88, totalMoments: 90,
    pickupBeats: 2, barBeats: 4, upperTracks: [0, 1], lowerTracks: [2, 3],
    crossStaff: [],
  },
  {
    file: 'brahms-op118-no2', name: 'Brahms, Op. 118 No. 2',
    measures: 17, firstBar: 0, lastBar: 16, rightMoments: 72, leftMoments: 77, totalMoments: 106,
    pickupBeats: 1, barBeats: 3, upperTracks: [0], lowerTracks: [1],
    crossStaff: [...BRAHMS_118_DOWN(1), ...BRAHMS_118_DOWN(5), ...BRAHMS_118_DOWN(9), ...BRAHMS_118_DOWN(13)],
  },
];

describe.each(SAMPLES)('sample: $name', (sample) => {
  const xml = readFileSync(`${SAMPLES_DIR}${sample.file}.xml`, 'utf8');
  const result = parseMusicXml(xml);
  const { moments, timing } = result;

  // Start of each bar in quarter notes, from the time signature and pickup length
  // alone (not from the parser's own timing).
  const hasPickup = sample.pickupBeats !== sample.barBeats;
  const barStart = (bar: number): number => {
    if (!hasPickup) return (bar - sample.firstBar) * sample.barBeats;
    return bar === sample.firstBar ? 0 : sample.pickupBeats + (bar - sample.firstBar - 1) * sample.barBeats;
  };
  const endBeat = barStart(sample.lastBar) + sample.barBeats;
  const key = (beat: number, midi: number): string => `${Math.round(beat * 1000)}|${midi}`;

  it('is read as two staves with no single-staff warning', () => {
    expect(result.singleStaffWarning).toBe(false);
  });

  it('has the expected number of measures', () => {
    expect(new Set(moments.map(m => m.bar)).size).toBe(sample.measures);
    expect(timing.bars).toHaveLength(sample.measures);
    expect(moments[0]!.bar).toBe(sample.firstBar);
    expect(moments[moments.length - 1]!.bar).toBe(sample.lastBar);
  });

  it('has the expected number of moments per hand', () => {
    expect(moments.filter(m => m.right).length).toBe(sample.rightMoments);
    expect(moments.filter(m => m.left).length).toBe(sample.leftMoments);
    expect(moments).toHaveLength(sample.totalMoments);
    expect(moments.every(m => m.right || m.left)).toBe(true);
  });

  it('reads the pickup as a short bar and every other bar at full length', () => {
    expect(timing.bars[0]!.beats).toBe(sample.pickupBeats);
    expect(timing.bars.slice(1).every(b => b.beats === sample.barBeats)).toBe(true);
  });

  it('keeps moments in score order, inside their bar, with positive durations', () => {
    const barIndex = new Map(timing.bars.map((b, i) => [b.bar, i]));
    const beats = new Map(timing.bars.map(b => [b.bar, b.beats]));
    for (let i = 1; i < moments.length; i += 1) {
      const a = moments[i - 1]!;
      const b = moments[i]!;
      expect(barIndex.get(b.bar)! * 1000 + b.beatOffset).toBeGreaterThan(barIndex.get(a.bar)! * 1000 + a.beatOffset);
    }
    for (const m of moments) {
      expect(m.beatOffset).toBeGreaterThanOrEqual(0);
      expect(m.beatOffset).toBeLessThan(beats.get(m.bar)!);
      for (const chord of [m.right, m.left]) {
        if (!chord) continue;
        expect(chord.beatOffset).toBe(m.beatOffset);
        expect(chord.notes.length).toBeGreaterThan(0);
        expect(chord.notes.every(x => x.durationBeats > 0 && Number.isInteger(x.pitch))).toBe(true);
      }
    }
  });

  it('has every sounded note exactly once: tied chains once, rests and grace notes never', () => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const sounded = Array.from(doc.getElementsByTagName('note')).filter(el => {
      if (el.getElementsByTagName('pitch').length === 0) return false;
      if (el.getElementsByTagName('grace').length > 0) return false;
      return !Array.from(el.getElementsByTagName('tie')).some(t => t.getAttribute('type') === 'stop');
    });
    const inMoments = moments.reduce(
      (total, m) => total + (m.right?.notes.length ?? 0) + (m.left?.notes.length ?? 0),
      0,
    );
    expect(inMoments).toBe(sounded.length);
  });

  it('gives the same (onset, pitch) notes as the independent reader checked against the reference MIDI', () => {
    const reference = new Set(readMusicXml(xml, sample.lastBar).notes.map(x => key(x.onset, x.midi)));
    const parsed = new Set(
      moments.flatMap(m =>
        [m.right, m.left].flatMap(c => (c ? c.notes.map(x => key(barStart(m.bar) + m.beatOffset, x.pitch)) : [])),
      ),
    );
    expect(parsed).toEqual(reference);
  });

  it('gives each note to the hand of its voice: the notes printed on the other staff are the ones in the source', () => {
    const model = readScoreModel(parseXml(xml));
    const crossing = model.notes
      .filter(x => x.hand !== (x.staff === 1 ? 'right' : 'left'))
      .map(x => `${x.bar}:${x.beatOffset}:${x.pitch}:${x.hand}`);
    expect(crossing.sort()).toEqual([...sample.crossStaff].sort());
  });

  it('gives each hand the notes of its staff in the reference MIDI, with the notes printed on the other staff moved over', () => {
    // Onsets match within a tick (tuplets), and grace notes, which the parser
    // skips, are matched to the MIDI notes they play and set aside.
    const midi = new Midi(new Uint8Array(readFileSync(`${SOURCES_DIR}${sample.file}.mid`)));
    const ppq = midi.header.ppq;
    const graces = readMusicXml(xml, sample.lastBar).graceNotes;
    const fromTracks = (indexes: number[]): SoundingNote[] =>
      indexes.flatMap(i =>
        midi.tracks[i]!.notes.filter(x => x.ticks / ppq < endBeat).map(x => ({ onset: x.ticks / ppq, midi: x.midi })),
      );
    const crossers = sample.crossStaff.map(c => {
      const [bar, beat, pitch, hand] = c.split(':');
      return { onset: barStart(Number(bar)) + Number(beat), midi: Number(pitch), hand: hand as 'right' | 'left' };
    });
    const same = (a: SoundingNote, b: SoundingNote) => a.midi === b.midi && Math.abs(a.onset - b.onset) < 0.01;
    // A hand plays its staff's track, less its notes printed on the other staff, plus the other staff's notes it plays.
    const reference = (hand: 'right' | 'left', own: number[], other: number[]): SoundingNote[] => [
      ...fromTracks(own).filter(x => !crossers.some(c => c.hand !== hand && same(c, x))),
      ...fromTracks(other).filter(x => crossers.some(c => c.hand === hand && same(c, x))),
    ];
    const fromHand = (hand: 'right' | 'left'): SoundingNote[] =>
      moments.flatMap(m => (m[hand] ? m[hand]!.notes.map(x => ({ onset: barStart(m.bar) + m.beatOffset, midi: x.pitch })) : []));
    const right = matchNotes(fromHand('right'), graces.filter(g => g.staff === 1), reference('right', sample.upperTracks, sample.lowerTracks));
    const left = matchNotes(fromHand('left'), graces.filter(g => g.staff !== 1), reference('left', sample.lowerTracks, sample.upperTracks));
    for (const m of [right, left]) {
      expect(m.xmlOnly).toEqual([]);
      expect(m.referenceOnly).toEqual([]);
      expect(m.graceMissing).toEqual([]);
    }
  });

});
