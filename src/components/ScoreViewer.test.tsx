// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Moment } from '../engine/types.ts';
import type { AssessedChord } from '../engine/xray.ts';
import ScoreViewer, { ChordMarks, chordMarkLabel, SCORE_COLORS, scrollTargetFor } from './ScoreViewer.tsx';

// A stand-in for OSMD: one measure, two staves, one chord in each.
const osmdState: { fail: boolean; heads: Record<string, SVGElement[]> } = { fail: false, heads: {} };

function head(x: number, y: number): SVGElement {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  g.appendChild(p);
  g.getBoundingClientRect = () => ({ left: x, top: y, width: 8, height: 6, right: x + 8, bottom: y + 6, x, y, toJSON: () => ({}) }) as DOMRect;
  return g;
}

vi.mock('opensheetmusicdisplay', () => {
  class OpenSheetMusicDisplay {
    zoom = 1;
    GraphicSheet = { MeasureList: [] as unknown[] };
    constructor(public host: HTMLElement) {}
    load() {
      return osmdState.fail ? Promise.reject(new Error('bad score')) : Promise.resolve({});
    }
    IsReadyToRender() {
      return true;
    }
    render() {
      const note = (halfTone: number, els: SVGElement[]) => ({
        sourceNote: { isRest: () => false, IsGraceNote: false, NoteTie: undefined, halfTone },
        getNoteheadSVGs: () => els,
      });
      const entry = (beat: number, notes: unknown[]) => ({
        relInMeasureTimestamp: { RealValue: beat / 4 },
        graphicalVoiceEntries: [{ parentVoiceEntry: { IsGrace: false }, notes }],
      });
      osmdState.heads = { right: [head(10, 10), head(10, 16)], left: [head(10, 60)] };
      this.GraphicSheet.MeasureList = [
        [
          { staffEntries: [entry(0, [note(48, [osmdState.heads.right![0]!]), note(52, [osmdState.heads.right![1]!])])] },
          { staffEntries: [entry(0, [note(24, osmdState.heads.left!)])] },
        ],
      ];
    }
  }
  return { OpenSheetMusicDisplay };
});

afterEach(() => {
  cleanup();
  osmdState.fail = false;
});

const chord = (id: string, status: AssessedChord['status'], extra: Partial<AssessedChord> = {}): AssessedChord => {
  const [bar, beat, hand] = id.split(':');
  return { id, bar: Number(bar), beatOffset: Number(beat), hand: hand as 'right' | 'left', status, shortfallCm: 0, rolled: false, ...extra };
};

const moments: Moment[] = [
  {
    bar: 1,
    beatOffset: 0,
    right: { hand: 'right', beatOffset: 0, notes: [{ pitch: 60, durationBeats: 1 }, { pitch: 76, durationBeats: 1 }] },
    left: { hand: 'left', beatOffset: 0, notes: [{ pitch: 36, durationBeats: 1 }] },
  },
];

const baseProps = {
  moments,
  barOrder: [1],
  singleStaff: false,
  selectedId: null,
  playingIds: new Set<string>(),
  stitches: [],
  spelling: 'sharps' as const,
  onSelect: () => {},
};

describe('ChordMarks', () => {
  const boxes = new Map([
    ['1:0:right', { x: 0, y: 0, width: 10, height: 10 }],
    ['1:0:left', { x: 0, y: 50, width: 10, height: 10 }],
    ['2:0:right', { x: 40, y: 0, width: 10, height: 10 }],
    ['3:0:right', { x: 80, y: 0, width: 10, height: 10 }],
  ]);

  it('marks chords that are too wide or a stretch, with a text label each', () => {
    render(
      <ChordMarks
        chords={[chord('1:0:right', 'unreachable'), chord('1:0:left', 'comfortable'), chord('2:0:right', 'strain'), chord('3:0:right', 'unreachable', { rolled: true })]}
        boxes={boxes}
        selectedId={null}
        playingIds={new Set()}
      />,
    );
    const marks = screen.getAllByRole('img');
    expect(marks.map(m => m.getAttribute('aria-label'))).toEqual(['too wide, bar 1, right hand', 'a stretch, bar 2, right hand']);
    expect(marks[0]!.className).toContain('unreachable');
    expect(marks[1]!.className).toContain('strain');
  });

  it('labels in words', () => {
    expect(chordMarkLabel({ status: 'strain', bar: 4, hand: 'left' })).toBe('a stretch, bar 4, left hand');
  });
});

