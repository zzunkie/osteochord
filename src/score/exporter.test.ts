// @vitest-environment jsdom
/**
 * Tests for the MusicXML and MIDI exporters.
 *
 * Example tests build a RewriteResult by hand so each move is checked on its
 * own, apart from the engine's choices. The round-trip properties (10 and 11)
 * run the whole chain: generate a score, rewrite it, export it, read it back.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Midi } from '@tonejs/midi';
import { rewriteScore } from '../engine/rewriter.ts';
import { performedNotes } from '../engine/performance.ts';
import { writtenMoments } from '../engine/resolve.ts';
import { absoluteBeats } from '../engine/timing.ts';
import { computeHandReach } from '../reach/reachModel.ts';
import type {
  Chord,
  Hand,
  KeyboardSize,
  Moment,
  RewriteMove,
  RewriteResult,
  ScoreTiming,
} from '../engine/types.ts';
import { exportMidi, exportMusicXml, ExportError } from './exporter.ts';
import { moveLabel } from '../engine/describe.ts';
import { LEFT_HAND_TRACK_NAME, parseMidiScore, RIGHT_HAND_TRACK_NAME } from './midiParser.ts';
import { parseMusicXml } from './musicXmlParser.ts';
import { barsToMoments, barsToMusicXml, n, score, type BarSpec, type HandBar } from './testScores.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const sample = (name: string): string => readFileSync(resolve(HERE, `../../public/samples/${name}.xml`), 'utf8');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const arbKeyboard = fc.constantFrom<KeyboardSize>('conventional', 'DS6.0', 'DS5.5');

/** Moments as comparable text: positions, hands, and notes in a fixed order. */
function normalize(moments: Moment[]): string[] {
  const chord = (c: Chord | null): string =>
    c ? [...c.notes].sort((a, b) => a.pitch - b.pitch || a.durationBeats - b.durationBeats)
      .map(x => `${x.pitch}/${Math.round(x.durationBeats * 1e6) / 1e6}`).join(',') : '-';
  return moments
    .filter(m => m.right || m.left)
    .map(m => `${m.bar}@${Math.round(m.beatOffset * 1e6) / 1e6} R[${chord(m.right)}] L[${chord(m.left)}]`);
}

function chordOf(hand: Hand, beatOffset: number, pitches: number[], duration = 1): Chord {
  return { hand, beatOffset, notes: pitches.map(pitch => ({ pitch, durationBeats: duration })) };
}

/**
 * A result with one rewritten chord. `rewritten` is what the chord holds after
 * `moves`; the moment holds the original chord for the other hand.
 */
function oneRewrite(
  bar: number,
  beat: number,
  hand: Hand,
  original: Chord,
  rewritten: Chord,
  moves: RewriteMove[],
): RewriteResult {
  return {
    moments: [{ bar, beatOffset: beat, right: null, left: null, [hand]: { original, rewritten, moves } }],
  };
}

const reason = (text: string) => text;
const count = (text: string, part: string): number => text.split(part).length - 1;

function rewriteXml(xml: string, span: number, keyboard: KeyboardSize = 'conventional') {
  const parsed = parseMusicXml(xml);
  const reach = computeHandReach(span, keyboard);
  const result = rewriteScore(parsed.moments, reach, reach, keyboard);
  return { parsed, result, exported: exportMusicXml(result, xml) };
}

// ---------------------------------------------------------------------------
// MusicXML: nothing to do
// ---------------------------------------------------------------------------

describe('exportMusicXml: nothing rewritten', () => {
  it('returns the original text unchanged when no chord needed a rewrite', () => {
    const xml = sample('chopin-op28-no20');
    const { result, exported } = rewriteXml(xml, 28);
    expect(result.moments.every(m => !m.right?.moves.length && !m.left?.moves.length)).toBe(true);
    expect(exported).toBe(xml);
  });
});

// ---------------------------------------------------------------------------
// MusicXML: the original document survives
// ---------------------------------------------------------------------------

