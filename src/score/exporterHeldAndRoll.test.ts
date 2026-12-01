// @vitest-environment jsdom
/**
 * Export of a held note let go of for the pedal (MusicXML: a shortened note and
 * a pedal mark) and of a rolled chord or an early lowest note (MIDI: the notes
 * as they are played).
 */

import { describe, it, expect } from 'vitest';
import { Midi } from '@tonejs/midi';
import { writtenMoments } from '../engine/resolve.ts';
import { rewriteScore } from '../engine/rewriter.ts';
import type { Chord, Hand, Moment, RewriteMove, RewriteResult, ScoreTiming } from '../engine/types.ts';
import { computeHandReach } from '../reach/reachModel.ts';
import { exportMidi, exportMusicXml } from './exporter.ts';
import { parseMidiScore } from './midiParser.ts';
import { parseMusicXml } from './musicXmlParser.ts';
import { n, score } from './testScores.ts';

const count = (text: string, part: string): number => text.split(part).length - 1;

/** Moments as comparable text, notes sorted. */
function normalize(moments: Moment[]): string[] {
  const chord = (c: Chord | null) =>
    c ? [...c.notes].sort((a, b) => a.pitch - b.pitch || a.durationBeats - b.durationBeats).map(x => `${x.pitch}/${x.durationBeats}`).join(',') : '-';
  return moments.filter(m => m.right || m.left).map(m => `${m.bar}@${m.beatOffset} R[${chord(m.right)}] L[${chord(m.left)}]`);
}

const rest = (duration: number, voice: number, staff: number) => n('C', 4, duration, { rest: true, voice, staff });

/** Two staves, 4/4, four divisions to a beat. `left` is the inside of one left-hand bar (staff 2), `right` the right hand's. */
const twoStaves = (bars: { right: string; left: string }[]) =>
  score(
    bars.map(b => `${b.right}<backup><duration>16</duration></backup>${b.left}`),
    { staves: 2, divisions: 4 },
  );

function rewrite(xml: string, span: number) {
  const parsed = parseMusicXml(xml);
  const reach = computeHandReach(span);
  const result = rewriteScore(parsed.moments, reach, reach, 'conventional', parsed.timing);
  return { parsed, result };
}

// ---------------------------------------------------------------------------
// MusicXML: a held note let go of for the pedal
// ---------------------------------------------------------------------------

