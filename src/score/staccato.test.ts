// @vitest-environment jsdom
/**
 * The reader keeps staccato marks, so the engine knows which notes the hand
 * lets go of early, and the Rachmaninoff sample carries the marks of its
 * LilyPond source.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMusicXml } from './musicXmlParser.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const note = (step: string, type: string, duration: number, extra = '') =>
  `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>${duration}</duration><voice>1</voice><type>${type}</type>${extra}</note>`;

const score = (notes: string) => `<?xml version="1.0"?>
<score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
<part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${notes}</measure></part></score-partwise>`;

const articulation = (name: string) => `<notations><articulations><${name}/></articulations></notations>`;

describe('staccato marks', () => {
  it('a staccato or staccatissimo note is read as staccato; a plain, accented or tied one is not', () => {
    const xml = score([
      note('C', 'quarter', 1, articulation('staccato')),
      note('D', 'quarter', 1, articulation('staccatissimo')),
      note('E', 'quarter', 1, articulation('accent')),
      note('F', 'quarter', 1),
    ].join(''));
    const notes = parseMusicXml(xml).moments.flatMap(m => m.right?.notes ?? []);
    expect(notes.map(n => n.staccato === true)).toEqual([true, true, false, false]);
  });

  it('a note tied on is not staccato: it goes on sounding', () => {
    const xml = score([
      note('C', 'half', 2, `<tie type="start"/>${articulation('staccato')}`),
      note('C', 'half', 2, '<tie type="stop"/>'),
    ].join(''));
    const notes = parseMusicXml(xml).moments.flatMap(m => m.right?.notes ?? []);
    expect(notes).toHaveLength(1);
    expect(notes[0]!.durationBeats).toBe(4);
    expect(notes[0]!.staccato).toBeUndefined();
  });
});

describe('Rachmaninoff sample', () => {
  it('has the staccato marks of its LilyPond source on beats 3 and 4 of bars 3, 4, 5, 6, 9, 10 and 12', () => {
    const { moments } = parseMusicXml(readFileSync(`${ROOT}/public/samples/rachmaninoff-op3-no2.xml`, 'utf8'));
    const marked = moments.filter(m => [m.right, m.left].some(c => c?.notes.some(n => n.staccato)));
    expect(marked.map(m => `${m.bar}:${m.beatOffset}`)).toEqual(
      [3, 4, 5, 6, 9, 10, 12].flatMap(bar => [`${bar}:2`, `${bar}:3`]),
    );
    // Source: `a'4-.` `gs-.` in the right hand, `< a' a' >4_.` `< gs gs' >_.` in the left, 14 marks in each hand;
    // each left-hand mark covers an octave of two notes.
    const count = (hand: 'right' | 'left') => moments.flatMap(m => m[hand]?.notes ?? []).filter(n => n.staccato).length;
    expect(count('right')).toBe(14);
    expect(count('left')).toBe(28);
  });

  it('the source file has as many staccato marks as the sample has marked chords', () => {
    const source = readFileSync(`${ROOT}/docs/sources/rachmaninoff-op3-no2.ly`, 'utf8');
    expect(source.match(/[-_^]\./g)).toHaveLength(28);
  });
});
