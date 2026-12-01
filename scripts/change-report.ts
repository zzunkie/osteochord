/**
 * Change report: every chord the rewrite engine changes in the built-in
 * samples, for four hand spans on the conventional keyboard.
 *
 * Run with `npm run report` (vite-node, so the score modules and their
 * CommonJS dependencies load the way they do in the tests). Writes docs/review/change-report.md, which the
 * voicing-reviewer agent (.kiro/agents/voicing-reviewer.json) checks against
 * the LilyPond sources in docs/sources/.
 *
 * Holdout mode checks MIDI files the engine was not built around:
 *
 *   npm run report -- --midi docs/sources/holdout --out docs/review/holdout-report.md --spans 18.0,20.1
 *
 * It reads every .mid file listed in the folder's README.md (Mutopia ID,
 * composer, title, licence, URL, file names and pickup), runs the engine at
 * each span and writes the same tables to the file after --out. Without
 * options the script writes the built-in samples report, as before. The
 * "Result" block between the result markers is kept when the file is
 * written again; it is added by hand after the voicing-reviewer has judged
 * the changes.
 *
 * Node has no DOMParser, so the script gives the MusicXML reader the one from
 * @xmldom/xmldom.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMParser } from '@xmldom/xmldom';
import { asciiAccidentals, beatNumber, moveLabel, moveReason, noteName, type Spelling } from '../src/engine/describe.ts';
import { resolveMoments, writtenMoments } from '../src/engine/resolve.ts';
import { rewriteScore } from '../src/engine/rewriter.ts';
import { absoluteBeats, fingerBeats } from '../src/engine/timing.ts';
import type { Chord, Hand, Moment, Note, RewriteMove, ScoreTiming } from '../src/engine/types.ts';
import { assessRewrite, assessScore, changedChords } from '../src/engine/xray.ts';
import { computeHandReach, formatCm } from '../src/reach/reachModel.ts';
import { loadMusicXml, loadScoreBytes } from '../src/score/loadScore.ts';

(globalThis as { DOMParser?: unknown }).DOMParser = DOMParser;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLES_DIR = join(ROOT, 'public', 'samples');
const OUT_FILE = join(ROOT, 'docs', 'review', 'change-report.md');

/** Spans in cm (1-5, thumb to little finger), conventional keyboard. */
const SAMPLE_SPANS_CM = [15.0, 18.0, 20.1, 22.6] as const;
const KEYBOARD = 'conventional' as const;

const RESULT_START = '<!-- result:start -->';
const RESULT_END = '<!-- result:end -->';

type Options = { midiDir: string | null; outFile: string; spans: readonly number[] };

function parseOptions(argv: readonly string[]): Options {
  const options: Options = { midiDir: null, outFile: OUT_FILE, spans: SAMPLE_SPANS_CM };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (flag === '--midi' || flag === '--out' || flag === '--spans') {
      if (value === undefined) throw new Error(`${flag} needs a value`);
      i += 1;
      if (flag === '--midi') options.midiDir = resolve(ROOT, value);
      else if (flag === '--out') options.outFile = resolve(ROOT, value);
      else {
        const spans = value.split(',').map(Number);
        if (spans.length === 0 || spans.some(n => !Number.isFinite(n) || n <= 0)) throw new Error(`--spans needs centimetres like 18.0,20.1, not "${value}"`);
        options.spans = spans;
      }
    } else {
      throw new Error(`Unknown option ${flag}. Use --midi <folder>, --out <file>, --spans <cm,cm>.`);
    }
  }
  return options;
}

const options = parseOptions(process.argv.slice(2));
const SPANS_CM = options.spans;

const MOVE_NAMES: Record<RewriteMove['kind'], string> = {
  'hand-off': 'hand off',
  'drop-double': 'drop doubled octave',
  roll: 'roll',
  'octave-shift': 'octave shift',
  omit: 'omit',
  'release-held': 'release held note to pedal',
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
      if (beats[i]! + fingerBeats(n) > now + 1e-6) held.push(n);
    }
  }
  return held;
}

const cell = (s: string) => s.replace(/\|/g, '\\|');

/** Counts for one score at one span, for the summary tables. */
type Counts = { tooWide: number; stretch: number; rewritten: number; stillTooWide: number; heldCaused: number; moves: Map<string, number> };

