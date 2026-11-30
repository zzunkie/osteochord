/**
 * Reads the files the tools are given. The server has no network access and
 * reads only local files with a score extension.
 */

import { readFileSync, statSync } from 'node:fs';
import { extname, isAbsolute } from 'node:path';

const MAX_BYTES = 20 * 1024 * 1024;
const XML_EXTENSIONS = ['.xml', '.musicxml'];
const MIDI_EXTENSIONS = ['.mid', '.midi'];

function checkPath(path: string, extensions: string[], what: string): void {
  // The server runs with the power folder as its working directory, so a
  // relative path would be resolved against the wrong place.
  if (!isAbsolute(path)) throw new Error(`${what} path must be absolute, got "${path}".`);
  const ext = extname(path).toLowerCase();
  if (!extensions.includes(ext)) {
    const hint = ext === '.mxl' ? ' Unzip the .mxl first.' : '';
    throw new Error(`${what} must be a ${extensions.join(' or ')} file, got "${ext || 'no extension'}".${hint}`);
  }
  const size = statSync(path).size;
  if (size > MAX_BYTES) throw new Error(`${what} is ${size} bytes; the limit is ${MAX_BYTES}.`);
}

export function readXmlFile(path: string): string {
  checkPath(path, XML_EXTENSIONS, 'MusicXML file');
  return readFileSync(path, 'utf8');
}

export function readMidiFile(path: string): Uint8Array {
  checkPath(path, MIDI_EXTENSIONS, 'MIDI file');
  return new Uint8Array(readFileSync(path));
}
