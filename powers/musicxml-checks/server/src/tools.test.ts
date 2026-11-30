/**
 * Tests for the three tools of the musicxml-checks power: the plain functions,
 * the MCP wiring (in memory), and the built stdio bundle.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { compareMusicXmlToMidi } from './compareTool.ts';
import { checkMeasureTiming, checkMeasureTimingXml, findUnescapedAmpersands } from './timingTool.ts';
import { chordReach, parseNote } from './reachTool.ts';
import { createServer } from './server.ts';
import { buildServer } from '../build.mjs';

const SAMPLES = fileURLToPath(new URL('../../../../public/samples/', import.meta.url));
const SOURCES = fileURLToPath(new URL('../../../../docs/sources/', import.meta.url));
const SAMPLE_FILES = ['brahms-op118-no2', 'chopin-op28-no15', 'chopin-op28-no20', 'rachmaninoff-op3-no2'];

let tmp: string;
beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'musicxml-checks-'));
});
afterAll(() => {
  rmSync(tmp, { recursive: true, force: true });
});

function writeTmp(name: string, text: string): string {
  const path = join(tmp, name);
  writeFileSync(path, text);
  return path;
}

/** A one-part, 4/4, divisions=1 score. `measures` is the XML inside <part>. */
function score(measures: string, credit = 'Test'): string {
  return `<?xml version="1.0"?>
<score-partwise version="3.1">
  <work><work-title>${credit}</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">${measures}</part>
</score-partwise>`;
}

const ATTRS = '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>';
const note = (step: string, octave: number, duration: number, voice = 1, extra = '') =>
  `<note>${extra}<pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${duration}</duration><voice>${voice}</voice></note>`;

describe('compare_musicxml_to_midi', () => {
  const xmlPath = `${SAMPLES}chopin-op28-no15.xml`;
  const midiPath = `${SOURCES}chopin-op28-no15.mid`;

  it('matches the Raindrop excerpt against its reference MIDI, grace notes included', () => {
    const r = compareMusicXmlToMidi({ xmlPath, midiPath, bars: 12 });
    expect(r.ok).toBe(true);
    expect(r.differences).toEqual([]);
    expect(r.graceNoteCount).toBe(4);
  });

  it('reports a changed pitch as one XML-only and one reference-only note', () => {
    const xml = readFileSync(xmlPath, 'utf8');
    const first = /<pitch><step>([A-G])<\/step>/.exec(xml);
    expect(first).not.toBeNull();
    const otherStep = first![1] === 'C' ? 'D' : 'C';
    const broken = writeTmp('broken.xml', xml.replace(first![0], `<pitch><step>${otherStep}</step>`));
    const r = compareMusicXmlToMidi({ xmlPath: broken, midiPath, bars: 12 });
    expect(r.ok).toBe(false);
    expect(r.differences.some((d) => d.includes('XML only'))).toBe(true);
    expect(r.differences.some((d) => d.includes('reference only'))).toBe(true);
  });

  it('limits the number of listed differences and says how many were left out', () => {
    const r = compareMusicXmlToMidi({ xmlPath, midiPath: `${SOURCES}brahms-op118-no2.mid`, bars: 12, maxDifferences: 3 });
    expect(r.ok).toBe(false);
    expect(r.differences).toHaveLength(4);
    expect(r.differences[3]).toMatch(/and \d+ more mismatched notes/);
  });

  it('rejects relative paths and wrong file types', () => {
    expect(() => compareMusicXmlToMidi({ xmlPath: 'a.xml', midiPath, bars: 1 })).toThrow(/absolute/);
    expect(() => compareMusicXmlToMidi({ xmlPath: midiPath, midiPath, bars: 1 })).toThrow(/MusicXML file must be/);
    expect(() => compareMusicXmlToMidi({ xmlPath: join(tmp, 'x.mxl'), midiPath, bars: 1 })).toThrow(/Unzip/);
    expect(() => compareMusicXmlToMidi({ xmlPath, midiPath: xmlPath, bars: 1 })).toThrow(/MIDI file must be/);
  });
});