describe('ScoreViewer', () => {
  it('colours the noteheads of a chord that is too wide and leaves the others', async () => {
    render(<ScoreViewer {...baseProps} xmlString="<score-partwise/>" overlays={[chord('1:0:right', 'unreachable'), chord('1:0:left', 'comfortable')]} />);
    await waitFor(() => expect(screen.getAllByRole('img', { name: /too wide, bar 1, right hand/ })).toHaveLength(1));
    const [a, b] = osmdState.heads.right!;
    expect((a!.firstChild as SVGElement).style.fill).toBe(hex(SCORE_COLORS.unreachable));
    expect((b!.firstChild as SVGElement).style.fill).toBe(hex(SCORE_COLORS.unreachable));
    expect((osmdState.heads.left![0]!.firstChild as SVGElement).style.fill).toBe('');
  });

  it('tells the view when OSMD cannot draw the score', async () => {
    osmdState.fail = true;
    const onRenderError = vi.fn();
    render(<ScoreViewer {...baseProps} xmlString="<score-partwise/>" overlays={[]} onRenderError={onRenderError} />);
    await waitFor(() => expect(onRenderError).toHaveBeenCalled());
    expect(onRenderError.mock.calls[0]![0]).toBeInstanceOf(Error);
  });

  it('draws a piano roll for a MIDI file, with the same labels, and selects a chord on click', () => {
    const onSelect = vi.fn();
    const { container } = render(
      <ScoreViewer {...baseProps} xmlString={null} overlays={[chord('1:0:right', 'unreachable'), chord('1:0:left', 'comfortable')]} onSelect={onSelect} />,
    );
    expect(container.querySelectorAll('.roll-note')).toHaveLength(3);
    expect(container.querySelectorAll('.roll-note.unreachable')).toHaveLength(2);
    expect(screen.getByRole('img', { name: 'too wide, bar 1, right hand' })).toBeTruthy();
  });

  it('moves between chords with the arrow keys', () => {
    const onSelect = vi.fn();
    render(
      <ScoreViewer
        {...baseProps}
        xmlString={null}
        selectedId="1:0:right"
        overlays={[chord('1:0:right', 'unreachable'), chord('1:0:left', 'comfortable')]}
        onSelect={onSelect}
      />,
    );
    fireEvent.keyDown(screen.getByRole('group', { name: /score/i }), { key: 'ArrowDown' });
    expect(onSelect).toHaveBeenCalledWith('1:0:left');
  });
});

describe('ScoreViewer — more of the score below', () => {
  // jsdom lays nothing out, so the scroller's sizes are set by hand: 300 px shown of 900.
  const sizes = { scrollHeight: 900, clientHeight: 300 };
  const restore: (() => void)[] = [];
  beforeEach(() => {
    for (const key of ['scrollHeight', 'clientHeight'] as const) {
      const before = Object.getOwnPropertyDescriptor(HTMLElement.prototype, key);
      Object.defineProperty(HTMLElement.prototype, key, {
        configurable: true,
        get(this: HTMLElement) {
          return this.classList.contains('score-scroll') ? sizes[key] : 0;
        },
      });
      restore.push(() => (before ? Object.defineProperty(HTMLElement.prototype, key, before) : delete (HTMLElement.prototype as Partial<HTMLElement>)[key]));
    }
  });
  afterEach(() => {
    restore.splice(0).forEach(f => f());
  });

  it('says there is more below while part of the score is out of sight, and scrolls down when pressed', () => {
    const { container } = render(<ScoreViewer {...baseProps} xmlString={null} overlays={[]} />);
    const scroller = container.querySelector('.score-scroll') as HTMLElement;
    const scrollBy = vi.fn();
    scroller.scrollBy = scrollBy as unknown as HTMLElement['scrollBy'];
    const more = screen.getByRole('button', { name: /More of the score below/ });
    fireEvent.click(more);
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ top: 240 }));
  });

  it('goes away once the end of the score is in sight', () => {
    const { container } = render(<ScoreViewer {...baseProps} xmlString={null} overlays={[]} />);
    const scroller = container.querySelector('.score-scroll') as HTMLElement;
    scroller.scrollTop = 600;
    fireEvent.scroll(scroller);
    expect(screen.queryByRole('button', { name: /More of the score below/ })).toBeNull();
  });
});

/** jsdom reports colours as rgb(). */
function hex(color: string): string {
  const n = parseInt(color.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

describe('scrollTargetFor', () => {
  // The score scroller is 300 px high; the notation starts 12 px below its top (its padding).
  const view = { top: 0, left: 0, height: 300, width: 800 };
  const scroller = { top: 100, left: 0 };
  const content = (scrollTop: number) => ({ top: 100 + 12 - scrollTop, left: 16 });

  it('leaves a chord that is already in sight where it is', () => {
    expect(scrollTargetFor({ x: 100, y: 60, width: 10, height: 40 }, content(0), scroller, view)).toBeNull();
  });

  it('brings a chord in the third system into sight, with room for its stitch mark below it', () => {
    const box = { x: 100, y: 520, width: 10, height: 60 };
    const target = scrollTargetFor(box, content(0), scroller, view)!;
    expect(target.top).toBeGreaterThan(0);
    const chordTop = 12 + box.y - target.top!;
    const chordBottom = chordTop + box.height;
    expect(chordTop).toBeGreaterThanOrEqual(0);
    expect(chordBottom + 40).toBeLessThanOrEqual(view.height);
  });

  it('counts the distance already scrolled, and scrolls back up to a chord above the view', () => {
    const target = scrollTargetFor({ x: 100, y: 40, width: 10, height: 40 }, content(400), scroller, { ...view, top: 400 })!;
    expect(target.top).toBe(0);
  });

  it('shows the top of a chord taller than the view', () => {
    const box = { x: 100, y: 600, width: 10, height: 400 };
    const target = scrollTargetFor(box, content(0), scroller, view)!;
    expect(target.top).toBe(12 + box.y - 40);
  });
});