/** One score the report covers: a built-in sample or a MIDI file. */
type Source = {
  /** Name used in the summary table. */
  key: string;
  heading: string;
  details: string;
  moments: Moment[];
  timing: ScoreTiming;
  spelling: Spelling;
  /** Length of the pickup bar in quarter notes; the printed bars then start after it and the pickup is bar 0. */
  pickupBeats: number;
};

const summary = new Map<string, Map<number, Counts>>();

/**
 * Bar and beat as printed. A MIDI file counts bars from its first note, so a
 * piece with a pickup is shifted: the pickup is bar 0 and bar 1 starts after it.
 */
function printedPosition(source: Source, m: Moment, absoluteBeat: number): { bar: number; beat: string } {
  if (source.pickupBeats === 0) return { bar: m.bar, beat: beatLabel(m.beatOffset) };
  const barBeats = source.timing.bars[0]!.beats;
  const t = absoluteBeat - source.pickupBeats;
  if (t < -1e-6) return { bar: 0, beat: beatLabel(barBeats - source.pickupBeats + absoluteBeat) };
  const bar = Math.floor((t + 1e-6) / barBeats) + 1;
  return { bar, beat: beatLabel(t - (bar - 1) * barBeats) };
}

function reportSource(source: Source): string {
  const { moments, timing, spelling } = source;
  const beats = absoluteBeats(moments, timing);

  const out: string[] = [];
  out.push(source.heading);
  out.push('');
  out.push(source.details);
  out.push('');

  for (const span of SPANS_CM) {
    const reach = computeHandReach(span, KEYBOARD);
    const result = rewriteScore(moments, reach, reach, KEYBOARD, timing);
    const played = resolveMoments(result);

    const both = { right: reach, left: reach };
    const before = assessScore(moments, both, KEYBOARD, timing);
    const after = assessRewrite(result, both, KEYBOARD, timing);
    const counts: Counts = {
      tooWide: before.filter(c => c.status === 'unreachable').length,
      stretch: before.filter(c => c.status === 'strain').length,
      rewritten: changedChords(result).length,
      stillTooWide: after.filter(c => c.status === 'unreachable' && !c.rolled).length,
      heldCaused: before.filter(c => c.status !== 'comfortable' && (c.held?.length ?? 0) > 0).length,
      moves: new Map(),
    };
    for (const c of changedChords(result)) {
      for (const mv of c.chord.moves) {
        const name = mv.kind === 'roll' && mv.bassFirst !== undefined ? 'lowest note early' : MOVE_NAMES[mv.kind];
        counts.moves.set(name, (counts.moves.get(name) ?? 0) + 1);
      }
    }
    summary.set(source.key, (summary.get(source.key) ?? new Map()).set(span, counts));

    const rows: string[] = [];
    result.moments.forEach((m, i) => {
      for (const hand of ['right', 'left'] as const) {
        const chord = m[hand];
        if (!chord || chord.moves.length === 0) continue;
        const otherHand = other(hand);
        const otherOriginal: Chord | null = moments[i]![otherHand];
        const otherPlayed: Chord | null = played[i]![otherHand];
        const held = heldNotes(moments, beats, i, otherHand);
        const ownHeld = heldNotes(moments, beats, i, hand);
        const moves = chord.moves.map(mv => (mv.kind === 'roll' && mv.bassFirst !== undefined ? 'lowest note early' : MOVE_NAMES[mv.kind])).join(', ');
        const at = printedPosition(source, m, beats[i]!);
        // A release names the beat of this chord; with a pickup that beat is shifted to the printed one.
        const reasonOf = (mv: RewriteMove) => {
          const text = moveReason(mv, spelling);
          return mv.kind === 'release-held' && source.pickupBeats > 0 ? text.replace(`on beat ${beatNumber(mv.atBeatOffset)} `, `on beat ${at.beat} `) : text;
        };
        const reasons = chord.moves.map(mv => `${moveLabel(mv, spelling)}: ${reasonOf(mv)}`).join(' ');
        rows.push(
          `| ${at.bar} | ${at.beat} | ${hand} | ${names(chord.original.notes, spelling)} | ${names(ownHeld, spelling)} | ${names(played[i]![hand]?.notes, spelling)} | ${names(otherOriginal?.notes, spelling)} | ${names(held, spelling)} | ${names(otherPlayed?.notes, spelling)} | ${moves} | ${cell(reasons)} |`,
        );
      }
    });

    out.push(`### ${formatCm(span)} cm span`);
    out.push('');
    if (rows.length === 0) {
      out.push('No changes: every chord fits.');
    } else {
      out.push(`${rows.length} chord${rows.length === 1 ? '' : 's'} changed.`);
      out.push('');
      out.push('| Bar | Beat | Hand | Original notes | This hand, still held from earlier (original) | Rewritten notes (this hand, as played) | Other hand, starts here (original) | Other hand, still held from earlier | Other hand, as played | Moves | Reason |');
      out.push('|---|---|---|---|---|---|---|---|---|---|---|');
      out.push(...rows);
    }
    // Chords the rewrite leaves too wide (not rolled): no move may cure them, for example the notes under a
    // held right-hand melody when the left hand is busy.
    const left = after.filter(c => c.status === 'unreachable' && !c.rolled);
    if (left.length > 0) {
      const writtenNow = writtenMoments(result);
      const writtenBeats = absoluteBeats(writtenNow, timing);
      const items = left.map(c => {
        const i = writtenNow.findIndex(m => m.bar === c.bar && m.beatOffset === c.beatOffset);
        const at = printedPosition(source, writtenNow[i]!, writtenBeats[i]!);
        const struck = names(writtenNow[i]![c.hand]?.notes, spelling);
        const heldText = c.held && c.held.length > 0 ? `, while ${names(c.held.map(pitch => ({ pitch, durationBeats: 0 })), spelling)} held` : '';
        return `bar ${at.bar} beat ${at.beat} ${c.hand} (${struck}${heldText})`;
      });
      out.push('');
      out.push(`Still too wide after the rewrite, left as written: ${items.join('; ')}.`);
    }
    out.push('');
  }
  return out.join('\n');
}

