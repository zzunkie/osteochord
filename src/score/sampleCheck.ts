/**
 * Compares a MusicXML sample with the reference MIDI rendering of the same
 * LilyPond source.
 *
 * Both sides reduce to the set of (onset in quarter notes, MIDI pitch) for the
 * notes in the first N measures. A tied continuation is not a new onset, so the
 * XML side skips it; MIDI renders a tie as one note.
 *
 * Two things LilyPond's MIDI does not write exactly as the notation says:
 * - Tuplets. MIDI ticks are whole numbers, so a note of a 7-in-the-time-of-2
 *   group starts up to one tick away from k/7 of a beat. Onsets therefore
 *   match within ONSET_TOLERANCE_QUARTERS (about one tick at 384 per quarter).
 * - Grace notes. They take no time in MusicXML, but the MIDI plays them just
 *   before the note they decorate, taking the time from the note before
 *   (Raindrop bar 4: the D-flat on beat 3 is shortened and the grace E-flat
 *   sounds at beat 3.885). Each grace note in the XML must match a MIDI note
 *   of the same pitch that starts in the beat before its main note, in the
 *   written order. Matched grace notes are taken out of the MIDI before the
 *   other notes are compared.
 *
 * Test-only: this module reads no files. Callers pass the XML string and the
 * MIDI bytes.
 */

import { DOMParser, type Element } from '@xmldom/xmldom';
import { Midi } from '@tonejs/midi';

export interface SampleComparison {
  /** True when there are no structural problems and no note differences. */
  ok: boolean;
  /** Grace notes in the XML that the MIDI plays before their main note, in order. */
  graceNoteCount: number;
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

/** A grace note: it takes no time, and is played just before the note at `before`. */
export interface GraceNote {
  /** Onset in quarter notes of the note the grace note leads to. */
  before: number;
  midi: number;
  /** Staff of the grace note (1 when the note names none). */
  staff: number;
}

/** Onsets closer than this (in quarter notes) are the same onset. One tick at 384 ticks per quarter is 0.0026. */
export const ONSET_TOLERANCE_QUARTERS = 0.003;
/** A grace note in the MIDI starts at most this many quarter notes before its main note. */
const GRACE_WINDOW_QUARTERS = 1;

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
): {
  notes: SoundingNote[];
  graceNotes: GraceNote[];
  endQuarters: number;
  problems: string[];
  staves: number;
  measureCount: number;
} {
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
  const graceNotes: GraceNote[] = [];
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
        if (childNamed(el, 'grace')) {
          // Takes no time: it leads to the note that starts where the cursor is.
          const gracePitch = childNamed(el, 'pitch');
          if (gracePitch && collect && childNamed(el, 'chord') === undefined) {
            graceNotes.push({
              before: roundQuarters(measureStart + cursor / divisions),
              midi: midiNumber(gracePitch),
              staff: Number(childText(el, 'staff') ?? '1'),
            });
          }
          continue;
        }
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
  return { notes, graceNotes, endQuarters, problems, staves, measureCount };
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

/** Result of matching XML notes against reference MIDI notes. */
export type NoteMatch = {
  /** Distinct (onset, pitch) XML notes with no MIDI note of the same pitch at the same onset. */
  xmlOnly: SoundingNote[];
  /** Distinct (onset, pitch) MIDI notes, grace notes excluded, with no XML note to match. */
  referenceOnly: SoundingNote[];
  /** XML grace notes with no MIDI note of their pitch in the beat before their main note. */
  graceMissing: GraceNote[];
  xmlCount: number;
  referenceCount: number;
  graceMatched: number;
};

function distinct(notes: SoundingNote[]): SoundingNote[] {
  const seen = new Map<string, SoundingNote>();
  for (const n of notes) seen.set(`${n.onset.toFixed(ROUND_DIGITS)}|${n.midi}`, n);
  return Array.from(seen.values()).sort((a, b) => a.onset - b.onset || a.midi - b.midi);
}

/**
 * Matches XML notes and grace notes against MIDI notes.
 *
 * The reference MIDI writes one note when the same pitch already sounds on the
 * same track, so two voices doubling a pitch (Brahms, bar 1: F#4 in the upper
 * voice and in the second voice) appear once in the MIDI. Counting duplicates
 * would fail on that doubling even when the XML is right, so duplicates are
 * collapsed on both sides.
 */
export function matchNotes(xmlNotes: SoundingNote[], graceNotes: GraceNote[], midiNotes: SoundingNote[]): NoteMatch {
  const reference = distinct(midiNotes);
  const used = new Set<SoundingNote>();

  // Grace notes first, group by group in written order, so a grace note never
  // takes the MIDI note of the main note it leads to.
  const graceMissing: GraceNote[] = [];
  let graceMatched = 0;
  let previous = -Infinity;
  let previousBefore = NaN;
  for (const g of graceNotes) {
    if (g.before !== previousBefore) previous = -Infinity;
    previousBefore = g.before;
    const found = reference.find(
      r =>
        !used.has(r) &&
        r.midi === g.midi &&
        r.onset > previous &&
        r.onset < g.before - ONSET_TOLERANCE_QUARTERS &&
        r.onset >= g.before - GRACE_WINDOW_QUARTERS,
    );
    if (found) {
      used.add(found);
      previous = found.onset;
      graceMatched += 1;
    } else {
      graceMissing.push(g);
    }
  }

  const xml = distinct(xmlNotes);
  const xmlOnly: SoundingNote[] = [];
  for (const n of xml) {
    const found = reference.find(
      r => !used.has(r) && r.midi === n.midi && Math.abs(r.onset - n.onset) <= ONSET_TOLERANCE_QUARTERS,
    );
    if (found) used.add(found);
    else xmlOnly.push(n);
  }
  const referenceOnly = reference.filter(r => !used.has(r));
  return {
    xmlOnly,
    referenceOnly,
    graceMissing,
    xmlCount: xml.length,
    referenceCount: reference.length - graceMatched,
    graceMatched,
  };
}

/**
 * Compares the notes of the first `lastMeasure` measures of a MusicXML sample
 * with the reference MIDI. See `matchNotes` for how notes are paired.
 */
export function compareSampleToMidi(
  xml: string,
  midi: Uint8Array,
  lastMeasure: number,
  maxDifferences = 10,
): SampleComparison {
  const read = readMusicXml(xml, lastMeasure);
  const reference = readMidi(midi, read.endQuarters);
  const match = matchNotes(read.notes, read.graceNotes, reference);

  const mismatched = [
    ...match.xmlOnly.map(n => ({ n, side: 'XML only' })),
    ...match.referenceOnly.map(n => ({ n, side: 'reference only' })),
    ...match.graceMissing.map(g => ({ n: { onset: g.before, midi: g.midi }, side: 'grace note not played before this onset in the reference' })),
  ].sort((a, b) => a.n.onset - b.n.onset || a.n.midi - b.n.midi);

  const differences = mismatched
    .slice(0, maxDifferences)
    .map(({ n, side }) => `onset ${n.onset} q, MIDI ${n.midi}: ${side}`);
  if (mismatched.length > maxDifferences) {
    differences.push(`... and ${mismatched.length - maxDifferences} more mismatched notes`);
  }

  return {
    ok: read.problems.length === 0 && mismatched.length === 0,
    graceNoteCount: match.graceMatched,
    problems: read.problems,
    differences,
    xmlNoteCount: match.xmlCount,
    midiNoteCount: match.referenceCount,
    staves: read.staves,
    measureCount: read.measureCount,
  };
}
