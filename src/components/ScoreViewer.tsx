import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { OpenSheetMusicDisplay, VexFlowGraphicalNote } from 'opensheetmusicdisplay';
import { barName, type Spelling } from '../engine/describe.ts';
import { absoluteBeats } from '../engine/timing.ts';
import type { Hand, Moment, ReachStatus, ScoreTiming } from '../engine/types.ts';
import { chordId, type AssessedChord } from '../engine/xray.ts';
import { roundBeat, voiceHandKey, type VoiceHands } from '../score/musicXmlModel.ts';
import { chordAt, unionBox, type Box, type ChordBoxes } from './scoreLayout.ts';
import StitchOverlay, { type StitchAnnotation } from './StitchOverlay.tsx';

/** Colours of the notation on the dark lightbox. */
export const SCORE_COLORS = {
  music: '#d9e5f4',
  unreachable: '#ff4b4b',
  strain: '#ffb224',
} as const;

const NO_VOICE_HANDS: VoiceHands = {};

const statusWords: Record<ReachStatus, string> = {
  unreachable: 'too wide',
  strain: 'a stretch',
  comfortable: 'fits',
};

/** "too wide, bar 3, right hand": the text for a coloured chord. */
export function chordMarkLabel(c: Pick<AssessedChord, 'status' | 'bar' | 'hand'>, timing?: ScoreTiming): string {
  return `${statusWords[c.status]}, ${barName(c.bar, timing)}, ${c.hand} hand`;
}

type ChordMarksProps = {
  chords: AssessedChord[];
  boxes: ChordBoxes;
  selectedId: string | null;
  playingIds: ReadonlySet<string>;
  timing?: ScoreTiming;
};

/**
 * What sits over the notation: a mark under every chord that is a stretch or
 * too wide (solid for too wide, dashed for a stretch, so colour is not the only
 * cue), a ring round the chosen chord, and a glow on the chord that is playing.
 */