describe('check_measure_timing', () => {
  it.each(SAMPLE_FILES)('finds no problems in %s', (name) => {
    const r = checkMeasureTiming({ xmlPath: `${SAMPLES}${name}.xml` });
    expect(r.problems).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.measureCount).toBeGreaterThan(5);
  });

  it('lists the cursor position after each backup and forward, per measure', () => {
    const xml = score(
      `<measure number="1">${ATTRS}${note('C', 4, 2)}${note('D', 4, 2)}<backup><duration>4</duration></backup>${note('C', 3, 1, 2)}<forward><duration>3</duration><voice>2</voice></forward></measure>`,
    );
    const r = checkMeasureTimingXml(xml);
    expect(r.problems).toEqual([]);
    const m = r.measures[0]!;
    expect(m.moves).toEqual([
      { kind: 'backup', quarters: 4, positionAfter: 0 },
      { kind: 'forward', quarters: 3, positionAfter: 4 },
    ]);
    expect(m.voices).toEqual({ '1': 4, '2': 4 });
    expect(m.lengthQuarters).toBe(4);
  });

  it('flags a backup that goes before the measure start (the Chopin Op. 28 No. 20 mistake)', () => {
    // Voice 2 fills one quarter, then a backup of the whole bar (4) overshoots.
    const xml = score(
      `<measure number="1">${ATTRS}${note('C', 4, 4)}<backup><duration>4</duration></backup>${note('G', 2, 1, 2)}<backup><duration>4</duration></backup>${note('C', 2, 4, 5)}</measure>`,
    );
    const r = checkMeasureTimingXml(xml);
    expect(r.ok).toBe(false);
    expect(r.problems.some((p) => /measure 1: <backup> 4 quarters leaves the cursor at -3/.test(p))).toBe(true);
    expect(r.problems.some((p) => /voice 2 ends at 1 quarters/.test(p))).toBe(true);
  });

  it('flags a voice that does not fill the bar', () => {
    const xml = score(`<measure number="1">${ATTRS}${note('C', 4, 4)}<backup><duration>4</duration></backup>${note('C', 3, 2, 2)}</measure>`);
    const r = checkMeasureTimingXml(xml);
    expect(r.problems).toEqual([
      'part P1, measure 1: voice 2 ends at 2 quarters but the longest voice ends at 4; it does not fill the bar (add a <forward> or rests)',
    ]);
  });

  it('flags a pickup bar that is not marked implicit (the Rachmaninoff mistake) and accepts one that is', () => {
    const pickup = (attr: string) =>
      score(`<measure number="0"${attr}>${ATTRS}${note('A', 3, 2)}</measure><measure number="1">${note('C', 4, 4)}</measure>`);
    const unmarked = checkMeasureTimingXml(pickup(''));
    expect(unmarked.problems).toEqual([
      'part P1, measure 0: first bar holds 2 of 4 quarters, so it is a pickup, but it is not marked implicit="yes"',
    ]);
    expect(checkMeasureTimingXml(pickup(' implicit="yes"')).problems).toEqual([]);
  });

  it('flags a middle bar that does not match the time signature, but accepts a last bar that completes the pickup', () => {
    const short = checkMeasureTimingXml(score(`<measure number="1">${ATTRS}${note('C', 4, 4)}</measure><measure number="2">${note('C', 4, 3)}</measure><measure number="3">${note('C', 4, 4)}</measure>`));
    expect(short.problems).toEqual(['part P1, measure 2: holds 3 quarters but the time signature (4/4) says 4']);
    const wrapped = checkMeasureTimingXml(
      score(`<measure number="0" implicit="yes">${ATTRS}${note('A', 3, 1)}</measure><measure number="1">${note('C', 4, 4)}</measure><measure number="2">${note('C', 4, 3)}</measure>`),
    );
    expect(wrapped.problems).toEqual([]);
  });

  it('flags an unescaped & in a credit with its line number, and accepts &amp;', () => {
    const bad = checkMeasureTimingXml(score(`<measure number="1">${ATTRS}${note('C', 4, 4)}</measure>`, 'Bosworth & Co.'));
    expect(bad.ok).toBe(false);
    expect(bad.problems[0]).toMatch(/^line 3: unescaped "&"/);
    expect(checkMeasureTimingXml(score(`<measure number="1">${ATTRS}${note('C', 4, 4)}</measure>`, 'Bosworth &amp; Co.')).problems).toEqual([]);
    expect(findUnescapedAmpersands('<a><!-- x & y --><![CDATA[a & b]]>&#233;&lt;</a>')).toEqual([]);
  });

  it('reports XML that cannot be parsed instead of throwing', () => {
    const r = checkMeasureTimingXml('<score-partwise><part></score-partwise>');
    expect(r.ok).toBe(false);
    expect(r.problems[0]).toMatch(/not well-formed XML/);
  });

  it('does not count chord notes or grace notes as time', () => {
    const chord = `<note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice></note>`;
    const grace = `<note><grace/><pitch><step>D</step><octave>4</octave></pitch><voice>1</voice></note>`;
    const r = checkMeasureTimingXml(score(`<measure number="1">${ATTRS}${grace}${note('C', 4, 4)}${chord}</measure>`));
    expect(r.problems).toEqual([]);
    expect(r.measures[0]!.lengthQuarters).toBe(4);
  });
});