function sampleSource(file: string): Source {
  const xml = readFileSync(join(SAMPLES_DIR, file), 'utf8');
  const score = loadMusicXml(file, xml, 'builtin');
  const { moments, timing } = score.parsed;
  return {
    key: file,
    heading: `## ${score.title}${score.composer ? `: ${score.composer}` : ''}`,
    details: `File: \`public/samples/${file}\`. Bars ${moments[0]?.bar}–${moments[moments.length - 1]?.bar}. Note names use ${score.spelling}.`,
    moments,
    timing,
    spelling: score.spelling,
    pickupBeats: 0,
  };
}

/** One row of the holdout README table. */
type HoldoutPiece = { id: string; composer: string; title: string; licence: string; url: string; midiFile: string; lilyFile: string; pickupBeats: number; note: string };

/** Reads the table in `<dir>/README.md`: a row is `| ID | Composer | Title | Licence | URL | MIDI | LilyPond | Pickup | Note |`. */
function readHoldoutList(dir: string): HoldoutPiece[] {
  const readme = join(dir, 'README.md');
  if (!existsSync(readme)) throw new Error(`${readme} not found: the folder needs a README.md that lists the pieces`);
  const pieces: HoldoutPiece[] = [];
  for (const line of readFileSync(readme, 'utf8').split('\n')) {
    if (!/^\|\s*\d+\s*\|/.test(line)) continue;
    const c = line.split('|').slice(1, -1).map(x => x.trim().replace(/^`|`$/g, ''));
    if (c.length < 9) throw new Error(`README row has ${c.length} cells, expected 9: ${line}`);
    pieces.push({ id: c[0]!, composer: c[1]!, title: c[2]!, licence: c[3]!, url: c[4]!, midiFile: c[5]!, lilyFile: c[6]!, pickupBeats: Number(c[7]), note: c[8]! });
  }
  return pieces;
}

