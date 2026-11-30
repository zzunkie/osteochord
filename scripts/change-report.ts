/**
 * Change report: every chord the rewrite engine changes in the built-in
 * samples, for four hand spans on the conventional keyboard.
 *
 * Run with `npm run report` (vite-node, so the score modules and their
 * CommonJS dependencies load the way they do in the tests). Writes docs/review/change-report.md, which the
 * voicing-reviewer agent (.kiro/agents/voicing-reviewer.json) checks against
 * the LilyPond sources in docs/sources/.
 *
 * Node has no DOMParser, so the script gives the MusicXML reader the one from
 * @xmldom/xmldom.
 */

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMParser } from '@xmldom/xmldom';
import { moveLabel, moveReason, noteName, type Spelling } from '../src/engine/describe.ts';
import { resolveMoments } from '../src/engine/resolve.ts';
import { rewriteScore } from '../src/engine/rewriter.ts';
import { absoluteBeats } from '../src/engine/timing.ts';
import type { Chord, Hand, Moment, Note, RewriteMove } from '../src/engine/types.ts';
import { computeHandReach } from '../src/reach/reachModel.ts';
import { loadMusicXml } from '../src/score/loadScore.ts';

(globalThis as { DOMParser?: unknown }).DOMParser = DOMParser;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLES_DIR = join(ROOT, 'public', 'samples');
const OUT_FILE = join(ROOT, 'docs', 'review', 'change-report.md');

/** Spans in cm (1-5, thumb to little finger), conventional keyboard. */
const SPANS_CM = [15.0, 18.0, 20.1, 22.6] as const;
const KEYBOARD = 'conventional' as const;

const MOVE_NAMES: Record<RewriteMove['kind'], string> = {
  'hand-off': 'hand off',
  'drop-double': 'drop doubled octave',
  roll: 'roll',
  'octave-shift': 'octave shift',
  omit: 'omit',
};

const other = (hand: Hand): Hand => (hand === 'right' ? 'left' : 'right');

function names(notes: readonly Note[] | undefined, spelling: Spelling): string {
  if (!notes || notes.length === 0) return '—';
  return [...notes]
    .sort((a, b) => a.pitch - b.pitch)
    .map(n => noteName(n.pitch, spelling))
    .join(' ');
}

/** Quarter-note beat counted from 1, up to three decimals. */
function beatLabel(beatOffset: number): string {
  return String(Math.round((beatOffset + 1) * 1000) / 1000);
}

/**
 * Notes of `hand` that started before this moment and are still sounding at
 * it, in the original score.
 */
function heldNotes(moments: Moment[], beats: number[], index: number, hand: Hand): Note[] {
  const now = beats[index]!;
  const held: Note[] = [];
  for (let i = 0; i < index; i++) {
    const chord = moments[i]![hand];
    if (!chord) continue;
    for (const n of chord.notes) {
      if (beats[i]! + n.durationBeats > now + 1e-6) held.push(n);
    }
  }
  return held;
}

const cell = (s: string) => s.replace(/\|/g, '\\|');

function reportSample(file: string): string {
  const xml = readFileSync(join(SAMPLES_DIR, file), 'utf8');
  const score = loadMusicXml(file, xml, 'builtin');
  const { moments, timing } = score.parsed;
  const spelling = score.spelling;
  const beats = absoluteBeats(moments, timing);

  const out: string[] = [];
  out.push(`## ${score.title}${score.composer ? `: ${score.composer}` : ''}`);
  out.push('');
  out.push(`File: \`public/samples/${file}\`. Bars ${moments[0]?.bar}–${moments[moments.length - 1]?.bar}. Note names use ${spelling}.`);
  out.push('');

  for (const span of SPANS_CM) {
    const reach = computeHandReach(span, KEYBOARD);
    const result = rewriteScore(moments, reach, reach, KEYBOARD, timing);
    const played = resolveMoments(result);

    const rows: string[] = [];
    result.moments.forEach((m, i) => {
      for (const hand of ['right', 'left'] as const) {
        const chord = m[hand];
        if (!chord || chord.moves.length === 0) continue;
        const otherHand = other(hand);
        const otherOriginal: Chord | null = moments[i]![otherHand];
        const otherPlayed: Chord | null = played[i]![otherHand];
        const held = heldNotes(moments, beats, i, otherHand);
        const moves = chord.moves.map(mv => (mv.kind === 'roll' && mv.bassFirst !== undefined ? 'lowest note early' : MOVE_NAMES[mv.kind])).join(', ');
        const reasons = chord.moves.map(mv => `${moveLabel(mv, spelling)}: ${moveReason(mv, spelling)}`).join(' ');
        rows.push(
          `| ${m.bar} | ${beatLabel(m.beatOffset)} | ${hand} | ${names(chord.original.notes, spelling)} | ${names(played[i]![hand]?.notes, spelling)} | ${names(otherOriginal?.notes, spelling)} | ${names(held, spelling)} | ${names(otherPlayed?.notes, spelling)} | ${moves} | ${cell(reasons)} |`,
        );
      }
    });

    out.push(`### ${span.toFixed(1)} cm span`);
    out.push('');
    if (rows.length === 0) {
      out.push('No changes: every chord fits.');
    } else {
      out.push(`${rows.length} chord${rows.length === 1 ? '' : 's'} changed.`);
      out.push('');
      out.push('| Bar | Beat | Hand | Original notes | Rewritten notes (this hand, as played) | Other hand, starts here (original) | Other hand, still held from earlier | Other hand, as played | Moves | Reason |');
      out.push('|---|---|---|---|---|---|---|---|---|---|');
      out.push(...rows);
    }
    out.push('');
  }
  return out.join('\n');
}

const files = readdirSync(SAMPLES_DIR).filter(f => f.endsWith('.xml')).sort();

const report = [
  '# Rewrite engine change report',
  '',
  'Generated by `npm run report` (scripts/change-report.ts). Do not edit by hand.',
  '',
  `Every chord the rewrite engine changes in the built-in samples (public/samples/), for 1-5 spans of ${SPANS_CM.map(s => `${s.toFixed(1)} cm`).join(', ')} on the conventional keyboard. Both hands use the same span.`,
  '',
  'How to read the tables:',
  '',
  '- **Bar** is the bar number printed in the score (a pickup bar keeps its own number: 0 in Brahms, 1 in Rachmaninoff).',
  '- **Beat** counts quarter notes from 1 at the start of the bar (3.5 is the eighth after beat 3).',
  '- Notes use scientific pitch names, middle C = C4, lowest first.',
  '- **Rewritten notes** are what this hand plays at that moment after the rewrite, including any notes the other hand handed to it.',
  '- **Other hand** columns show the other hand at the same moment: the notes it starts in the original, the notes it is still holding from an earlier beat, and what it plays after the rewrite (handed-off notes included).',
  '- A rolled chord keeps all its notes; the roll is listed under Moves.',
  '- **lowest note early** is the last resort for a short chord nothing else fits: the lowest note is taken just before the beat and held with the pedal, and the rest of the chord sounds together on the beat. It keeps every note and prints no arpeggio sign.',
  '',
  ...files.map(reportSample),
].join('\n');

mkdirSync(dirname(OUT_FILE), { recursive: true });
writeFileSync(OUT_FILE, `${report.trimEnd()}\n`);
process.stdout.write(report);
process.stdout.write(`\n\nWrote ${OUT_FILE}\n`);
