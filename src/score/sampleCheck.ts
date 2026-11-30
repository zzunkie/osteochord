/**
 * Compares a MusicXML sample with the reference MIDI rendering of the same
 * LilyPond source.
 *
 * Both sides reduce to the set of (onset in quarter notes, MIDI pitch) for the
 * notes in the first N measures. A tied continuation is not a new onset, so the
 * XML side skips it; MIDI renders a tie as one note.
 *
 * Test-only: this module reads no files. Callers pass the XML string and the
 * MIDI bytes.
 */

import { DOMParser, type Element } from '@xmldom/xmldom';
import { Midi } from '@tonejs/midi';

export interface SampleComparison {
  /** True when there are no structural problems and no note differences. */
  ok: boolean;
  /** Structural problems in the XML: negative time, voices that do not fill a measure, bad lengths. */
  problems: string[];
  /** Mismatched (onset, pitch) notes in onset order, at most `maxDifferences` plus a summary line. */
  differences: string[];
  /** Distinct (onset, pitch) notes in the compared XML measures. */
  xmlNoteCount: number;
  /** Distinct (onset, pitch) notes in the reference MIDI before the end of the compared measures. */
  midiNoteCount: number;
  /** Staves declared in the XML `<attributes>`. */
  staves: number;
  /** Number of `<measure>` elements in the XML, including any pickup. */
  measureCount: number;
}

export interface SoundingNote {
  /** Onset in quarter notes from the start of the score. */
  onset: number;
  /** MIDI note number, middle C = 60. */
  midi: number;
}

const STEP_SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ROUND_DIGITS = 6;

function childElements(parent: Element): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i += 1) {
    const node = parent.childNodes[i];
    if (node.nodeType === 1) out.push(node as Element);
  }
  return out;
}

function childNamed(parent: Element, name: string): Element | undefined {
  return childElements(parent).find((c) => c.tagName === name);
}

function childText(parent: Element, name: string): string | undefined {
  return childNamed(parent, name)?.textContent?.trim();
}

function isTieContinuation(note: Element): boolean {
  return childElements(note).some((c) => c.tagName === 'tie' && c.getAttribute('type') === 'stop');
}

function midiNumber(pitch: Element): number {
  const step = childText(pitch, 'step') ?? '';
  const octave = Number(childText(pitch, 'octave'));
  const alter = Number(childText(pitch, 'alter') ?? '0');
  if (!(step in STEP_SEMITONES) || !Number.isInteger(octave)) {
    throw new Error(`invalid pitch: step=${step} octave=${octave}`);
  }
  return (octave + 1) * 12 + STEP_SEMITONES[step] + alter;
}

function roundQuarters(q: number): number {
  const scale = 10 ** ROUND_DIGITS;
  return Math.round(q * scale) / scale;
}

/**
 * Reads the sounding notes of a single-part MusicXML score.
 *
 * Each measure is walked with a cursor in divisions that `<backup>` and
 * `<forward>` move. Measures numbered at or below `lastMeasure` are collected.
 * Structural checks run on every measure: no negative time, every voice ends
 * where the others end, and a non-implicit measure matches its time signature.
 */
