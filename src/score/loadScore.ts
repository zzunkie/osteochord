/**
 * Opens a score file the person chose (or a built-in sample) and reads it.
 *
 * Accepts MusicXML (.xml, .musicxml), compressed MusicXML (.mxl, a zip with
 * the score inside, unpacked with fflate) and MIDI (.mid, .midi). Everything
 * happens in the browser: the bytes come from the File API and are never sent
 * anywhere.
 *
 * Browser APIs: DOMParser (through parseXml), TextDecoder.
 */

import { unzipSync } from 'fflate';
import { spellingForFifths, type Spelling } from '../engine/describe.ts';
import type { ScoreFile } from '../engine/types.ts';
import { parseMidiScore } from './midiParser.ts';
import { parseMusicXml } from './musicXmlParser.ts';
import { ParseError } from './parseError.ts';
import type { ParseResult } from './parseResult.ts';
import { child, elementChildren, parseXml } from './xml.ts';

/** File extensions the file picker offers. */
export const ACCEPTED_EXTENSIONS = ['.xml', '.musicxml', '.mxl', '.mid', '.midi'] as const;

export type ScoreFormat = 'musicxml' | 'mxl' | 'midi';

/** A score that has been read and is ready to show. */
export type LoadedScore = {
  file: ScoreFile;
  parsed: ParseResult;
  title: string;
  composer: string | null;
  /** Sharps or flats for note names, from the key signature. */
  spelling: Spelling;
};

/** The format of a file from its name, or null when it is not one we read. */
export function formatOf(fileName: string): ScoreFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.xml') || lower.endsWith('.musicxml')) return 'musicxml';
  if (lower.endsWith('.mxl')) return 'mxl';
  if (lower.endsWith('.mid') || lower.endsWith('.midi')) return 'midi';
  return null;
}

/** File name without its extension, for titles and download names. */
export function baseName(fileName: string): string {
  const slash = Math.max(fileName.lastIndexOf('/'), fileName.lastIndexOf('\\'));
  const name = fileName.slice(slash + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

const decode = (bytes: Uint8Array): string => new TextDecoder('utf-8').decode(bytes);

/**
 * The MusicXML text inside a compressed .mxl file. The score is the first
 * `rootfile` named in META-INF/container.xml; without a container, the first
 * .xml or .musicxml file outside META-INF.
 */
export function unpackMxl(bytes: Uint8Array): string {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new ParseError('This .mxl file could not be unpacked. It may be damaged.');
  }
  const container = files['META-INF/container.xml'];
  if (container) {
    const doc = parseXml(decode(container));
    const rootfile = doc.getElementsByTagName('rootfile')[0];
    const path = rootfile?.getAttribute('full-path');
    const score = path ? files[path] : undefined;
    if (score) return decode(score);
  }
  const fallback = Object.keys(files)
    .filter(name => !name.startsWith('META-INF/') && /\.(xml|musicxml)$/i.test(name))
    .sort()[0];
  if (!fallback) throw new ParseError('This .mxl file has no MusicXML score inside.');
  return decode(files[fallback]!);
}

/** Title, composer and key signature from a MusicXML header. */
export function readScoreInfo(xml: string): { title: string | null; composer: string | null; fifths: number | null } {
  const doc = parseXml(xml);
  const root = doc.documentElement;
  const work = child(root, 'work');
  const title =
    (work && child(work, 'work-title')?.textContent?.trim()) ||
    child(root, 'movement-title')?.textContent?.trim() ||
    null;
  const identification = child(root, 'identification');
  const composer = identification
    ? elementChildren(identification)
        .find(el => el.tagName === 'creator' && el.getAttribute('type') === 'composer')
        ?.textContent?.trim() ?? null
    : null;
  const fifthsText = doc.getElementsByTagName('fifths')[0]?.textContent?.trim();
  const fifths = fifthsText !== undefined && fifthsText !== '' && Number.isFinite(Number(fifthsText)) ? Number(fifthsText) : null;
  return { title, composer, fifths };
}

/** Reads MusicXML text into a loaded score. */
export function loadMusicXml(name: string, xml: string, source: ScoreFile['source']): LoadedScore {
  const parsed = parseMusicXml(xml);
  const info = readScoreInfo(xml);
  return {
    file: { name, source, xmlString: xml },
    parsed,
    title: info.title ?? name,
    composer: info.composer,
    spelling: spellingForFifths(info.fifths),
  };
}

/**
 * Reads the bytes of a chosen file. Throws ParseError with a message that
 * names the file when it cannot be read.
 */
export function loadScoreBytes(fileName: string, bytes: Uint8Array): LoadedScore {
  const name = baseName(fileName);
  const format = formatOf(fileName);
  try {
    switch (format) {
      case 'musicxml':
        return loadMusicXml(name, decode(bytes), 'upload');
      case 'mxl':
        return loadMusicXml(name, unpackMxl(bytes), 'upload');
      case 'midi': {
        const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        return {
          file: { name, source: 'upload', midiBuffer: buffer },
          parsed: parseMidiScore(buffer),
          title: name,
          composer: null,
          spelling: 'sharps',
        };
      }
      case null:
        throw new ParseError('OsteoChord reads MusicXML (.xml, .musicxml, .mxl) and MIDI (.mid, .midi) files.');
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new ParseError(`Could not open “${fileName}”. ${message}`);
  }
}
