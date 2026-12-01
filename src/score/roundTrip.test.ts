// @vitest-environment jsdom
/**
 * Task 23: load a built-in sample, rewrite it, export it, read the export
 * back, and check what has to stay true.
 *
 * Every sample in `public/samples/` runs at 18.0 cm, 20.1 cm (the average
 * woman's span) and 22.6 cm (the average man's span; Boyle, Boyle & Booker
 * 2015). Chopin Op. 28 No. 20 also runs at the 16 cm the task names.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rewriteScore } from '../engine/rewriter.ts';
import { performedNotes } from '../engine/performance.ts';
import { writtenMoments } from '../engine/resolve.ts';
import { absoluteBeats } from '../engine/timing.ts';
import { assessRewrite, assessScore, changedChords } from '../engine/xray.ts';
import type { Hand, Moment, ScoreTiming } from '../engine/types.ts';
import { AVERAGE_SPAN_CM, computeHandReach } from '../reach/reachModel.ts';
import { exportMidi, exportMusicXml } from './exporter.ts';
import { parseMidiScore } from './midiParser.ts';
import { parseMusicXml } from './musicXmlParser.ts';

const SAMPLES_DIR = `${resolve(dirname(fileURLToPath(import.meta.url)), '../../public/samples')}/`;

const SAMPLES = [
  'brahms-op39-no15.xml',
  'chopin-op28-no15.xml',
  'chopin-op28-no20.xml',
  'rachmaninoff-op3-no2.xml',
  'brahms-op118-no2.xml',
];
const SPANS = [18, AVERAGE_SPAN_CM.woman, AVERAGE_SPAN_CM.man];
const HANDS: readonly Hand[] = ['right', 'left'];

/** One note of a score, placed by bar, beat and hand. */
type Placed = { bar: number; beat: number; hand: Hand; pitch: number; beats: number };

const place = (moments: Moment[]): Placed[] =>
  moments.flatMap(m =>
    HANDS.flatMap(hand =>
      (m[hand]?.notes ?? []).map(n => ({ bar: m.bar, beat: m.beatOffset, hand, pitch: n.pitch, beats: n.durationBeats })),
    ),
  );

const spot = (p: Placed) => `${p.bar}|${p.beat.toFixed(4)}|${p.hand}|${p.pitch}`;

function run(file: string, span: number) {
  const xml = readFileSync(`${SAMPLES_DIR}${file}`, 'utf8');
  const parsed = parseMusicXml(xml);
  const reach = computeHandReach(span, 'conventional');
  const result = rewriteScore(parsed.moments, reach, reach, 'conventional', parsed.timing);
  // `written` is the notation after the rewrite: a held note let go of for the pedal is a shorter note there.
  return { xml, parsed, reach, result, written: writtenMoments(result) };
}

const cases = [
  ...SAMPLES.flatMap(file => SPANS.map(span => [file, span] as const)),
  ['chopin-op28-no20.xml', 16] as const,
];

describe.each(cases)('%s at %s cm: load, rewrite, export, read back', (file, span) => {
  const { xml, parsed, reach, result, written } = run(file, span);

  it('rewrites only chords that were too wide, and nothing when there are none', () => {
    const before = assessScore(parsed.moments, { right: reach, left: reach }, 'conventional', parsed.timing);
    const tooWide = new Set(before.filter(c => c.status === 'unreachable').map(c => c.id));
    const changed = changedChords(result).map(c => c.id);
    // Letting go of a held note for the pedal at one chord also cures the chords after it that
    // were too wide because of the same note, so the rewrite may change fewer chords than were too wide.
    expect(changed.filter(id => !tooWide.has(id))).toEqual([]);
    if (tooWide.size === 0) expect(changed).toEqual([]);
    if (tooWide.size === 0) expect(exportMusicXml(result, xml)).toBe(xml);
    expect(changed.length).toBeLessThanOrEqual(tooWide.size);
  });

  it('leaves no chord too wide to hold, except one the rewrite rolls (Property 1)', () => {
    const tooWide = assessRewrite(result, { right: reach, left: reach }, 'conventional', parsed.timing).filter(
      c => c.status === 'unreachable' && !c.rolled,
    );
    expect(tooWide.map(c => c.id)).toEqual([]);
  });

  it('exports MusicXML that reads back with the same moments and notes', () => {
    const again = parseMusicXml(exportMusicXml(result, xml));
    expect(again.moments).toHaveLength(written.length);
    const back = place(again.moments).map(spot).sort();
    const expected = place(written).map(spot).sort();
    // Every rewritten note is in the re-read score at the same pitch, hand, bar and beat.
    const have = new Set(back);
    expect(expected.filter(s => !have.has(s))).toEqual([]);
    expect(back).toEqual(expected);
    expect(again.timing).toEqual(parsed.timing);
  });

  it('exports MIDI that reads back with the same pitches and durations within one tick', () => {
    const again = parseMidiScore(exportMidi(result, parsed.timing));
    const ticks = (beats: number) => Math.round(beats * 480);
    const notes = (ms: Moment[], timing: ScoreTiming) => {
      const at = absoluteBeats(ms, timing);
      return ms.flatMap((m, i) =>
        HANDS.flatMap(hand =>
          (m[hand]?.notes ?? []).map(n => ({ start: ticks(at[i]!), hand, pitch: n.pitch, length: ticks(n.durationBeats) })),
        ),
      );
    };
    // What the file has to hold: the notes as they are played, rolls and early notes included.
    const performed = performedNotes(result, parsed.timing).map(n => ({ start: ticks(n.beat), hand: n.hand, pitch: n.pitch, length: ticks(n.durationBeats) }));
    // MIDI cannot hold one pitch twice at once in a hand: a copy that starts with a longer
    // one is dropped, and a copy struck again while it sounds ends at the new onset.
    const all = performed;
    const settled = all
      .filter(
        (x, i) =>
          !all.some(
            (y, j) =>
              j !== i && y.hand === x.hand && y.pitch === x.pitch && y.start === x.start &&
              (y.length > x.length || (y.length === x.length && j < i)),
          ),
      )
      .map(x => {
        const later = all.filter(y => y.hand === x.hand && y.pitch === x.pitch && y.start > x.start).map(y => y.start);
        return { ...x, length: Math.min(x.start + x.length, ...later) - x.start };
      });
    // Hand and pitch first: a reader can put two onsets a tick apart at the same moment.
    const order = (p: { start: number; pitch: number; hand: Hand; length: number }, q: typeof p) =>
      p.hand.localeCompare(q.hand) || p.pitch - q.pitch || p.start - q.start || p.length - q.length;
    const a = settled.sort(order);
    const b = notes(again.moments, again.timing).sort(order);
    expect(b).toHaveLength(a.length);
    a.forEach((x, i) => {
      expect(b[i]!.pitch).toBe(x.pitch);
      expect(b[i]!.hand).toBe(x.hand);
      expect(Math.abs(b[i]!.start - x.start)).toBeLessThanOrEqual(1);
      expect(Math.abs(b[i]!.length - x.length)).toBeLessThanOrEqual(1);
    });
  });
});
