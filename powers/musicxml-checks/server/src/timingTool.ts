/**
 * check_measure_timing: walks every measure of a MusicXML file with the same
 * cursor model as src/score/sampleCheck.ts (`<backup>` and `<forward>` move
 * it, `<chord/>` notes and grace notes do not) and reports where each voice
 * ends and where the cursor is after every backup and forward.
 *
 * Unlike sampleCheck it checks every part, lists the cursor positions, and
 * also flags a pickup bar that is not marked implicit, and unescaped `&`.
 */

import { DOMParser, type Element } from '@xmldom/xmldom';
import { readXmlFile } from './files.ts';

export type TimingInput = { xmlPath: string };

export type CursorMove = {
  kind: 'backup' | 'forward';
  /** Length of the move in quarter notes. */
  quarters: number;
  /** Cursor position from the start of the measure after the move, in quarter notes. */
  positionAfter: number;
};

export type MeasureTiming = {
  part: string;
  number: string;
  implicit: boolean;
  /** Quarter notes a full bar holds, from the time signature in force. */
  expectedQuarters: number;
  /** Where the longest voice ends, in quarter notes. */
  lengthQuarters: number;
  /** Where each voice ends, in quarter notes. */
  voices: Record<string, number>;
  moves: CursorMove[];
};

export type TimingResult = {
  ok: boolean;
  parts: number;
  measureCount: number;
  problems: string[];
  measures: MeasureTiming[];
};

const ROUND_DIGITS = 6;
const q = (n: number) => Math.round(n * 10 ** ROUND_DIGITS) / 10 ** ROUND_DIGITS;

function kids(parent: Element): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i += 1) {
    const node = parent.childNodes[i]!;
    if (node.nodeType === 1) out.push(node as Element);
  }
  return out;
}
const kid = (parent: Element, name: string) => kids(parent).find((c) => c.tagName === name);
const kidText = (parent: Element, name: string) => kid(parent, name)?.textContent?.trim();

/** Line numbers of `&` that does not start an entity, outside comments and CDATA. */
export function findUnescapedAmpersands(xml: string): number[] {
  const lines: number[] = [];
  const masked = xml.replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/g, (m) => m.replace(/[^\n]/g, ' '));
  const bad = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g;
  let m: RegExpExecArray | null;
  while ((m = bad.exec(masked)) !== null) {
    lines.push(masked.slice(0, m.index).split('\n').length);
  }
  return lines;
}