function holdoutSource(dir: string, piece: HoldoutPiece): Source {
  const bytes = new Uint8Array(readFileSync(join(dir, piece.midiFile)));
  const score = loadScoreBytes(piece.midiFile, bytes);
  const { moments, timing } = score.parsed;
  const hands = score.parsed.handsFrom === 'track'
    ? 'Hands: MIDI track 0 is the right hand and track 1 the left.'
    : 'Hands: the file does not have exactly two note tracks, so notes were split at middle C.';
  const last = moments[moments.length - 1]!;
  const barBeats = timing.bars[0]?.beats ?? 4;
  return {
    key: `${piece.id} ${piece.composer.split(' ').pop()}`,
    heading: `## ${piece.composer}, ${piece.title} (Mutopia ${piece.id})`,
    details: [
      `Files: \`${piece.midiFile}\`, \`${piece.lilyFile}\`. ${hands} ${barBeats} quarter notes per bar, ${moments.length} moments, last bar ${last.bar} in the MIDI file's own count.`,
      piece.pickupBeats > 0 ? `Pickup of ${piece.pickupBeats} quarter note${piece.pickupBeats === 1 ? '' : 's'}: bars and beats below are shifted to the printed numbering, the pickup is bar 0.` : '',
      piece.note ? `Repeats: ${piece.note}.` : '',
      `Note names use ${score.spelling}.`,
    ].filter(Boolean).join(' '),
    moments,
    timing,
    spelling: score.spelling,
    pickupBeats: piece.pickupBeats,
  };
}

const sources: Source[] = options.midiDir === null
  ? readdirSync(SAMPLES_DIR).filter(f => f.endsWith('.xml')).sort().map(sampleSource)
  : readHoldoutList(options.midiDir).map(piece => holdoutSource(options.midiDir!, piece));
const sections = sources.map(reportSource);

/** Counts per score and span, and the moves used, from what the scores above produced. */
function summaryTables(): string[] {
  const holdout = options.midiDir !== null;
  const noun = holdout ? 'piece' : 'sample';
  const out: string[] = ['## Summary', ''];
  out.push(`Per ${noun} and span: chords **too wide** and chords that are **a stretch** in the original (a chord counts together with the notes its hand still holds), chords the rewrite **rewrote**, and chords **still too wide** afterwards (not counting a chord the rewrite rolls). **Held** is how many of the problem chords are a problem because of a held note.`);
  out.push('');
  out.push(`| ${holdout ? 'Piece' : 'Sample'} | Span | Too wide | A stretch | Rewritten | Still too wide | Held |`);
  out.push('|---|---|---|---|---|---|---|');
  for (const source of sources) {
    for (const span of SPANS_CM) {
      const c = summary.get(source.key)!.get(span)!;
      out.push(`| ${source.key} | ${formatCm(span)} cm | ${c.tooWide} | ${c.stretch} | ${c.rewritten} | ${c.stillTooWide} | ${c.heldCaused} |`);
    }
  }
  out.push('');
  if (holdout) {
    out.push('Totals per span:');
    out.push('');
    out.push('| Span | Pieces | Pieces with a change | Too wide | A stretch | Rewritten | Still too wide | Held |');
    out.push('|---|---|---|---|---|---|---|---|');
    for (const span of SPANS_CM) {
      const all = sources.map(source => summary.get(source.key)!.get(span)!);
      const sum = (pick: (c: Counts) => number) => all.reduce((a, c) => a + pick(c), 0);
      out.push(`| ${formatCm(span)} cm | ${sources.length} | ${all.filter(c => c.rewritten > 0).length} | ${sum(c => c.tooWide)} | ${sum(c => c.stretch)} | ${sum(c => c.rewritten)} | ${sum(c => c.stillTooWide)} | ${sum(c => c.heldCaused)} |`);
    }
    out.push('');
  }
  out.push(`Moves used, counted over all ${noun}s:`);
  out.push('');
  const names = Object.values(MOVE_NAMES).concat('lowest note early');
  out.push(`| Span | ${names.join(' | ')} |`);
  out.push(`|---|${names.map(() => '---').join('|')}|`);
  for (const span of SPANS_CM) {
    const totals = new Map<string, number>();
    for (const source of sources) for (const [name, n] of summary.get(source.key)!.get(span)!.moves) totals.set(name, (totals.get(name) ?? 0) + n);
    out.push(`| ${formatCm(span)} cm | ${names.map(name => totals.get(name) ?? 0).join(' | ')} |`);
  }
  out.push('');
  return out;
}