describe('exportMusicXml: release-held', () => {
  // The left hand holds C3 for four beats (voice 3) and strikes D4 on beat 2 (voice 4): a ninth, too wide at 18 cm.
  const alone = twoStaves([
    {
      right: rest(16, 1, 1),
      left: n('C', 3, 16, { voice: 3, staff: 2 }) + `<backup><duration>16</duration></backup>` + rest(4, 4, 2) + n('D', 4, 4, { voice: 4, staff: 2 }) + rest(8, 4, 2),
    },
  ]);

  it('writes C3 as one beat, a hidden rest for the other three, and a pedal down and up', () => {
    const { result } = rewrite(alone, 18);
    expect(result.moments[1]!.left!.moves.map(m => m.kind)).toEqual(['release-held']);
    const out = exportMusicXml(result, alone);

    // The held note is a quarter note (4 divisions); a hidden rest of 12 divisions follows it.
    expect(out).toMatch(/<step>C<\/step><octave>3<\/octave><\/pitch>\s*<duration>4<\/duration>/);
    expect(out).toContain('<type>quarter</type>');
    expect(out).toMatch(/<note print-object="no"><rest\/><duration>12<\/duration><voice>3<\/voice><type>half<\/type><dot\/><staff>2<\/staff><\/note>/);
    // The pedal goes down where D4 is struck, and up where C3 used to end.
    expect(count(out, '<pedal type="start"')).toBe(1);
    expect(count(out, '<pedal type="stop"')).toBe(1);
    expect(out.indexOf('<pedal type="start"')).toBeLessThan(out.indexOf('<step>D</step>'));
    expect(out.indexOf('<pedal type="stop"')).toBeGreaterThan(out.indexOf('print-object="no"'));
  });

  it('reads back as the written rewrite: C3 for one beat, D4 on beat 2, and the bar still four beats long', () => {
    const { parsed, result } = rewrite(alone, 18);
    const again = parseMusicXml(exportMusicXml(result, alone));
    expect(normalize(again.moments)).toEqual(normalize(writtenMoments(result)));
    expect(normalize(again.moments)).toEqual(['1@0 R[-] L[48/1]', '1@1 R[-] L[62/1]']);
    expect(again.timing).toEqual(parsed.timing);
  });

  it('adds the pedal marks to the score the app draws too (without the word direction)', () => {
    const { result } = rewrite(alone, 18);
    const out = exportMusicXml(result, alone, { directions: false });
    expect(count(out, '<words')).toBe(0);
    expect(count(out, '<pedal type="start"')).toBe(1);
  });

  it('puts the words "release C3 to pedal" before the chord that lets go', () => {
    const { result } = rewrite(alone, 18);
    expect(exportMusicXml(result, alone)).toContain('<words font-style="italic">release C3 to pedal</words>');
  });

  // C3 and G3 are one chord of voice 3; only C3 is in the way of D4.
  const inChord = twoStaves([
    {
      right: rest(16, 1, 1),
      left:
        n('C', 3, 16, { voice: 3, staff: 2 }) + n('G', 3, 16, { voice: 3, staff: 2, chord: true }) +
        `<backup><duration>16</duration></backup>` + rest(4, 4, 2) + n('D', 4, 4, { voice: 4, staff: 2 }) + rest(8, 4, 2),
    },
  ]);

  it('lets go of the note that shares its chord by moving it to a voice of its own, and G3 stays a whole note', () => {
    const { parsed, result } = rewrite(inChord, 18);
    expect(result.moments[1]!.left!.moves).toEqual([expect.objectContaining({ kind: 'release-held', pitch: 48 })]);
    const out = exportMusicXml(result, inChord);
    const again = parseMusicXml(out);
    expect(normalize(again.moments)).toEqual(['1@0 R[-] L[48/1,55/4]', '1@1 R[-] L[62/1]']);
    expect(normalize(again.moments)).toEqual(normalize(writtenMoments(result)));
    expect(again.timing).toEqual(parsed.timing);
    expect(again.moments[0]!.left!.notes.length).toBe(2);
  });

  // C3 is tied from bar 1 into bar 2 (eight beats); D4 is struck on beat 2 of bar 2: C3 is held for five beats.
  const tied = twoStaves([
    { right: rest(16, 1, 1), left: n('C', 3, 16, { voice: 3, staff: 2, tie: 'start' }) },
    {
      right: rest(16, 1, 1),
      left: n('C', 3, 16, { voice: 3, staff: 2, tie: 'stop' }) + `<backup><duration>16</duration></backup>` + rest(4, 4, 2) + n('D', 4, 4, { voice: 4, staff: 2 }) + rest(8, 4, 2),
    },
  ]);

  it('cuts a tied note along its whole tie: the first bar stays, the second is shortened, and the tie ends there', () => {
    const { parsed, result } = rewrite(tied, 18);
    expect(parsed.moments[0]!.left!.notes).toEqual([{ pitch: 48, durationBeats: 8 }]);
    expect(result.moments[1]!.left!.moves).toEqual([expect.objectContaining({ kind: 'release-held', keptBeats: 5 })]);
    const out = exportMusicXml(result, tied);
    const again = parseMusicXml(out);
    expect(normalize(again.moments)).toEqual(['1@0 R[-] L[48/5]', '2@1 R[-] L[62/1]']);
    expect(again.timing).toEqual(parsed.timing);
    expect(count(out, '<tie type="start"/>')).toBe(1);
    expect(count(out, '<tie type="stop"/>')).toBe(1);
  });

  it('a held note that is cut at the end of a tied piece turns the later pieces into hidden rests', () => {
    // D4 on beat 1 of bar 2: C3 is held for exactly the first bar.
    const second = twoStaves([
      { right: rest(16, 1, 1), left: n('C', 3, 16, { voice: 3, staff: 2, tie: 'start' }) },
      { right: rest(16, 1, 1), left: n('C', 3, 16, { voice: 3, staff: 2, tie: 'stop' }) + `<backup><duration>16</duration></backup>` + n('D', 4, 4, { voice: 4, staff: 2 }) + rest(12, 4, 2) },
    ]);
    const { parsed, result } = rewrite(second, 18);
    const move = result.moments[1]!.left!.moves[0]!;
    expect(move).toEqual(expect.objectContaining({ kind: 'release-held', keptBeats: 4 }));
    const out = exportMusicXml(result, second);
    const again = parseMusicXml(out);
    expect(normalize(again.moments)).toEqual(['1@0 R[-] L[48/4]', '2@0 R[-] L[62/1]']);
    expect(again.timing).toEqual(parsed.timing);
    expect(count(out, '<tie type="start"/>')).toBe(0);
  });

  it('changes nothing for a release whose note is not in the score', () => {
    const { parsed, result } = rewrite(alone, 18);
    const stale: RewriteResult = {
      moments: result.moments.map(m => ({
        ...m,
        left: m.left && { ...m.left, moves: m.left.moves.map(mv => (mv.kind === 'release-held' ? { ...mv, pitch: 50 } : mv)) },
      })),
    };
    const out = exportMusicXml(stale, alone, { directions: false });
    expect(count(out, '<pedal')).toBe(0);
    expect(normalize(parseMusicXml(out).moments)).toEqual(normalize(parsed.moments));
  });
});