export function checkMeasureTimingXml(xml: string): TimingResult {
  const problems: string[] = [];
  const measures: MeasureTiming[] = [];

  for (const line of findUnescapedAmpersands(xml)) {
    problems.push(`line ${line}: unescaped "&"; write "&amp;" (a strict XML parser rejects the file)`);
  }

  const parseErrors: string[] = [];
  let root: Element | null = null;
  try {
    const doc = new DOMParser({ onError: (_level, msg) => parseErrors.push(String(msg)) }).parseFromString(xml, 'text/xml');
    root = doc.documentElement;
  } catch (e) {
    problems.push(`not well-formed XML: ${e instanceof Error ? e.message : String(e)}`);
  }
  for (const msg of parseErrors) problems.push(`XML parser: ${msg}`);
  if (!root) return { ok: false, parts: 0, measureCount: 0, problems, measures };
  if (root.tagName !== 'score-partwise') {
    problems.push(`root element is <${root.tagName}>; only score-partwise is supported`);
    return { ok: false, parts: 0, measureCount: 0, problems, measures };
  }

  const parts = kids(root).filter((c) => c.tagName === 'part');
  for (const part of parts) {
    const partId = part.getAttribute('id') || '?';
    let divisions = 0;
    let beats = 4;
    let beatType = 4;
    let pickupQuarters: number | undefined;
    const partMeasures = kids(part).filter((c) => c.tagName === 'measure');
    const bars: MeasureTiming[] = [];

    partMeasures.forEach((measure, index) => {
      const number = measure.getAttribute('number') ?? String(index + 1);
      const implicit = measure.getAttribute('implicit') === 'yes';
      const where = `part ${partId}, measure ${number}`;
      let cursor = 0;
      const voiceEnd = new Map<string, number>();
      const moves: CursorMove[] = [];
      const mark = (voice: string, to: number) => voiceEnd.set(voice, Math.max(voiceEnd.get(voice) ?? 0, to));
      const toQ = (divs: number) => (divisions > 0 ? divs / divisions : NaN);

      for (const el of kids(measure)) {
        if (el.tagName === 'attributes') {
          const d = kidText(el, 'divisions');
          if (d !== undefined) divisions = Number(d);
          const time = kid(el, 'time');
          if (time) {
            beats = Number(kidText(time, 'beats') ?? beats);
            beatType = Number(kidText(time, 'beat-type') ?? beatType);
          }
        } else if (el.tagName === 'note') {
          if (divisions <= 0) {
            problems.push(`${where}: a note comes before <divisions>`);
            divisions = 1;
          }
          if (kid(el, 'grace')) continue;
          const duration = Number(kidText(el, 'duration') ?? 0);
          if (!kid(el, 'chord')) cursor += duration;
          mark(kidText(el, 'voice') ?? '1', cursor);
        } else if (el.tagName === 'backup' || el.tagName === 'forward') {
          const kind = el.tagName;
          const duration = Number(kidText(el, 'duration') ?? 0);
          cursor += kind === 'backup' ? -duration : duration;
          moves.push({ kind, quarters: q(toQ(duration)), positionAfter: q(toQ(cursor)) });
          if (cursor < 0) {
            problems.push(`${where}: <${kind}> ${q(toQ(duration))} quarters leaves the cursor at ${q(toQ(cursor))}, before the measure start (negative time)`);
          }
          if (kind === 'forward') mark(kidText(el, 'voice') ?? '1', cursor);
        }
      }

      const ends = [...voiceEnd.values()];
      const length = ends.length ? Math.max(...ends) : 0;
      const voices: Record<string, number> = {};
      for (const [voice, end] of voiceEnd) voices[voice] = q(toQ(end));
      const lengthQuarters = q(toQ(length));
      const expectedQuarters = q((beats * 4) / beatType);

      for (const [voice, end] of voiceEnd) {
        if (end !== length) {
          problems.push(`${where}: voice ${voice} ends at ${q(toQ(end))} quarters but the longest voice ends at ${lengthQuarters}; it does not fill the bar (add a <forward> or rests)`);
        }
      }

      const first = index === 0;
      if (first && lengthQuarters > 0 && lengthQuarters < expectedQuarters) {
        pickupQuarters = lengthQuarters;
        if (!implicit) {
          problems.push(`${where}: first bar holds ${lengthQuarters} of ${expectedQuarters} quarters, so it is a pickup, but it is not marked implicit="yes"`);
        }
      } else if (!implicit && lengthQuarters !== expectedQuarters) {
        const last = index === partMeasures.length - 1;
        const completesPickup = last && pickupQuarters !== undefined && q(pickupQuarters + lengthQuarters) === expectedQuarters;
        if (!completesPickup) {
          problems.push(`${where}: holds ${lengthQuarters} quarters but the time signature (${beats}/${beatType}) says ${expectedQuarters}`);
        }
      }

      bars.push({ part: partId, number, implicit, expectedQuarters, lengthQuarters, voices, moves });
    });
    measures.push(...bars);
  }

  if (parts.length === 0) problems.push('no <part> elements');
  if (measures.length === 0) problems.push('no measures');
  return { ok: problems.length === 0, parts: parts.length, measureCount: measures.length, problems, measures };
}

export function checkMeasureTiming(input: TimingInput): TimingResult {
  return checkMeasureTimingXml(readXmlFile(input.xmlPath));
}

export function formatTiming(r: TimingResult): string {
  const lines = [`${r.ok ? 'OK' : 'PROBLEMS'}: ${r.measureCount} measures in ${r.parts} part(s)`];
  if (r.problems.length) lines.push('Problems:', ...r.problems.map((p) => `  - ${p}`));
  lines.push('Per measure (quarter notes; "after" = cursor position after each move):');
  for (const m of r.measures) {
    const voices = Object.entries(m.voices).map(([v, end]) => `v${v} ends ${end}`).join(', ') || 'no notes';
    const moves = m.moves.map((x) => `${x.kind} ${x.quarters} -> ${x.positionAfter}`).join('; ');
    lines.push(`  ${m.part} m${m.number}${m.implicit ? ' (implicit)' : ''}: length ${m.lengthQuarters}/${m.expectedQuarters}; ${voices}${moves ? `; ${moves}` : ''}`);
  }
  return lines.join('\n');
}