describe('chord_reach', () => {
  it('reads note names and MIDI numbers', () => {
    expect(parseNote('C4')).toBe(60);
    expect(parseNote('F#3')).toBe(54);
    expect(parseNote('Bb2')).toBe(46);
    expect(parseNote('c-1')).toBe(0);
    expect(parseNote(72)).toBe(72);
    expect(() => parseNote('H4')).toThrow(/Cannot read note/);
    expect(() => parseNote(128)).toThrow(/out of range/);
    expect(() => parseNote(60.5)).toThrow(/out of range/);
  });

  it('calls an octave just reachable at 17.0 cm and unreachable just below it (paper: 17.0 cm)', () => {
    const at = chordReach({ notes: ['C4', 'C5'], spanCm: 17.0 });
    expect(at.status).toBe('strain');
    expect(at.missingToReachCm).toBe(0);
    expect(at.requiredJustCm).toBe(17);
    const below = chordReach({ notes: [60, 72], spanCm: 16.5 });
    expect(below.status).toBe('unreachable');
    expect(below.missingCm).toBe(0.5);
  });

  it('uses 19.3 cm for a ninth and 21.6 cm for a tenth (paper)', () => {
    expect(chordReach({ notes: ['C4', 'D5'], spanCm: 19.3 }).missingToReachCm).toBe(0);
    expect(chordReach({ notes: ['C4', 'D5'], spanCm: 19.0 }).missingCm).toBe(0.3);
    expect(chordReach({ notes: ['C4', 'E5'], spanCm: 21.6 }).missingToReachCm).toBe(0);
    expect(chordReach({ notes: ['C4', 'E5'], spanCm: 21.0 }).status).toBe('unreachable');
  });

  it('is comfortable for a fifth and for a single note, with nothing missing', () => {
    const fifth = chordReach({ notes: ['C4', 'G4'], spanCm: 20.1 });
    expect(fifth.status).toBe('comfortable');
    expect(fifth.missingCm).toBe(0);
    expect(chordReach({ notes: ['C4'], spanCm: 10 }).status).toBe('comfortable');
  });

  it('reports strain with the span missing for comfort', () => {
    const r = chordReach({ notes: ['C4', 'C5'], spanCm: 18 });
    expect(r.status).toBe('strain');
    expect(r.missingToReachCm).toBe(0);
    expect(r.missingCm).toBe(r.missingToComfortCm);
    expect(r.missingCm).toBeGreaterThan(0);
  });

  it('needs less span on a reduced keyboard', () => {
    const conventional = chordReach({ notes: ['C4', 'E5'], spanCm: 20, keyboard: 'conventional' });
    const ds55 = chordReach({ notes: ['C4', 'E5'], spanCm: 20, keyboard: 'DS5.5' });
    expect(conventional.status).toBe('unreachable');
    expect(ds55.requiredJustCm).toBeLessThan(conventional.requiredJustCm);
    expect(ds55.status).not.toBe('unreachable');
  });

  it('does not depend on the order or doubling of notes', () => {
    const a = chordReach({ notes: ['C4', 'E4', 'C5'], spanCm: 17 });
    const b = chordReach({ notes: [72, 60, 64, 72], spanCm: 17 });
    expect({ ...a, midi: [] }).toEqual({ ...b, midi: [] });
  });

  it('rejects bad input', () => {
    expect(() => chordReach({ notes: [], spanCm: 20 })).toThrow(/at least one note/);
    expect(() => chordReach({ notes: ['C4'], spanCm: 0 })).toThrow(/spanCm/);
    expect(() => chordReach({ notes: ['C4'], spanCm: 90 })).toThrow(/spanCm/);
  });
});

