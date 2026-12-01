// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ChangeList from './ChangeList.tsx';
import StitchOverlay, { stitchLabel, type StitchAnnotation } from './StitchOverlay.tsx';

afterEach(cleanup);

const annotations: StitchAnnotation[] = [
  {
    id: '2:0:right',
    bar: 2,
    beatOffset: 0,
    hand: 'right',
    moves: [
      { kind: 'hand-off', pitch: 64, toHand: 'left', reason: 'engine reason' },
      { kind: 'roll', reason: 'engine reason' },
    ],
    undone: false,
  },
  { id: '3:1:left', bar: 3, beatOffset: 1, hand: 'left', moves: [{ kind: 'omit', pitch: 44, reason: 'x' }], undone: true },
];

const boxes = new Map([
  ['2:0:right', { x: 100, y: 40, width: 12, height: 30 }],
  ['3:1:left', { x: 200, y: 140, width: 12, height: 20 }],
]);

describe('StitchOverlay', () => {
  it('puts a stitch above each changed chord, with its reasons, and hides undone ones', () => {
    const { container } = render(<StitchOverlay annotations={annotations} boxes={boxes} spelling="sharps" selectedId={null} onSelect={() => {}} />);
    const marks = screen.getAllByRole('img');
    expect(marks).toHaveLength(1);
    expect(marks[0]!.getAttribute('aria-label')).toBe('Stitched, bar 2, right hand: L.H. takes E4, roll');
    expect((marks[0] as HTMLElement).style.left).toBe('106px');
    expect(container.querySelector('.stitch-tip')!.textContent).toContain('The left hand takes E4');
  });

  it('selects the chord when its stitch is clicked', () => {
    const onSelect = vi.fn();
    render(<StitchOverlay annotations={annotations} boxes={boxes} spelling="sharps" selectedId={null} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('img'));
    expect(onSelect).toHaveBeenCalledWith('2:0:right');
  });

  it('labels a change in a few words', () => {
    expect(stitchLabel(annotations[1]!, 'flats')).toBe('omit A♭2');
  });
});

describe('ChangeList', () => {
  it('lists every change with its reasons and an undo button, and a way back for undone ones', () => {
    const onUndo = vi.fn();
    const onRedo = vi.fn();
    render(<ChangeList annotations={annotations} spelling="sharps" selectedId={null} onSelect={() => {}} onUndo={onUndo} onRedo={onRedo} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText(/The left hand takes E4/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo the change in bar 2, right hand' }));
    expect(onUndo).toHaveBeenCalledWith('2:0:right');
    fireEvent.click(screen.getByRole('button', { name: 'Stitch bar 3, left hand again' }));
    expect(onRedo).toHaveBeenCalledWith('3:1:left');
  });

  it('says when nothing changed', () => {
    render(<ChangeList annotations={[]} spelling="sharps" selectedId={null} onSelect={() => {}} onUndo={() => {}} onRedo={() => {}} />);
    expect(screen.getByText('No changes were needed.')).toBeTruthy();
  });
});