describe('exportMusicXml: patches the original', () => {
  const rich = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>Test &amp; more</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>4</divisions>
        <key><fifths>3</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef>
      </attributes>
      <direction placement="below"><direction-type><dynamics><f/></dynamics></direction-type><staff>1</staff></direction>
      <note><pitch><step>C</step><octave>3</octave></pitch><duration>16</duration><voice>1</voice><type>whole</type><staff>1</staff><notations><slur type="start" number="1"/></notations></note>
      <note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>16</duration><voice>1</voice><type>whole</type><staff>1</staff></note>
      <note><chord/><pitch><step>G</step><octave>4</octave></pitch><duration>16</duration><voice>1</voice><type>whole</type><staff>1</staff></note>
      <backup><duration>16</duration></backup>
      <note><rest/><duration>16</duration><voice>2</voice><staff>2</staff></note>
    </measure>
    <measure number="2">
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>16</duration><voice>1</voice><type>whole</type><staff>1</staff><notations><slur type="stop" number="1"/></notations></note>
      <backup><duration>16</duration></backup>
      <note><rest/><duration>16</duration><voice>2</voice><staff>2</staff></note>
    </measure>
  </part>
</score-partwise>`;

  // C3-E4-G4 in the right hand at beat 0 is too wide for a 15 cm span. The left hand rests, so it is free: C3 goes to it.
  const parsed = parseMusicXml(rich);
  const result: RewriteResult = rewriteScore(parsed.moments, computeHandReach(15), computeHandReach(15), 'conventional');
  const exported = exportMusicXml(result, rich);

  it('hands a note to the other staff in a voice of its own, keeping its slur', () => {
    expect(result.moments[0]!.right!.moves.map(m => m.kind)).toEqual(['hand-off']);
    const moved = exported.match(/<note>(?:(?!<\/note>).)*<step>C<\/step><octave>3<\/octave>(?:(?!<\/note>).)*<\/note>/s)![0];
    expect(moved).toContain('<staff>2</staff>');
    expect(moved).not.toContain('<chord/>');
    expect(moved).toContain('<slur type="start" number="1"/>');
  });

  it('keeps clefs, key, slurs, dynamics, the title and a bar it did not touch', () => {
    expect(exported).toContain('<clef number="1"><sign>G</sign><line>2</line></clef>');
    expect(exported).toContain('<clef number="2"><sign>F</sign><line>4</line></clef>');
    expect(exported).toContain('<key><fifths>3</fifths></key>');
    expect(exported).toContain('<dynamics><f/></dynamics>');
    expect(exported).toContain('<work-title>Test &amp; more</work-title>');
    const untouched = rich.slice(rich.indexOf('<measure number="2">'), rich.indexOf('</part>'));
    expect(exported).toContain(untouched);
  });

  it('writes the XML declaration once, whatever the serializer does', () => {
    expect(exported.match(/<\?xml/g)).toHaveLength(1);
  });

  it('keeps the XML declaration and the document type', () => {
    expect(exported.startsWith('<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!DOCTYPE score-partwise')).toBe(true);
    expect(exported).toContain('"http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="3.1">');
  });

  it('adds one short <words> direction, before the chord it explains', () => {
    expect(count(exported, '<words')).toBe(1);
    const label = moveLabel(result.moments[0]!.right!.moves[0]!);
    expect(exported).toContain(`<words font-style="italic">${label}</words>`);
    const direction = exported.match(/<direction placement="above"><direction-type><words[^>]*>[^<]*<\/words><\/direction-type><staff>1<\/staff><\/direction>/);
    expect(direction).not.toBeNull();
    expect(exported.indexOf(direction![0])).toBeLessThan(exported.indexOf('<step>C</step><octave>3</octave>'));
  });

  it('reads back as the rewritten score, with the same bars', () => {
    const again = parseMusicXml(exported);
    expect(normalize(again.moments)).toEqual(normalize(writtenMoments(result)));
    expect(again.timing).toEqual(parsed.timing);
  });

  it('is well-formed XML', () => {
    expect(() => parseMusicXml(exported)).not.toThrow();
    expect(new DOMParser().parseFromString(exported, 'application/xml').getElementsByTagName('parsererror')).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// MusicXML: each move on its own
// ---------------------------------------------------------------------------

describe('exportMusicXml: moves', () => {
  /** Right hand: voice 1 C5 D5 E5(half); voice 2 G4(half) E4(half). */
  const twoVoices = score(
    [
      n('C', 5, 4, { staff: 1 }) + n('D', 5, 4, { staff: 1 }) + n('E', 5, 8, { staff: 1 }) +
        '<backup><duration>16</duration></backup>' +
        n('G', 4, 8, { staff: 1, voice: 2 }) + n('E', 4, 8, { staff: 1, voice: 2 }) +
        '<backup><duration>16</duration></backup>' +
        n('C', 2, 16, { staff: 2, voice: 3 }),
    ],
    { staves: 2 },
  );

  it('omit: a note that is alone in its voice becomes a rest of the same length', () => {
    const original = chordOf('right', 0, [72, 67]);
    original.notes[1]!.durationBeats = 2;
    original.notes[0]!.durationBeats = 1;
    const rewritten: Chord = { ...original, notes: [original.notes[0]!] };
    const result = oneRewrite(1, 0, 'right', original, rewritten, [{ kind: 'omit', pitch: 67, reason: reason('Omitted inner note') }]);

    const out = exportMusicXml(result, twoVoices);
    expect(count(out, '<rest/>')).toBe(1);
    const rest = out.match(/<note><rest\/>(?:(?!<\/note>).)*<\/note>/s)![0];
    expect(rest).toContain('<duration>8</duration>');
    expect(rest).toContain('<voice>2</voice>');
    expect(rest).toContain('<staff>1</staff>');
    expect(rest).not.toContain('<pitch>');

    const again = parseMusicXml(out);
    expect(again.moments[0]!.right!.notes.map(x => x.pitch)).toEqual([72]);
    expect(again.moments.map(m => m.beatOffset)).toEqual(parseMusicXml(twoVoices).moments.map(m => m.beatOffset));
    expect(again.timing).toEqual(parseMusicXml(twoVoices).timing);
  });

  const chordScore = score(
    [n('C', 4, 16, { staff: 1 }) + n('E', 4, 16, { staff: 1, chord: true }) + n('G', 4, 16, { staff: 1, chord: true })],
    { staves: 2 },
  );

  it('omit: the next chord note starts the chord when the first one is removed', () => {
    const original = chordOf('right', 0, [60, 64, 67], 4);
    const rewritten = chordOf('right', 0, [64, 67], 4);
    const out = exportMusicXml(oneRewrite(1, 0, 'right', original, rewritten, [{ kind: 'omit', pitch: 60, reason: 'x' }]), chordScore);

    expect(count(out, '<chord/>')).toBe(1);
    expect(count(out, '<note>')).toBe(2);
    expect(out.indexOf('<note><pitch><step>E</step>')).toBeGreaterThan(-1);
    expect(parseMusicXml(out).moments[0]!.right!.notes).toEqual([
      { pitch: 64, durationBeats: 4 },
      { pitch: 67, durationBeats: 4 },
    ]);
  });

  it('drop-double: removes one chord member', () => {
    const original = chordOf('right', 0, [60, 64, 67], 4);
    const rewritten = chordOf('right', 0, [60, 64], 4);
    const out = exportMusicXml(oneRewrite(1, 0, 'right', original, rewritten, [{ kind: 'drop-double', pitch: 67, reason: 'x' }]), chordScore);
    expect(count(out, '<note>')).toBe(2);
    expect(parseMusicXml(out).moments[0]!.right!.notes.map(x => x.pitch)).toEqual([60, 64]);
  });

  it('octave-shift: changes the octave and nothing else about the note', () => {
    const original = chordOf('right', 0, [60, 64, 67], 4);
    const rewritten = { ...original, notes: [original.notes[0]!, { pitch: 76, durationBeats: 4 }, original.notes[2]!] };
    const out = exportMusicXml(oneRewrite(1, 0, 'right', original, rewritten, [{ kind: 'octave-shift', pitch: 64, semitones: 12, reason: 'x' }]), chordScore);
    expect(out).toContain('<step>E</step><octave>5</octave>');
    expect(count(out, '<note>')).toBe(3);
    expect(parseMusicXml(out).moments[0]!.right!.notes.map(x => x.pitch)).toEqual([60, 76, 67]);
  });

  it('roll: marks every note left in the chord as arpeggiated, keeping its other notations', () => {
    const withSlur = score(
      [n('C', 4, 16, { staff: 1, notations: '<slur type="start" number="1"/>' }) + n('G', 4, 16, { staff: 1, chord: true }) + n('B', 4, 16, { staff: 1, chord: true })],
      { staves: 2 },
    );
    const original = chordOf('right', 0, [60, 67, 71], 4);
    const out = exportMusicXml(oneRewrite(1, 0, 'right', original, original, [{ kind: 'roll', reason: 'Roll it' }]), withSlur);
    expect(count(out, '<arpeggiate/>')).toBe(3);
    expect(out).toContain('<notations><slur type="start" number="1"/><arpeggiate/></notations>');
    expect(parseMusicXml(out).moments[0]!.right!.notes).toHaveLength(3);
  });

  it('roll: puts <notations> in front of <lyric> when a note has none yet', () => {
    const withLyric = score([n('C', 4, 16, { staff: 1 }).replace('</note>', '<lyric><text>la</text></lyric></note>') + n('G', 4, 16, { staff: 1, chord: true })], { staves: 2 });
    const original = chordOf('right', 0, [60, 67], 4);
    const out = exportMusicXml(oneRewrite(1, 0, 'right', original, original, [{ kind: 'roll', reason: 'x' }]), withLyric);
    expect(out).toContain('<staff>1</staff><notations><arpeggiate/></notations><lyric>');
  });

  it('hand-off: moves the note to the other staff and it reads back in the other hand', () => {
    const original = chordOf('right', 0, [60, 64, 67], 4);
    const rewritten = chordOf('right', 0, [64, 67], 4);
    const result = oneRewrite(1, 0, 'right', original, rewritten, [{ kind: 'hand-off', pitch: 60, toHand: 'left', reason: 'x' }]);
    const out = exportMusicXml(result, chordScore);
    const again = parseMusicXml(out);
    expect(again.moments[0]!.right!.notes.map(x => x.pitch)).toEqual([64, 67]);
    expect(again.moments[0]!.left!.notes).toEqual([{ pitch: 60, durationBeats: 4 }]);
    expect(normalize(again.moments)).toEqual(normalize(writtenMoments(result)));
  });

  it('hand-off from the left hand goes to staff 1, in a new voice', () => {
    const lowChords = score([n('C', 2, 16, { staff: 2 }) + n('G', 3, 16, { staff: 2, chord: true })], { staves: 2 });
    const original = chordOf('left', 0, [36, 55], 4);
    const rewritten = chordOf('left', 0, [36], 4);
    const out = exportMusicXml(oneRewrite(1, 0, 'left', original, rewritten, [{ kind: 'hand-off', pitch: 55, toHand: 'right', reason: 'x' }]), lowChords);
    // Voice 1 is the only voice, so notes handed to the right hand get voice 2.
    expect(out).toMatch(/<step>G<\/step><octave>3<\/octave><\/pitch><duration>16<\/duration><voice>2<\/voice><staff>1<\/staff><\/note><backup><duration>16<\/duration><\/backup>/);
    expect(out).toContain('<direction placement="below">');
    expect(parseMusicXml(out).moments[0]!.right!.notes.map(x => x.pitch)).toEqual([55]);
  });

  it('hand-off adds a <staff> element to a note that has none', () => {
    const noStaff = score([n('C', 4, 16) + n('E', 4, 16, { chord: true })], { staves: 2 });
    const original = chordOf('right', 0, [60, 64], 4);
    const out = exportMusicXml(
      oneRewrite(1, 0, 'right', original, chordOf('right', 0, [64], 4), [{ kind: 'hand-off', pitch: 60, toHand: 'left', reason: 'x' }]),
      noStaff,
    );
    expect(parseMusicXml(out).moments[0]!.left!.notes.map(x => x.pitch)).toEqual([60]);
  });

  it('hand-off in a one-staff score leaves the note where it is and still adds the reason', () => {
    const oneStaff = score([n('C', 4, 16) + n('E', 4, 16, { chord: true })]);
    const original = chordOf('right', 0, [60, 64], 4);
    const out = exportMusicXml(
      oneRewrite(1, 0, 'right', original, chordOf('right', 0, [64], 4), [{ kind: 'hand-off', pitch: 60, toHand: 'left', reason: 'Moved it' }]),
      oneStaff,
    );
    expect(count(out, '<staff>')).toBe(0);
    expect(out).toContain('<words font-style="italic">L.H. takes C4</words>');
    expect(count(out, '<note>')).toBe(2);
  });

  it('a tied note is edited along its whole tie', () => {
    const tied = score(
      [n('C', 4, 16, { staff: 1, tie: 'start' }) + n('E', 4, 16, { staff: 1, chord: true }), n('C', 4, 16, { staff: 1, tie: 'stop' }) + n('E', 4, 16, { staff: 1, chord: true })],
      { staves: 2 },
    );
    const original = chordOf('right', 0, [60, 64], 4);
    original.notes[0]!.durationBeats = 8;

    const omitted = exportMusicXml(
      oneRewrite(1, 0, 'right', original, { ...original, notes: [original.notes[1]!] }, [{ kind: 'omit', pitch: 60, reason: 'x' }]),
      tied,
    );
    expect(count(omitted, '<tie ')).toBe(0);
    expect(parseMusicXml(omitted).moments.map(m => m.right!.notes.map(x => x.pitch))).toEqual([[64], [64]]);
    expect(parseMusicXml(omitted).timing).toEqual(parseMusicXml(tied).timing);

    const shifted = exportMusicXml(
      oneRewrite(1, 0, 'right', original, { ...original, notes: [{ pitch: 72, durationBeats: 8 }, original.notes[1]!] }, [{ kind: 'octave-shift', pitch: 60, semitones: 12, reason: 'x' }]),
      tied,
    );
    expect(count(shifted, '<octave>5</octave>')).toBe(2);
    expect(parseMusicXml(shifted).moments[0]!.right!.notes[0]).toEqual({ pitch: 72, durationBeats: 8 });
    expect(parseMusicXml(shifted).moments).toHaveLength(2);
  });

  it('explains several moves in one direction', () => {
    const original = chordOf('right', 0, [60, 64, 67], 4);
    const out = exportMusicXml(
      oneRewrite(1, 0, 'right', original, original, [{ kind: 'roll', reason: 'First' }]),
      chordScore,
    );
    expect(count(out, '<words')).toBe(1);

    const two = exportMusicXml(
      oneRewrite(1, 0, 'right', original, chordOf('right', 0, [64, 67], 4), [
        { kind: 'roll', reason: 'First' },
        { kind: 'omit', pitch: 60, reason: 'Second' },
      ]),
      chordScore,
    );
    expect(two).toContain('>roll, omit C4</words>');
    expect(count(two, '<words')).toBe(1);
  });

  it('spells the label with flats in a flat key', () => {
    const flatKey = chordScore.replace('</divisions>', '</divisions><key><fifths>-3</fifths></key>');
    const original = chordOf('right', 0, [60, 63, 67], 4);
    const withEb = flatKey.replace('<step>E</step>', '<step>E</step><alter>-1</alter>');
    const out = exportMusicXml(
      oneRewrite(1, 0, 'right', original, chordOf('right', 0, [60, 67], 4), [{ kind: 'omit', pitch: 63, reason: 'x' }]),
      withEb,
    );
    expect(out).toContain('>omit E♭4</words>');
  });

  it('leaves the directions out when asked', () => {
    const original = chordOf('right', 0, [60, 64, 67], 4);
    const out = exportMusicXml(
      oneRewrite(1, 0, 'right', original, chordOf('right', 0, [64, 67], 4), [{ kind: 'omit', pitch: 60, reason: 'x' }]),
      chordScore,
      { directions: false },
    );
    expect(count(out, '<words')).toBe(0);
    expect(count(out, '<note>')).toBe(2);
  });
});

describe('exportMusicXml: a rewrite that does not belong to the score', () => {
  const xml = score([n('C', 4, 16, { staff: 1 }) + n('E', 4, 16, { staff: 1, chord: true })], { staves: 2 });

  it('throws ExportError for a chord that is not in the file', () => {
    const original = chordOf('right', 2, [60, 64], 4);
    const result = oneRewrite(1, 2, 'right', original, chordOf('right', 2, [60], 4), [{ kind: 'omit', pitch: 64, reason: 'x' }]);
    expect(() => exportMusicXml(result, xml)).toThrow(ExportError);
    expect(() => exportMusicXml(result, xml)).toThrow(/bar 1, beat 3, right hand/);
  });

  it('throws ExportError when the notes of the chord differ', () => {
    const original = chordOf('right', 0, [60, 65], 4);
    const result = oneRewrite(1, 0, 'right', original, chordOf('right', 0, [60], 4), [{ kind: 'omit', pitch: 65, reason: 'x' }]);
    expect(() => exportMusicXml(result, xml)).toThrow(/does not match/);
  });

  it('throws ExportError when the moves do not give the rewritten chord', () => {
    const original = chordOf('right', 0, [60, 64], 4);
    const result = oneRewrite(1, 0, 'right', original, chordOf('right', 0, [60, 64], 4), [{ kind: 'omit', pitch: 64, reason: 'x' }]);
    expect(() => exportMusicXml(result, xml)).toThrow(/do not give the rewritten chord/);
  });

  it('throws ParseError-free ExportError for a move on a note the chord does not have', () => {
    const original = chordOf('right', 0, [60, 64], 4);
    const result = oneRewrite(1, 0, 'right', original, chordOf('right', 0, [60], 4), [{ kind: 'omit', pitch: 61, reason: 'x' }]);
    expect(() => exportMusicXml(result, xml)).toThrow(/not in the chord/);
  });
});

// ---------------------------------------------------------------------------
// MusicXML: whole samples
// ---------------------------------------------------------------------------

describe.each(['brahms-op39-no15', 'chopin-op28-no15', 'chopin-op28-no20', 'rachmaninoff-op3-no2', 'brahms-op118-no2'])('sample %s', name => {
  const xml = sample(name);

  it.each([14, 16, 18, 20])('reads back as the rewritten moments at %s cm, with the same notes in the file', span => {
    const { parsed, result, exported } = rewriteXml(xml, span);
    const again = parseMusicXml(exported);
    expect(normalize(again.moments)).toEqual(normalize(writtenMoments(result)));
    expect(again.timing).toEqual(parsed.timing);
  });

  it('puts what it adds on its own line when the file is laid out one element per line', () => {
    const { exported, result } = rewriteXml(xml, 14);
    // Only sustained chords are rolled, so not every sample has a roll.
    // A bass-first spread (take the lowest note early) has no arpeggio sign.
    const rolls = result.moments.flatMap(m => [m.right, m.left]).some(c => c?.moves.some(mv => mv.kind === 'roll' && mv.bassFirst === undefined));
    if (rolls) {
      expect(exported).toContain('<arpeggiate/>');
      expect(exported).toMatch(/<staff>\d<\/staff>\n\s+<notations><arpeggiate\/><\/notations>\n/);
    } else {
      expect(exported).not.toContain('<arpeggiate/>');
    }
    expect(exported).toMatch(/\n\s+<direction placement="(above|below)">/);
  });

  it('keeps nearly every line of the original file', () => {
    const { exported, result } = rewriteXml(xml, 16);
    const changedChords = result.moments.flatMap(m => [m.right, m.left]).filter(c => c && c.moves.length > 0).length;
    expect(changedChords).toBeGreaterThan(0);
    const exportedLines = new Set(exported.split('\n').map(l => l.trim()).filter(Boolean));
    const originalLines = xml.split('\n').map(l => l.trim()).filter(Boolean);
    const kept = originalLines.filter(l => exportedLines.has(l)).length / originalLines.length;
    expect(kept).toBeGreaterThan(0.9);
  });
});

// ---------------------------------------------------------------------------
// MIDI
// ---------------------------------------------------------------------------

describe('exportMidi', () => {
  const moments: Moment[] = [
    { bar: 1, beatOffset: 0, right: chordOf('right', 0, [72, 76], 2), left: chordOf('left', 0, [48], 4) },
    { bar: 1, beatOffset: 2, right: chordOf('right', 2, [74], 0.5), left: null },
    { bar: 2, beatOffset: 1, right: null, left: chordOf('left', 1, [43], 1) },
  ];
  const unchanged = (ms: Moment[]): RewriteResult => ({
    moments: ms.map(m => ({
      bar: m.bar,
      beatOffset: m.beatOffset,
      right: m.right && { original: m.right, rewritten: m.right, moves: [] },
      left: m.left && { original: m.left, rewritten: m.left, moves: [] },
    })),
  });
  const timing: ScoreTiming = { bars: [{ bar: 1, beats: 3 }, { bar: 2, beats: 3 }], bpm: 100 };

  it('writes the right hand on track 0 and the left hand on track 1, with the pitch and length of each note', () => {
    const midi = new Midi(new Uint8Array(exportMidi(unchanged(moments), timing)));
    const ppq = midi.header.ppq;
    expect(midi.tracks).toHaveLength(2);
    expect(midi.tracks[0]!.name).toBe(RIGHT_HAND_TRACK_NAME);
    expect(midi.tracks[1]!.name).toBe(LEFT_HAND_TRACK_NAME);
    const summary = (i: number) => midi.tracks[i]!.notes.map(x => [x.midi, x.ticks / ppq, x.durationTicks / ppq]);
    expect(summary(0)).toEqual([[72, 0, 2], [76, 0, 2], [74, 2, 0.5]]);
    expect(summary(1)).toEqual([[48, 0, 4], [43, 4, 1]]);
  });

  it('writes the tempo and a time signature that gives the bar lengths', () => {
    const midi = new Midi(new Uint8Array(exportMidi(unchanged(moments), timing)));
    expect(midi.header.tempos[0]!.bpm).toBeCloseTo(100, 3);
    expect(midi.header.timeSignatures.map(t => [t.ticks, ...t.timeSignature])).toEqual([[0, 3, 4]]);
  });

  it('writes a short pickup bar and a change of bar length as time-signature events', () => {
    const pickup: ScoreTiming = { bars: [{ bar: 0, beats: 1 }, { bar: 1, beats: 3 }, { bar: 2, beats: 3 }], bpm: 80 };
    const midi = new Midi(new Uint8Array(exportMidi(unchanged([{ ...moments[0]!, bar: 0, beatOffset: 0 }, { ...moments[2]!, bar: 2 }]), pickup)));
    const ppq = midi.header.ppq;
    expect(midi.header.timeSignatures.map(t => [t.ticks / ppq, ...t.timeSignature])).toEqual([[0, 1, 4], [1, 3, 4]]);
    expect(midi.tracks[1]!.notes.map(x => x.ticks / ppq)).toEqual([0, 1 + 3 + 1]);
  });

  it('assumes 4/4 bars when it is given no timing', () => {
    const midi = new Midi(new Uint8Array(exportMidi(unchanged(moments))));
    const ppq = midi.header.ppq;
    expect(midi.header.timeSignatures.map(t => t.timeSignature)).toEqual([[4, 4]]);
    expect(midi.tracks[1]!.notes.map(x => x.ticks / ppq)).toEqual([0, 5]);
  });

  it('writes a note handed to the other hand on that hand\'s track, with its own length', () => {
    const original = chordOf('right', 0, [48, 64, 67], 1);
    original.notes[0]!.durationBeats = 4;
    const result: RewriteResult = {
      moments: [{
        bar: 1,
        beatOffset: 0,
        right: { original, rewritten: { ...original, notes: [original.notes[1]!, original.notes[2]!] }, moves: [{ kind: 'hand-off', pitch: 48, toHand: 'left', reason: 'x' }] },
        left: null,
      }],
    };
    const midi = new Midi(new Uint8Array(exportMidi(result)));
    expect(midi.tracks[0]!.notes.map(x => x.midi)).toEqual([64, 67]);
    expect(midi.tracks[1]!.notes.map(x => [x.midi, x.durationTicks / midi.header.ppq])).toEqual([[48, 4]]);
  });

  it('reads back as the rewritten moments', () => {
    const parsed = parseMusicXml(sample('rachmaninoff-op3-no2'));
    const reach = computeHandReach(16);
    const result = rewriteScore(parsed.moments, reach, reach, 'conventional');
    const again = parseMidiScore(exportMidi(result, parsed.timing));
    const key = (ms: Moment[], t: ScoreTiming) => {
      const at = absoluteBeats(ms, t);
      return ms
        .flatMap((m, i) => (['right', 'left'] as const).flatMap(h => (m[h]?.notes ?? []).map(x => `${Math.round(at[i]! * 480)}|${h}|${x.pitch}|${Math.round(x.durationBeats * 480)}`)))
        .sort();
    };
    // The file holds the notes as they are played: rolls from the bottom up, early notes before the beat.
    const performedKeys = settleOverlaps(playedTicks(result, parsed.timing))
      .map(x => `${x.start}|${x.h}|${x.pitch}|${x.length}`)
      .sort();
    // Two voices that double a pitch at the same moment give one MIDI note.
    const once = (keys: string[]) => [...new Set(keys)];
    expect(once(key(again.moments, again.timing))).toEqual(once(performedKeys));
    expect(again.singleStaffWarning).toBe(false);
  });

  it('reads back an exported file with one hand empty as the same hand', () => {
    const rightOnly: Moment[] = [{ bar: 1, beatOffset: 0, right: chordOf('right', 0, [40, 44], 1), left: null }];
    const again = parseMidiScore(exportMidi(unchanged(rightOnly)));
    expect(again.moments[0]!.right!.notes.map(x => x.pitch)).toEqual([40, 44]);
    expect(again.moments[0]!.left).toBeNull();
    expect(again.singleStaffWarning).toBe(false);
  });
});


/** One played note as a MIDI file holds it, in ticks. */
type TickNote = { start: number; h: Hand; pitch: number; length: number };

/**
 * What a MIDI file keeps of a list of played notes. It cannot hold one pitch twice at once in a
 * hand: a copy that starts together with a longer one is dropped, and a copy struck again while it
 * sounds ends at the new onset.
 */
function settleOverlaps(all: TickNote[]): TickNote[] {
  return all
    .filter((x, i) => !all.some((y, j) =>
      j !== i && y.h === x.h && y.pitch === x.pitch && y.start === x.start
      && (y.length > x.length || (y.length === x.length && j < i))))
    .map(x => {
      const later = all.filter(y => y.h === x.h && y.pitch === x.pitch && y.start > x.start).map(y => y.start);
      return { ...x, length: Math.min(x.start + x.length, ...later) - x.start };
    });
}

/** The notes of the rewrite as they are played, in ticks at 480 per quarter note. */
const playedTicks = (result: RewriteResult, timing: ScoreTiming | undefined): TickNote[] =>
  performedNotes(result, timing).map(x => ({ start: Math.round(x.beat * 480), h: x.hand, pitch: x.pitch, length: Math.round(x.durationBeats * 480) }));

// ---------------------------------------------------------------------------
// Property 10 and 11
// ---------------------------------------------------------------------------

const arbRightPitches = fc.option(fc.uniqueArray(fc.integer({ min: 44, max: 90 }), { minLength: 1, maxLength: 5 }), { nil: null });
const arbLeftPitches = fc.option(fc.uniqueArray(fc.integer({ min: 24, max: 72 }), { minLength: 1, maxLength: 5 }), { nil: null });

const arbHandBar = (pitches: typeof arbRightPitches): fc.Arbitrary<HandBar> =>
  fc.record({
    quarters: fc.array(pitches, { minLength: 4, maxLength: 4 }),
    halves: fc.array(pitches, { minLength: 2, maxLength: 2 }),
  });

const arbBar: fc.Arbitrary<BarSpec> = fc.record({ right: arbHandBar(arbRightPitches), left: arbHandBar(arbLeftPitches) });
const arbBars = fc.array(arbBar, { minLength: 1, maxLength: 4 });
const arbSpanCm = fc.float({ min: 14.0, max: 28.0, noNaN: true });

describe('Property 10 — MusicXML round-trip fidelity', () => {
  // Feature: score-xray, Property 10: MusicXML round-trip fidelity
  it('a generated score reads back as it was written', () => {
    fc.assert(
      fc.property(arbBars, bars => {
        const { moments } = parseMusicXml(barsToMusicXml(bars));
        return JSON.stringify(normalize(moments)) === JSON.stringify(normalize(barsToMoments(bars)));
      }),
      { numRuns: 200 },
    );
  }, 30_000);

  // Feature: score-xray, Property 10: MusicXML round-trip fidelity
  it('exporting a rewritten score and reading it again gives the rewritten moments', () => {
    fc.assert(
      fc.property(arbBars, arbSpanCm, arbSpanCm, arbKeyboard, (bars, rightSpan, leftSpan, keyboard) => {
        const xml = barsToMusicXml(bars);
        const parsed = parseMusicXml(xml);
        const result = rewriteScore(parsed.moments, computeHandReach(rightSpan, keyboard), computeHandReach(leftSpan, keyboard), keyboard);
        const again = parseMusicXml(exportMusicXml(result, xml));
        return JSON.stringify(normalize(again.moments)) === JSON.stringify(normalize(writtenMoments(result)))
          && JSON.stringify(again.timing) === JSON.stringify(parsed.timing);
      }),
      { numRuns: 200 },
    );
  }, 30_000);
});

describe('regression — two voices of one hand play the same pitch with different lengths', () => {
  // Seed 820605307 of Property 10: the right hand has 44 and 61 in a quarter and a half note at once.
  // A move names a pitch and acts on its first copy, so the engine and the exporter must agree on it.
  const bars: BarSpec[] = [{
    right: { quarters: [[44, 80, 56, 61, 64], null, null, null], halves: [[44, 54, 45, 66, 69], null] },
    left: { quarters: [null, null, null, null], halves: [[24], null] },
  }];
  it('exports and reads back as the rewritten moments', () => {
    const xml = barsToMusicXml(bars);
    const parsed = parseMusicXml(xml);
    const result = rewriteScore(parsed.moments, computeHandReach(23.956666946411133, 'DS6.0'), computeHandReach(14, 'DS6.0'), 'DS6.0');
    const again = parseMusicXml(exportMusicXml(result, xml));
    expect(normalize(again.moments)).toEqual(normalize(writtenMoments(result)));
  });

  it('a lowest note taken early is the last copy of its pitch, so a drop of the first copy replays on the same note', () => {
    const chord: Chord = {
      hand: 'right',
      beatOffset: 0,
      notes: [{ pitch: 61, durationBeats: 1 }, { pitch: 73, durationBeats: 1 }, { pitch: 85, durationBeats: 1 }, { pitch: 61, durationBeats: 2 }, { pitch: 80, durationBeats: 2 }, { pitch: 44, durationBeats: 1 }],
    };
    const reach = computeHandReach(14, 'conventional');
    const result = rewriteScore([{ bar: 1, beatOffset: 0, right: chord, left: null }], reach, reach, 'conventional');
    expect(result.moments[0]!.right!.moves.map(m => m.kind)).toEqual(['hand-off', 'drop-double', 'drop-double', 'roll']);
    expect(result.moments[0]!.right!.moves.at(-1)).toEqual(expect.objectContaining({ bassFirst: 61 }));
    expect(result.moments[0]!.right!.rewritten.notes[0]).toEqual({ pitch: 61, durationBeats: 2 });
  });
});

describe('Property 11 — MIDI round-trip fidelity', () => {
  const GRID = [0, 0.5, 1, 1 / 3, 1.5, 2, 2 + 2 / 3, 3];
  const arbDuration = fc.constantFrom(0.25, 0.5, 1, 1 / 3, 2, 4);
  const arbChord = (hand: Hand, min: number, max: number) =>
    fc.option(
      fc.uniqueArray(fc.tuple(fc.integer({ min, max }), arbDuration), { minLength: 1, maxLength: 5, selector: ([p]) => p })
        .map(pairs => ({ hand, beatOffset: 0, notes: pairs.map(([pitch, durationBeats]) => ({ pitch, durationBeats })) })),
      { nil: null },
    );
  const arbScore = fc.record({
    beatsPerBar: fc.constantFrom(3, 4),
    pickup: fc.constantFrom(null, 1, 2),
    bpm: fc.integer({ min: 40, max: 180 }),
    slots: fc.uniqueArray(
      fc.record({ bar: fc.integer({ min: 1, max: 6 }), beat: fc.constantFrom(...GRID), right: arbChord('right', 44, 90), left: arbChord('left', 24, 72) }),
      { minLength: 1, maxLength: 12, selector: s => `${s.bar}|${s.beat}` },
    ),
  });

  // Feature: score-xray, Property 11: MIDI round-trip fidelity
  it('exporting a rewritten score and reading it again gives the same notes within one tick', () => {
    fc.assert(
      fc.property(arbScore, arbSpanCm, arbSpanCm, arbKeyboard, (spec, rightSpan, leftSpan, keyboard) => {
        const moments: Moment[] = spec.slots
          .filter(s => s.beat < spec.beatsPerBar)
          .map(s => ({
            bar: s.bar,
            beatOffset: s.beat,
            right: s.right && { ...s.right, beatOffset: s.beat },
            left: s.left && { ...s.left, beatOffset: s.beat },
          }))
          .filter(m => m.right || m.left)
          .sort((a, b) => a.bar - b.bar || a.beatOffset - b.beatOffset);
        if (moments.length === 0) return true;

        const timing: ScoreTiming = {
          bars: [
            ...(spec.pickup === null ? [] : [{ bar: 0, beats: spec.pickup }]),
            ...Array.from({ length: 7 }, (_, i) => ({ bar: i + 1, beats: spec.beatsPerBar })),
          ],
          bpm: spec.bpm,
        };
        const result = rewriteScore(moments, computeHandReach(rightSpan, keyboard), computeHandReach(leftSpan, keyboard), keyboard);
        const again = parseMidiScore(exportMidi(result, timing));

        const ticks = (b: number) => Math.round(b * 480);
        const notes = (ms: Moment[], t: ScoreTiming) => {
          const at = absoluteBeats(ms, t);
          return ms.flatMap((m, i) =>
            (['right', 'left'] as const).flatMap(h => (m[h]?.notes ?? []).map(x => ({ start: ticks(at[i]!), h, pitch: x.pitch, length: ticks(x.durationBeats) }))),
          );
        };
        // MIDI cannot hold one pitch twice at once in a hand: a copy that starts together with
        // a longer one is dropped, and a copy struck again while it sounds ends at the new onset.
        const settled = settleOverlaps(playedTicks(result, timing));
        // Sorted by hand and pitch first: a reader may place two onsets a tick apart at the same moment
        // (the notes of a roll are 25 ticks apart, but another note can fall between them).
        const order = (p: TickNote, q: TickNote) => p.h.localeCompare(q.h) || p.pitch - q.pitch || p.start - q.start || p.length - q.length;
        const a = settled.sort(order);
        const b = notes(again.moments, again.timing).sort(order);
        return a.length === b.length && a.every((x, i) =>
          Math.abs(x.start - b[i]!.start) <= 1 && x.h === b[i]!.h && x.pitch === b[i]!.pitch && Math.abs(x.length - b[i]!.length) <= 1);
      }),
      { numRuns: 200 },
    );
  }, 30_000);
});