describe('MCP server', () => {
  async function connected() {
    const server = createServer();
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'test', version: '0.0.0' });
    await Promise.all([server.connect(a), client.connect(b)]);
    return client;
  }

  it('lists the three tools', async () => {
    const client = await connected();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['check_measure_timing', 'chord_reach', 'compare_musicxml_to_midi']);
    await client.close();
  });

  it('returns text and structured content for each tool', async () => {
    const client = await connected();
    const reach = await client.callTool({ name: 'chord_reach', arguments: { notes: ['C4', 'C5'], spanCm: 16.5 } });
    expect(reach.isError).toBeFalsy();
    expect((reach.structuredContent as { status: string }).status).toBe('unreachable');
    expect(JSON.stringify(reach.content)).toContain('UNREACHABLE');

    const timing = await client.callTool({ name: 'check_measure_timing', arguments: { xmlPath: `${SAMPLES}brahms-op118-no2.xml` } });
    expect((timing.structuredContent as { ok: boolean }).ok).toBe(true);

    const compare = await client.callTool({
      name: 'compare_musicxml_to_midi',
      arguments: { xmlPath: `${SAMPLES}brahms-op118-no2.xml`, midiPath: `${SOURCES}brahms-op118-no2.mid`, bars: 16 },
    });
    expect((compare.structuredContent as { ok: boolean }).ok).toBe(true);
    await client.close();
  });

  it('turns a tool error into an error result instead of crashing', async () => {
    const client = await connected();
    const r = await client.callTool({ name: 'check_measure_timing', arguments: { xmlPath: 'relative.xml' } });
    expect(r.isError).toBe(true);
    expect(JSON.stringify(r.content)).toContain('absolute');
    const bad = await client.callTool({ name: 'chord_reach', arguments: { notes: ['C4'], spanCm: 20, keyboard: 'huge' } });
    expect(bad.isError).toBe(true);
    await client.close();
  });
});

describe('built stdio bundle', () => {
  it('starts, lists its tools and answers a call', async () => {
    const bundle = await buildServer(join(tmp, 'musicxml-checks.mjs'));
    const client = new Client({ name: 'test', version: '0.0.0' });
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [bundle], cwd: tmp, stderr: 'pipe' }));
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(3);
    const r = await client.callTool({ name: 'chord_reach', arguments: { notes: [60, 76], spanCm: 21.6 } });
    expect((r.structuredContent as { missingToReachCm: number }).missingToReachCm).toBe(0);
    await client.close();
  }, 30_000);
});