// ---------------------------------------------------------------------------
// MIDI: rolls, early notes and pedal-held notes as they are played
// ---------------------------------------------------------------------------

describe('exportMusicXml: a note handed from under the held melody, the left hand letting go of its bass', () => {
  // Brahms Op. 118 No. 2, bar 1, shortened to 4/4: the right hand holds F#4 D5 for two beats (voice 1) and its inner
  // voice plays F#4 D4 A3 F#3 in eighths (voice 2); the left hand strikes A1 for a beat (voice 3). At 15 cm D4, A3 and
  // F#3 go to the left hand, which lets go of A1 for the pedal as it takes D4.
  const brahms = twoStaves([
    {
      right:
        n('F', 4, 8, { alter: 1, voice: 1 }) + n('D', 5, 8, { voice: 1, chord: true }) + rest(8, 1, 1) +
        `<backup><duration>16</duration></backup>` +
        n('F', 4, 2, { alter: 1, voice: 2 }) + n('D', 4, 2, { voice: 2 }) + n('A', 3, 2, { voice: 2 }) + n('F', 3, 2, { alter: 1, voice: 2 }) + rest(8, 2, 1),
      left: n('A', 1, 4, { voice: 3, staff: 2 }) + rest(12, 3, 2),
    },
  ]);

  it('reads back as the written rewrite: the left hand plays D4 A3 F#3, A1 is an eighth, D5 stays a half note', () => {
    const { result } = rewrite(brahms, 15);
    expect(result.moments[1]!.right!.moves.map(m => m.kind)).toEqual(['hand-off', 'release-held']);
    const out = exportMusicXml(result, brahms);
    const again = parseMusicXml(out);
    expect(normalize(again.moments)).toEqual(normalize(writtenMoments(result)));
    expect(normalize(again.moments)).toEqual([
      '1@0 R[66/0.5,66/2,74/2] L[33/0.5]',
      '1@0.5 R[-] L[62/0.5]',
      '1@1 R[-] L[57/0.5]',
      '1@1.5 R[-] L[54/0.5]',
    ]);
    // One pedal down, where D4 is struck (before the left hand's D4), and one pedal up.
    expect(count(out, '<pedal type="start"')).toBe(1);
    expect(count(out, '<pedal type="stop"')).toBe(1);
    expect(out).not.toContain('<!--strike-->');
  });
});

