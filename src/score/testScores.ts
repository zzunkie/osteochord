/**
 * Builders for small MusicXML scores, used only by tests.
 */

import type { Moment } from '../engine/types.ts';

export type NoteSpec = {
  step: string;
  octave: number;
  /** In divisions. */
  duration: number;
  alter?: number;
  voice?: number;
  staff?: number;
  chord?: boolean;
  grace?: boolean;
  tie?: 'start' | 'stop' | 'both';
  rest?: boolean;
  /** Extra XML placed inside <notations>, for example a slur. */
  notations?: string;
};

export function note(s: NoteSpec): string {
  const ties =
    s.tie === 'start' ? '<tie type="start"/>'
    : s.tie === 'stop' ? '<tie type="stop"/>'
    : s.tie === 'both' ? '<tie type="stop"/><tie type="start"/>'
    : '';
  const pitch = s.rest
    ? '<rest/>'
    : `<pitch><step>${s.step}</step>${s.alter ? `<alter>${s.alter}</alter>` : ''}<octave>${s.octave}</octave></pitch>`;
  const notations = s.notations ? `<notations>${s.notations}</notations>` : '';
  return `<note>${s.grace ? '<grace/>' : ''}${s.chord ? '<chord/>' : ''}${pitch}${
    s.grace ? '' : `<duration>${s.duration}</duration>`
  }${ties}<voice>${s.voice ?? 1}</voice>${s.staff ? `<staff>${s.staff}</staff>` : ''}${notations}</note>`;
}

export const n = (step: string, octave: number, duration: number, rest: Partial<NoteSpec> = {}): string =>
  note({ step, octave, duration, ...rest });

export type ScoreOptions = { staves?: number; divisions?: number; beats?: number; beatType?: number; tempo?: number };

/** A partwise score. Each entry of `measures` is the inside of one `<measure>`, after the attributes. */
export function score(measures: string[], o: ScoreOptions = {}, numbers?: string[]): string {
  const attributes = `<attributes><divisions>${o.divisions ?? 4}</divisions>${
    o.staves ? `<staves>${o.staves}</staves>` : ''
  }<time><beats>${o.beats ?? 4}</beats><beat-type>${o.beatType ?? 4}</beat-type></time></attributes>${
    o.tempo ? `<sound tempo="${o.tempo}"/>` : ''
  }`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
${measures
  .map((m, i) => `    <measure number="${numbers?.[i] ?? i + 1}">${i === 0 ? attributes : ''}${m}</measure>`)
  .join('\n')}
  </part>
</score-partwise>`;
}

// ---------------------------------------------------------------------------
// Generated scores: 4/4 bars, two staves, two voices per staff
// ---------------------------------------------------------------------------

/** One hand in one bar. `null` is a rest. */
export type HandBar = {
  /** Voice 1: four quarter-note slots. */
  quarters: (number[] | null)[];
  /** Voice 2: two half-note slots, on beats 0 and 2. */
  halves: (number[] | null)[];
};

export type BarSpec = { right: HandBar; left: HandBar };

const DIVISIONS = 4;
const STEPS = ['C', 'C', 'D', 'D', 'E', 'F', 'F', 'G', 'G', 'A', 'A', 'B'];
const SHARP = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];

function pitchNote(midi: number, duration: number, voice: number, staff: number, chord: boolean): string {
  const pc = midi % 12;
  return n(STEPS[pc]!, Math.floor(midi / 12) - 1, duration, { voice, staff, chord, alter: SHARP[pc] });
}

function voiceXml(slots: (number[] | null)[], duration: number, voice: number, staff: number): string {
  return slots
    .map(pitches =>
      pitches === null || pitches.length === 0
        ? n('C', 4, duration, { rest: true, voice, staff })
        : pitches.map((p, i) => pitchNote(p, duration, voice, staff, i > 0)).join(''),
    )
    .join('');
}

/** MusicXML for generated bars. Staff 1 is the right hand (voices 1 and 2), staff 2 the left (voices 3 and 4). */
export function barsToMusicXml(bars: BarSpec[]): string {
  const measureLength = 4 * DIVISIONS;
  const measures = bars.map(bar => {
    const parts: string[] = [];
    (['right', 'left'] as const).forEach((hand, i) => {
      const staff = i + 1;
      const first = i * 2 + 1;
      if (i > 0) parts.push(`<backup><duration>${measureLength}</duration></backup>`);
      parts.push(voiceXml(bar[hand].quarters, DIVISIONS, first, staff));
      if (bar[hand].halves.some(h => h !== null && h.length > 0)) {
        parts.push(`<backup><duration>${measureLength}</duration></backup>`);
        parts.push(voiceXml(bar[hand].halves, 2 * DIVISIONS, first + 1, staff));
      }
    });
    return parts.join('');
  });
  return score(measures, { staves: 2, divisions: DIVISIONS });
}

/** The moments `barsToMusicXml` should read back as: chord notes in file order (voice 1, then voice 2). */
export function barsToMoments(bars: BarSpec[]): Moment[] {
  const moments: Moment[] = [];
  bars.forEach((bar, index) => {
    for (let beat = 0; beat < 4; beat += 1) {
      const chord = (hand: 'right' | 'left') => {
        const notes = [
          ...(bar[hand].quarters[beat] ?? []).map(pitch => ({ pitch, durationBeats: 1 })),
          ...(beat % 2 === 0 ? (bar[hand].halves[beat / 2] ?? []).map(pitch => ({ pitch, durationBeats: 2 })) : []),
        ];
        return notes.length === 0 ? null : { hand, beatOffset: beat, notes };
      };
      const right = chord('right');
      const left = chord('left');
      if (right || left) moments.push({ bar: index + 1, beatOffset: beat, right, left });
    }
  });
  return moments;
}