export function readMusicXml(
  xml: string,
  lastMeasure: number,
): { notes: SoundingNote[]; endQuarters: number; problems: string[]; staves: number; measureCount: number } {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const root = doc.documentElement;
  if (!root || root.tagName !== 'score-partwise') {
    throw new Error('not a MusicXML score-partwise document');
  }
  const partList = root.getElementsByTagName('part');
  if (partList.length !== 1) throw new Error(`expected one part, found ${partList.length}`);
  const part = partList[0];

  const problems: string[] = [];
  const notes: SoundingNote[] = [];
  let divisions = 1;
  let beats = 4;
  let beatType = 4;
  let staves = 1;
  let measureStart = 0; // quarter notes
  let endQuarters = 0;
  let measureCount = 0;

  for (const measure of childElements(part).filter((c) => c.tagName === 'measure')) {
    measureCount += 1;
    const number = Number(measure.getAttribute('number'));
    const implicit = measure.getAttribute('implicit') === 'yes';
    const collect = number <= lastMeasure;

    let cursor = 0; // divisions from the measure start
    let noteStart = 0; // divisions where the last non-chord note began
    const voiceEnd = new Map<string, number>();
    const advance = (voice: string, to: number) => {
      voiceEnd.set(voice, Math.max(voiceEnd.get(voice) ?? 0, to));
    };

    for (const el of childElements(measure)) {
      if (el.tagName === 'attributes') {
        divisions = Number(childText(el, 'divisions') ?? divisions);
        staves = Number(childText(el, 'staves') ?? staves);
        const time = childNamed(el, 'time');
        if (time) {
          beats = Number(childText(time, 'beats') ?? beats);
          beatType = Number(childText(time, 'beat-type') ?? beatType);
        }
      } else if (el.tagName === 'note') {
        if (childNamed(el, 'grace')) continue; // grace notes take no time
        const duration = Number(childText(el, 'duration') ?? 0);
        const voice = childText(el, 'voice') ?? '1';
        const isChord = childNamed(el, 'chord') !== undefined;
        const pitch = childNamed(el, 'pitch');
        if (!isChord) noteStart = cursor;
        if (pitch && collect && !isTieContinuation(el)) {
          notes.push({ onset: roundQuarters(measureStart + noteStart / divisions), midi: midiNumber(pitch) });
        }
        if (!isChord) cursor += duration;
        advance(voice, cursor);
      } else if (el.tagName === 'backup') {
        cursor -= Number(childText(el, 'duration') ?? 0);
        if (cursor < 0) problems.push(`measure ${number}: backup before the measure start (negative time)`);
      } else if (el.tagName === 'forward') {
        cursor += Number(childText(el, 'duration') ?? 0);
        advance(childText(el, 'voice') ?? '1', cursor);
      }
    }

    const ends = Array.from(voiceEnd.values());
    const lengthDivs = ends.length ? Math.max(...ends) : 0;
    const lengthQuarters = lengthDivs / divisions;
    for (const [voice, end] of voiceEnd) {
      if (end !== lengthDivs) {
        problems.push(`measure ${number}: voice ${voice} ends at ${end / divisions} quarters, others at ${lengthQuarters}`);
      }
    }
    const expectedQuarters = (beats * 4) / beatType;
    if (!implicit && lengthQuarters !== expectedQuarters) {
      problems.push(`measure ${number}: length ${lengthQuarters} quarters, time signature says ${expectedQuarters}`);
    }
    measureStart += lengthQuarters;
    if (collect) endQuarters = measureStart;
  }

  if (measureCount === 0) problems.push('no measures');
  return { notes, endQuarters, problems, staves, measureCount };
}

/** Reads every note of a MIDI file that starts before `endQuarters`. */
export function readMidi(data: Uint8Array, endQuarters: number): SoundingNote[] {
  const midi = new Midi(data);
  const ppq = midi.header.ppq;
  const notes: SoundingNote[] = [];
  for (const track of midi.tracks) {
    for (const note of track.notes) {
      const onset = roundQuarters(note.ticks / ppq);
      if (onset < endQuarters) notes.push({ onset, midi: note.midi });
    }
  }
  return notes;
}

/**
 * Compares the notes of the first `lastMeasure` measures of a MusicXML sample
 * with the reference MIDI.
 *
 * The comparison is over sets of (onset, MIDI pitch). The reference MIDI writes
 * one note when the same pitch already sounds on the same track, so two voices
 * doubling a pitch (Brahms, bar 1: F#4 in the upper voice and in the second
 * voice) appear once in the MIDI. Counting duplicates would fail on that
 * doubling even when the XML is right, so duplicates are collapsed on both sides.
 */
export function compareSampleToMidi(
  xml: string,
  midi: Uint8Array,
  lastMeasure: number,
  maxDifferences = 10,
): SampleComparison {
  const read = readMusicXml(xml, lastMeasure);
  const reference = readMidi(midi, read.endQuarters);

  const key = (n: SoundingNote) => `${n.onset.toFixed(ROUND_DIGITS)}|${n.midi}`;
  const xmlKeys = new Map(read.notes.map((n) => [key(n), n]));
  const refKeys = new Map(reference.map((n) => [key(n), n]));

  const only = (a: Map<string, SoundingNote>, b: Map<string, SoundingNote>, side: string) =>
    Array.from(a.entries())
      .filter(([k]) => !b.has(k))
      .map(([, n]) => ({ n, side }));
  const mismatched = [...only(xmlKeys, refKeys, 'XML only'), ...only(refKeys, xmlKeys, 'reference only')]
    .sort((a, b) => a.n.onset - b.n.onset || a.n.midi - b.n.midi);

  const differences = mismatched
    .slice(0, maxDifferences)
    .map(({ n, side }) => `onset ${n.onset} q, MIDI ${n.midi}: ${side}`);
  if (mismatched.length > maxDifferences) {
    differences.push(`... and ${mismatched.length - maxDifferences} more mismatched notes`);
  }

  return {
    ok: read.problems.length === 0 && mismatched.length === 0,
    problems: read.problems,
    differences,
    xmlNoteCount: xmlKeys.size,
    midiNoteCount: refKeys.size,
    staves: read.staves,
    measureCount: read.measureCount,
  };
}