describe('exportMidi: the rewrite as it is played', () => {
  const timing: ScoreTiming = { bars: [{ bar: 1, beats: 4 }, { bar: 2, beats: 4 }], bpm: 60 };
  const chordOf = (hand: Hand, beatOffset: number, notes: [number, number][]): Chord => ({
    hand,
    beatOffset,
    notes: notes.map(([pitch, durationBeats]) => ({ pitch, durationBeats })),
  });
  const oneMoment = (bar: number, beat: number, hand: Hand, original: Chord, moves: RewriteMove[]): RewriteResult['moments'][number] => ({
    bar,
    beatOffset: beat,
    right: null,
    left: null,
    [hand]: { original, rewritten: original, moves },
  });
  const read = (result: RewriteResult) => new Midi(new Uint8Array(exportMidi(result, timing)));

  it('writes a rolled chord from the bottom up, about 40 ms apart, ending together', () => {
    const original = chordOf('right', 0, [[67, 2], [48, 2], [60, 2], [64, 2]]);
    const midi = read({ moments: [oneMoment(1, 0, 'right', original, [{ kind: 'roll', reason: 'roll' }])] });
    const ppq = midi.header.ppq;
    const notes = midi.tracks[0]!.notes;
    expect(notes.map(x => x.midi)).toEqual([48, 60, 64, 67]);
    // At 60 bpm a beat is one second, so 40 ms is 0.04 beats.
    notes.forEach((x, i) => expect(Math.abs(x.ticks - Math.round(i * 0.04 * ppq))).toBeLessThanOrEqual(1));
    notes.forEach(x => expect(Math.abs(x.ticks + x.durationTicks - 2 * ppq)).toBeLessThanOrEqual(1));
  });

  it('reads back with the roll in the order of the notes', () => {
    const original = chordOf('right', 0, [[67, 2], [48, 2], [60, 2], [64, 2]]);
    const again = parseMidiScore(exportMidi({ moments: [oneMoment(1, 0, 'right', original, [{ kind: 'roll', reason: 'roll' }])] }, timing));
    const starts = again.moments.flatMap(m => (m.right?.notes ?? []).map(x => [m.beatOffset, x.pitch] as const));
    expect(starts.map(([, p]) => p)).toEqual([48, 60, 64, 67]);
    expect(starts.map(([b]) => b)).toEqual([...starts.map(([b]) => b)].sort((a, b) => a - b));
  });

  it('writes the lowest note of an early-bass chord a sixteenth before the beat, and the rest on the beat', () => {
    const before = chordOf('right', 0, [[84, 1]]);
    const upper = chordOf('right', 2, [[56, 1], [60, 1], [67, 1]]);
    const midi = read({
      moments: [
        oneMoment(1, 0, 'right', before, []),
        oneMoment(1, 2, 'right', upper, [{ kind: 'roll', bassFirst: 56, reason: 'early' }]),
      ],
    });
    const ppq = midi.header.ppq;
    const byPitch = (p: number) => midi.tracks[0]!.notes.find(x => x.midi === p)!;
    expect(byPitch(56).ticks).toBe(2 * ppq - ppq / 4);
    expect(byPitch(56).ticks + byPitch(56).durationTicks).toBe(3 * ppq); // still ends with the chord
    expect(byPitch(60).ticks).toBe(2 * ppq);
    expect(byPitch(67).ticks).toBe(2 * ppq);
  });

  it('never writes the early note before the hand\'s previous chord', () => {
    const before = chordOf('right', 1.9, [[84, 0.1]]);
    const upper = chordOf('right', 2, [[56, 1], [60, 1], [67, 1]]);
    const midi = read({
      moments: [
        oneMoment(1, 1.9, 'right', before, []),
        oneMoment(1, 2, 'right', upper, [{ kind: 'roll', bassFirst: 56, reason: 'early' }]),
      ],
    });
    const ppq = midi.header.ppq;
    const bass = midi.tracks[0]!.notes.find(x => x.midi === 56)!;
    expect(bass.ticks).toBe(Math.round(1.9 * ppq));
  });

  it('keeps a held note let go of for the pedal at its full length', () => {
    const held = chordOf('left', 0, [[48, 4]]);
    const struck = chordOf('left', 1, [[62, 1]]);
    const midi = read({
      moments: [
        oneMoment(1, 0, 'left', held, []),
        oneMoment(1, 1, 'left', struck, [{ kind: 'release-held', pitch: 48, fromBar: 1, fromBeatOffset: 0, atBeatOffset: 1, keptBeats: 1, reason: 'pedal' }]),
      ],
    });
    const ppq = midi.header.ppq;
    const c3 = midi.tracks[1]!.notes.find(x => x.midi === 48)!;
    expect([c3.ticks, c3.durationTicks]).toEqual([0, 4 * ppq]);
  });
});