export function ChordMarks({ chords, boxes, selectedId, playingIds, timing }: ChordMarksProps) {
  const selected = selectedId ? boxes.get(selectedId) : undefined;
  return (
    <div className="chord-marks">
      {[...playingIds].map(id => {
        const box = boxes.get(id);
        return box ? (
          <span
            key={`play-${id}`}
            className="playing-glow"
            style={{ left: box.x - 6, top: box.y - 6, width: box.width + 12, height: box.height + 12 }}
            aria-hidden="true"
          />
        ) : null;
      })}
      {chords.map(c => {
        if (c.status === 'comfortable' || c.rolled) return null;
        const box = boxes.get(c.id);
        if (!box) return null;
        return (
          <span
            key={c.id}
            className={`chord-mark ${c.status}`}
            style={{ left: box.x - 2, top: box.y + box.height + 3, width: box.width + 4 }}
            role="img"
            aria-label={chordMarkLabel(c, timing)}
            title={chordMarkLabel(c, timing)}
          />
        );
      })}
      {selected && (
        <span
          className="selection-ring"
          style={{ left: selected.x - 7, top: selected.y - 7, width: selected.width + 14, height: selected.height + 14 }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// OSMD: find each chord's noteheads after rendering
// ---------------------------------------------------------------------------

type Rendered = { boxes: Map<string, Box>; heads: Map<string, Element[]> };

function boxOf(el: Element, origin: DOMRect): Box | null {
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height };
}

/**
 * Walks OSMD's graphical measures. Measure `i` of the drawing is bar
 * `barOrder[i]` of the parsed score. A note's hand is its voice's hand
 * (`voiceHands`, from the parser), so a left-hand note printed on the upper
 * staff is coloured with the left-hand chord; a staff and voice the parser did
 * not list fall back to staff 1 = right hand. In a one-staff score the hand
 * follows the parser's split at middle C.
 */
function collectChords(
  osmd: OpenSheetMusicDisplay,
  host: HTMLElement,
  barOrder: number[],
  singleStaff: boolean,
  voiceHands: VoiceHands,
): Rendered {
  const origin = host.getBoundingClientRect();
  const heads = new Map<string, Element[]>();
  const rects = new Map<string, Box[]>();
  const add = (id: string, els: Element[]) => {
    const list = heads.get(id) ?? [];
    const boxes = rects.get(id) ?? [];
    for (const el of els) {
      list.push(el);
      const b = boxOf(el, origin);
      if (b) boxes.push(b);
    }
    heads.set(id, list);
    rects.set(id, boxes);
  };

  osmd.GraphicSheet.MeasureList.forEach((staffMeasures, i) => {
    const bar = barOrder[i];
    if (bar === undefined) return;
    staffMeasures.forEach((measure, staffIndex) => {
      if (!measure) return;
      for (const entry of measure.staffEntries) {
        const beat = roundBeat(entry.relInMeasureTimestamp.RealValue * 4);
        for (const voiceEntry of entry.graphicalVoiceEntries) {
          if (voiceEntry.parentVoiceEntry?.IsGrace) continue;
          for (const graphical of voiceEntry.notes) {
            const note = graphical.sourceNote;
            if (!note || note.isRest() || note.IsGraceNote) continue;
            const tie = note.NoteTie;
            if (tie && tie.StartNote !== note) continue; // a tie continues; the chord starts earlier
            // OSMD's halfTone is the MIDI number minus 12.
            const voiceId = voiceEntry.parentVoiceEntry?.ParentVoice?.VoiceId;
            const byVoice = voiceId === undefined ? undefined : voiceHands[voiceHandKey(staffIndex + 1, voiceId)];
            const hand: Hand = singleStaff
              ? note.halfTone + 12 >= 60 ? 'right' : 'left'
              : byVoice ?? (staffIndex === 0 ? 'right' : 'left');
            const vf = graphical as VexFlowGraphicalNote;
            const noteheads = typeof vf.getNoteheadSVGs === 'function' ? vf.getNoteheadSVGs() : [];
            const els: Element[] = noteheads.length > 0 ? noteheads : [vf.getSVGGElement?.()].filter((e): e is SVGGElement => !!e);
            add(chordId(bar, beat, hand), els);
          }
        }
      }
    });
  });

  const boxes = new Map<string, Box>();
  for (const [id, list] of rects) {
    const box = unionBox(list);
    if (box) boxes.set(id, box);
  }
  return { boxes, heads };
}

function paintHeads(heads: Map<string, Element[]>, colorOf: (id: string) => string | null): void {
  for (const [id, els] of heads) {
    const color = colorOf(id);
    for (const el of els) {
      const paths = [el, ...Array.from(el.querySelectorAll('path, ellipse, rect'))] as (SVGElement | HTMLElement)[];
      for (const p of paths) {
        p.style.fill = color ?? '';
        p.style.stroke = color ?? '';
      }
    }
  }
}

/** Room kept round a chosen chord when it is scrolled into view, in px: enough for the stitch mark under it. */
const SCROLL_MARGIN = 40;

type ScrollView = { top: number; left: number; height: number; width: number };

/**
 * Where to scroll the score so a chord's box is fully in sight, or null when
 * it already is. `box` is relative to the score content; `content` and
 * `scroller` are their rectangles on screen, so the padding between them is
 * counted. A chord out of sight vertically is placed about a third of the way
 * down, but never so low that its bottom is cut off.
 */
export function scrollTargetFor(
  box: Box,
  content: Pick<DOMRect, 'top' | 'left'>,
  scroller: Pick<DOMRect, 'top' | 'left'>,
  view: ScrollView,
): { top?: number; left?: number } | null {
  const offY = content.top - scroller.top + view.top;
  const offX = content.left - scroller.left + view.left;
  const top = offY + box.y - SCROLL_MARGIN;
  const bottom = offY + box.y + box.height + SCROLL_MARGIN;
  const left = offX + box.x - SCROLL_MARGIN;
  const right = offX + box.x + box.width + SCROLL_MARGIN;
  const out: { top?: number; left?: number } = {};
  if (top < view.top || bottom > view.top + view.height) {
    const third = offY + box.y - view.height / 3;
    out.top = Math.max(0, Math.min(top, Math.max(third, bottom - view.height)));
  }
  if (left < view.left || right > view.left + view.width) {
    out.left = Math.max(0, offX + box.x - view.width / 3);
  }
  return out.top === undefined && out.left === undefined ? null : out;
}

function zoomFor(width: number): number {
  if (width < 520) return 0.48;
  if (width < 820) return 0.62;
  return 0.78;
}

// ---------------------------------------------------------------------------
// Piano roll, for MIDI files (there is no notation to draw)
// ---------------------------------------------------------------------------

const ROLL = { beatPx: 34, semitonePx: 5, pad: 24, labelH: 22 } as const;

function pianoRollLayout(moments: Moment[], timing: ScoreTiming | undefined) {
  const starts = absoluteBeats(moments, timing);
  let low = 127;
  let high = 0;
  let end = 0;
  moments.forEach((m, i) => {
    for (const hand of ['right', 'left'] as const) {
      for (const n of m[hand]?.notes ?? []) {
        low = Math.min(low, n.pitch);
        high = Math.max(high, n.pitch);
        end = Math.max(end, starts[i]! + n.durationBeats);
      }
    }
  });
  if (low > high) {
    low = 60;
    high = 72;
  }
  const height = (high - low + 1) * ROLL.semitonePx + ROLL.pad * 2 + ROLL.labelH;
  const width = end * ROLL.beatPx + ROLL.pad * 2;
  const y = (pitch: number) => ROLL.labelH + ROLL.pad + (high - pitch) * ROLL.semitonePx;
  const x = (beat: number) => ROLL.pad + beat * ROLL.beatPx;
  const notes: { id: string; x: number; y: number; w: number }[] = [];
  const boxes = new Map<string, Box>();
  moments.forEach((m, i) => {
    for (const hand of ['right', 'left'] as const) {
      const chord = m[hand];
      if (!chord || chord.notes.length === 0) continue;
      const id = chordId(m.bar, m.beatOffset, hand);
      const rects = chord.notes.map(n => ({ id, x: x(starts[i]!), y: y(n.pitch), w: Math.max(4, n.durationBeats * ROLL.beatPx - 2) }));
      notes.push(...rects);
      const box = unionBox(rects.map(r => ({ x: r.x, y: r.y, width: Math.min(r.w, ROLL.beatPx * 0.8), height: ROLL.semitonePx })));
      if (box) boxes.set(id, box);
    }
  });
  const barStarts = new Map<number, number>();
  moments.forEach((m, i) => {
    if (!barStarts.has(m.bar)) barStarts.set(m.bar, starts[i]! - m.beatOffset);
  });
  return { width, height, notes, boxes, bars: [...barStarts].map(([bar, beat]) => ({ bar, x: x(beat) })) };
}

// ---------------------------------------------------------------------------
// The viewer
// ---------------------------------------------------------------------------

type ScoreViewerProps = {
  /** MusicXML to draw with OSMD. Null for a MIDI file: a piano roll is drawn instead. */
  xmlString: string | null;
  /** The moments being shown (used for the piano roll and for keyboard moves). */
  moments: Moment[];
  timing?: ScoreTiming;
  /** Bar numbers in score order; measure i of the drawing is barOrder[i]. */
  barOrder: number[];
  singleStaff: boolean;
  /**
   * Hand of each printed staff and voice of `xmlString` (`readVoiceHands`).
   * Without it, staff 1 is the right hand.
   */
  voiceHands?: VoiceHands;
  /** Reach status of every chord shown. */
  overlays: AssessedChord[];
  selectedId: string | null;
  /** The chord marked as chosen, when it is the other hand's chord at the selected beat. Defaults to `selectedId`. */
  markedId?: string | null;
  /** Chords sounding now, highlighted during playback. */
  playingIds: ReadonlySet<string>;
  stitches: StitchAnnotation[];
  spelling: Spelling;
  onSelect: (id: string) => void;
  onRenderError?: (err: Error) => void;
};

export default function ScoreViewer(props: ScoreViewerProps) {
  const { xmlString, moments, timing, barOrder, singleStaff, voiceHands, overlays, selectedId, markedId, playingIds, stitches, spelling, onSelect, onRenderError } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const osmdRef = useRef<OpenSheetMusicDisplay | null>(null);
  const headsRef = useRef<Map<string, Element[]>>(new Map());
  const [osmdBoxes, setOsmdBoxes] = useState<Map<string, Box>>(new Map());
  const [state, setState] = useState<'drawing' | 'ready' | 'error'>('drawing');
  const [painted, setPainted] = useState(0);
  const errorRef = useRef(onRenderError);
  errorRef.current = onRenderError;
  const layoutRef = useRef({ barOrder, singleStaff, voiceHands: voiceHands ?? NO_VOICE_HANDS });
  layoutRef.current = { barOrder, singleStaff, voiceHands: voiceHands ?? NO_VOICE_HANDS };

  const roll = useMemo(() => (xmlString === null ? pianoRollLayout(moments, timing) : null), [xmlString, moments, timing]);
  const boxes: ChordBoxes = roll ? roll.boxes : osmdBoxes;

  const measure = useCallback(() => {
    const osmd = osmdRef.current;
    const host = hostRef.current;
    if (!osmd || !host) return;
    const { barOrder: order, singleStaff: oneStaff, voiceHands: hands } = layoutRef.current;
    const found = collectChords(osmd, host, order, oneStaff, hands);
    headsRef.current = found.heads;
    setOsmdBoxes(found.boxes);
    setPainted(n => n + 1);
  }, []);

  // Draw the score with OSMD whenever the MusicXML changes.
  useEffect(() => {
    if (xmlString === null) return;
    let cancelled = false;
    setState('drawing');
    (async () => {
      try {
        const host = hostRef.current;
        if (!host) return;
        if (!osmdRef.current) {
          const { OpenSheetMusicDisplay } = await import('opensheetmusicdisplay');
          if (cancelled) return;
          osmdRef.current = new OpenSheetMusicDisplay(host, {
            backend: 'svg',
            autoResize: false,
            drawTitle: false,
            drawSubtitle: false,
            drawComposer: false,
            drawLyricist: false,
            drawCredits: false,
            drawPartNames: false,
            drawMetronomeMarks: false,
            followCursor: false,
            disableCursor: true,
            defaultColorMusic: SCORE_COLORS.music,
            pageBackgroundColor: '#00000000',
          });
        }
        const osmd = osmdRef.current;
        // Load a parsed document, never a string: OSMD fetches strings that look like URLs.
        const doc = new DOMParser().parseFromString(xmlString, 'application/xml');
        await osmd.load(doc);
        if (cancelled) return;
        osmd.zoom = zoomFor(scrollRef.current?.clientWidth ?? 900);
        osmd.render();
        measure();
        setState('ready');
      } catch (err) {
        if (cancelled) return;
        setState('error');
        errorRef.current?.(err instanceof Error ? err : new Error(String(err)));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [xmlString, measure]);

  // Draw again when the width changes, so systems wrap to the space there is.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || xmlString === null || typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      if (Math.abs(el.clientWidth - width) < 16) return;
      width = el.clientWidth;
      clearTimeout(timer);
      timer = setTimeout(() => {
        const osmd = osmdRef.current;
        if (!osmd || !osmd.IsReadyToRender()) return;
        osmd.zoom = zoomFor(width);
        osmd.render();
        measure();
      }, 150);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [xmlString, measure]);

  // Colour the noteheads of chords that are a stretch or too wide.
  const statusById = useMemo(() => new Map(overlays.map(c => [c.id, c])), [overlays]);
  useLayoutEffect(() => {
    if (xmlString === null) return;
    paintHeads(headsRef.current, id => {
      const c = statusById.get(id);
      if (!c || c.rolled || c.status === 'comfortable') return null;
      return SCORE_COLORS[c.status];
    });
  }, [statusById, painted, xmlString]);

  // Whether part of the score is below the visible part, so the viewer can say there is more to scroll to.
  const [moreBelow, setMoreBelow] = useState(false);
  const updateMore = useCallback(() => {
    const el = scrollRef.current;
    if (el) setMoreBelow(el.scrollTop + el.clientHeight < el.scrollHeight - 8);
  }, []);
  useEffect(updateMore, [updateMore, painted, roll, state]);

  // Keep the chosen chord in view, with its stitch mark under it, inside the score area above the keyboard.
  useEffect(() => {
    const el = scrollRef.current;
    const content = contentRef.current;
    const box = selectedId ? boxes.get(selectedId) : undefined;
    if (!el || !content || !box) return;
    const target = scrollTargetFor(box, content.getBoundingClientRect(), el.getBoundingClientRect(), {
      top: el.scrollTop,
      left: el.scrollLeft,
      height: el.clientHeight,
      width: el.clientWidth,
    });
    if (!target) return;
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo?.({ ...target, behavior: reduce ? 'auto' : 'smooth' });
  }, [selectedId, boxes]);

  const order = useMemo(() => overlays.map(c => c.id).filter(id => boxes.has(id)), [overlays, boxes]);

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const content = contentRef.current;
    if (!content) return;
    const r = content.getBoundingClientRect();
    const id = chordAt(boxes, e.clientX - r.left, e.clientY - r.top, 14);
    if (id) onSelect(id);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (order.length === 0) return;
    const current = selectedId ? order.indexOf(selectedId) : -1;
    const sel = selectedId ? overlays.find(c => c.id === selectedId) : undefined;
    let next: string | undefined;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const step = e.key === 'ArrowRight' ? 1 : -1;
      const hand = sel?.hand;
      for (let i = current + step; i >= 0 && i < order.length; i += step) {
        const c = statusById.get(order[i]!);
        if (!hand || c?.hand === hand) {
          next = order[i];
          break;
        }
      }
      if (current === -1) next = order[0];
    } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && sel) {
      const want: Hand = e.key === 'ArrowUp' ? 'right' : 'left';
      const id = chordId(sel.bar, sel.beatOffset, want);
      if (boxes.has(id)) next = id;
    } else if (e.key === 'Home') {
      next = order[0];
    } else if (e.key === 'End') {
      next = order[order.length - 1];
    } else {
      return;
    }
    e.preventDefault();
    if (next) onSelect(next);
  };

  return (
    <div className="score-viewer">
      <div
        ref={scrollRef}
        className="score-scroll"
        tabIndex={0}
        role="group"
        aria-label="Score. Use the left and right arrow keys to move from chord to chord, and up and down to switch hands."
        onKeyDown={onKeyDown}
        onScroll={updateMore}
      >
        <div ref={contentRef} className="score-content" onClick={onClick}>
          {roll ? (
            <svg className="piano-roll" width={roll.width} height={roll.height} aria-hidden="true">
              {roll.bars.map(b => (
                <g key={b.bar}>
                  <line x1={b.x} x2={b.x} y1={ROLL.labelH} y2={roll.height} className="roll-bar" />
                  <text x={b.x + 4} y={ROLL.labelH - 6} className="roll-label">
                    {b.bar}
                  </text>
                </g>
              ))}
              {roll.notes.map((n, i) => {
                const c = statusById.get(n.id);
                const status = c && !c.rolled ? c.status : 'comfortable';
                return <rect key={i} x={n.x} y={n.y} width={n.w} height={ROLL.semitonePx - 1} rx={1.5} className={`roll-note ${status}`} />;
              })}
            </svg>
          ) : (
            <div ref={hostRef} className="osmd-host" />
          )}
          <ChordMarks chords={overlays} boxes={boxes} selectedId={markedId ?? selectedId} playingIds={playingIds} timing={timing} />
          <StitchOverlay annotations={stitches} boxes={boxes} spelling={spelling} timing={timing} selectedId={selectedId} onSelect={onSelect} />
        </div>
      </div>
      {moreBelow && (
        <button
          type="button"
          className="score-more"
          onClick={() => {
            const el = scrollRef.current;
            el?.scrollBy?.({ top: Math.round(el.clientHeight * 0.8), behavior: 'smooth' });
          }}
        >
          More of the score below <span aria-hidden="true">↓</span>
        </button>
      )}
      {xmlString !== null && state === 'drawing' && <p className="score-status">Drawing the score…</p>}
    </div>
  );
}