const spanList = SPANS_CM.map(s => `${formatCm(s)} cm`).join(', ');
const readingGuide = [
  'How to read the tables:',
  '',
  '- **Bar** is the bar number printed in the score (a pickup bar keeps its own number: 0 in Brahms, 1 in Rachmaninoff).',
  '- **Beat** counts quarter notes from 1 at the start of the bar (3.5 is the eighth after beat 3).',
  '- Notes use scientific pitch names, middle C = C4, lowest first.',
  '- **Rewritten notes** are what this hand plays at that moment after the rewrite, including any notes the other hand handed to it.',
  '- **Other hand** columns show the other hand at the same moment: the notes it starts in the original, the notes it is still holding from an earlier beat, and what it plays after the rewrite (handed-off notes included).',
  '- A rolled chord keeps all its notes; the roll is listed under Moves.',
  '- **This hand, still held from earlier** lists the notes the same hand struck before and still holds with its fingers when this chord is struck. The chord is checked together with them. **release held note to pedal** lets go of one of them as this chord is struck and keeps it sounding with the pedal (the reason names the note and the beat). The right hand never lets go of its melody (its highest note there) this way.',
  '- **hand off** with the reason "so the right hand can keep holding" is for notes the right hand strikes under a melody note it still holds and cannot reach with it: the left hand plays them. When the left hand is still holding a note it struck, it lets go of it for the pedal as it takes them (**L.H. releases ... to pedal** in the reason). The right hand then strikes nothing there (Rewritten notes is —).',
  '- A chord at most 0.25 cm (0.1 inch, the precision of the study) beyond the span counts as a stretch, not too wide.',
  '- **lowest note early** is the last resort for a short chord nothing else fits: the lowest note is taken just before the beat and held with the pedal, and the rest of the chord sounds together on the beat. It keeps every note and prints no arpeggio sign. It is used only when nothing of that hand sounds in the sixteenth before the beat; otherwise the chord is rolled on the beat.',
];

/** The Result block of the file about to be overwritten, so a rerun keeps it. */
function keptResultBlock(file: string): string {
  if (!existsSync(file)) return '';
  const text = readFileSync(file, 'utf8');
  const start = text.indexOf(RESULT_START);
  const end = text.indexOf(RESULT_END);
  return start >= 0 && end > start ? text.slice(start, end + RESULT_END.length) : '';
}

const holdoutIntro = [
  '# Holdout report: the rewrite engine on pieces it was not built around',
  '',
  'Generated by `npm run report -- --midi docs/sources/holdout --out docs/review/holdout-report.md --spans 18.0,20.1` (scripts/change-report.ts). Do not edit by hand, apart from the Result block, which is added after the voicing-reviewer has judged the changes and is kept when the report is generated again.',
  '',
  ...[keptResultBlock(options.outFile)].filter(Boolean).flatMap(block => [block, '']),
  `Every chord the rewrite engine changes in ${sources.length} Mutopia piano pieces (docs/sources/holdout/, listed in its README.md), for 1-5 spans of ${spanList} on the conventional keyboard. Both hands use the same span. The pieces are read from their MIDI files: track 0 is the right hand and track 1 the left. This is a measurement; the engine was not changed for these pieces.`,
  '',
  ...readingGuide.flatMap(line => {
    if (line.startsWith('- **Beat**')) return [];
    if (line.startsWith('- **Bar**')) {
      return ['- **Bar** and **Beat** are the printed bar and the quarter note counted from 1 in the bar (3.5 is the eighth after beat 3). The MIDI file has no bar lines, so a piece with a pickup is shifted to the printed numbering (the pickup is bar 0). Where the LilyPond source has repeats, the MIDI file may play the music in another order: find the passage by its notes.'];
    }
    return [line];
  }),
];

const sampleIntro = [
  '# Rewrite engine change report',
  '',
  'Generated by `npm run report` (scripts/change-report.ts). Do not edit by hand.',
  '',
  `Every chord the rewrite engine changes in the built-in samples (public/samples/), for 1-5 spans of ${spanList} on the conventional keyboard. Both hands use the same span.`,
  '',
  ...readingGuide,
];

const report = [
  ...(options.midiDir === null ? sampleIntro : holdoutIntro),
  '',
  ...summaryTables(),
  ...sections,
].join('\n');

mkdirSync(dirname(options.outFile), { recursive: true });
// Note names are written with # and b in this file, so it reads the same in any editor.
writeFileSync(options.outFile, `${asciiAccidentals(report).trimEnd()}\n`);
process.stdout.write(asciiAccidentals(report));
process.stdout.write(`\n\nWrote ${options.outFile}\n`);
