// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strToU8, zipSync } from 'fflate';
import { parseMusicXml } from './musicXmlParser.ts';
import { ParseError } from './parseError.ts';
import { baseName, formatOf, loadScoreBytes, readScoreInfo, unpackMxl } from './loadScore.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sample = (name: string): string => readFileSync(resolve(root, 'public/samples', name), 'utf8');
const chopin = sample('chopin-op28-no20.xml');

const container = (path: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?><container><rootfiles><rootfile full-path="${path}" media-type="application/vnd.recordare.musicxml+xml"/></rootfiles></container>`;

describe('formatOf and baseName', () => {
  it('knows the file types by extension, in any case', () => {
    expect(formatOf('a.xml')).toBe('musicxml');
    expect(formatOf('a.MusicXML')).toBe('musicxml');
    expect(formatOf('a.mxl')).toBe('mxl');
    expect(formatOf('a.MID')).toBe('midi');
    expect(formatOf('a.midi')).toBe('midi');
    expect(formatOf('a.pdf')).toBeNull();
    expect(baseName('folder/Prelude.op28.mxl')).toBe('Prelude.op28');
  });
});

describe('unpackMxl', () => {
  it('finds the score named in META-INF/container.xml', () => {
    const zip = zipSync({
      'META-INF/container.xml': strToU8(container('score/prelude.xml')),
      'other.xml': strToU8('<not-this/>'),
      'score/prelude.xml': strToU8(chopin),
    });
    expect(unpackMxl(zip)).toBe(chopin);
  });

  it('falls back to the first MusicXML file when there is no container', () => {
    const zip = zipSync({ 'prelude.musicxml': strToU8(chopin) });
    expect(unpackMxl(zip)).toBe(chopin);
  });

  it('says so when the file is not a zip', () => {
    expect(() => unpackMxl(strToU8('hello'))).toThrow(ParseError);
  });
});

describe('readScoreInfo', () => {
  it('reads title, composer and key of a sample', () => {
    const info = readScoreInfo(chopin);
    expect(info.title).toMatch(/Prelude/);
    expect(info.composer).toMatch(/Chopin/);
    expect(info.fifths).toBe(-3);
  });
});

describe('loadScoreBytes', () => {
  it('opens MusicXML, compressed MusicXML and MIDI the same way', () => {
    const fromXml = loadScoreBytes('chopin.xml', strToU8(chopin));
    const fromMxl = loadScoreBytes('chopin.mxl', zipSync({ 'META-INF/container.xml': strToU8(container('c.xml')), 'c.xml': strToU8(chopin) }));
    expect(fromXml.parsed.moments).toEqual(parseMusicXml(chopin).moments);
    expect(fromMxl.parsed.moments).toEqual(fromXml.parsed.moments);
    expect(fromXml.spelling).toBe('flats');
    expect(fromXml.file.xmlString).toBe(chopin);

    const midi = new Uint8Array(readFileSync(resolve(root, 'docs/sources/chopin-op28-no20.mid')));
    const fromMidi = loadScoreBytes('chopin.mid', midi);
    expect(fromMidi.file.midiBuffer).toBeDefined();
    expect(fromMidi.parsed.moments.length).toBeGreaterThan(0);
    expect(fromMidi.title).toBe('chopin');
  });

  it('names the file in the message when it cannot be read', () => {
    expect(() => loadScoreBytes('notes.txt', strToU8('x'))).toThrow(/“notes\.txt”/);
    expect(() => loadScoreBytes('broken.xml', strToU8('<score-partwise'))).toThrow(ParseError);
    expect(() => loadScoreBytes('broken.mid', strToU8('not midi'))).toThrow(/“broken\.mid”/);
  });
});
