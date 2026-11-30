// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { Hand, ReachStatus } from '../engine/types.ts';
import type { AssessedChord } from '../engine/xray.ts';
import ProblemList, { problemBars } from './ProblemList.tsx';

afterEach(cleanup);

const chord = (bar: number, beatOffset: number, hand: Hand, status: ReachStatus, shortfallCm = 0, rolled = false): AssessedChord => ({
  id: `${bar}:${beatOffset}:${hand}`,
  bar,
  beatOffset,
  hand,
  status,
  shortfallCm,
  rolled,
});

describe('problemBars', () => {
  it('groups by bar and hand and keeps the worst chord', () => {
    const out = problemBars([
      chord(1, 0, 'right', 'strain'),
      chord(1, 1, 'right', 'unreachable', 0.4),
      chord(1, 2, 'right', 'unreachable', 1.2),
      chord(1, 0, 'left', 'comfortable'),
      chord(2, 0, 'left', 'strain'),
      chord(3, 0, 'right', 'unreachable', 2, true),
    ]);
    expect(out).toEqual([
      { bar: 1, hand: 'right', worstStatus: 'unreachable', chordId: '1:2:right', chordCount: 3, shortfallCm: 1.2 },
      { bar: 2, hand: 'left', worstStatus: 'strain', chordId: '2:0:left', chordCount: 1, shortfallCm: 0 },
    ]);
  });
});

describe('ProblemList', () => {
  it('lists each problem bar in words', () => {
    render(
      <ProblemList
        problems={[
          { bar: 3, hand: 'right', worstStatus: 'unreachable', chordId: '3:0:right', chordCount: 2, shortfallCm: 1.43 },
          { bar: 5, hand: 'left', worstStatus: 'strain', chordId: '5:0:left', chordCount: 1, shortfallCm: 0 },
        ]}
      />,
    );
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items.map(i => i.textContent)).toEqual([
      'Bar 3, right handtoo wide, 1.4 cm short, 2 chords',
      'Bar 5, left handa stretch, reachable with strain',
    ]);
  });

  it('says when the score fits', () => {
    render(<ProblemList problems={[]} />);
    expect(screen.getByText('No problem chords. This score fits your span.')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('selects the worst chord of a bar when its item is chosen', () => {
    const onSelect = vi.fn();
    render(
      <ProblemList
        problems={[{ bar: 3, hand: 'right', worstStatus: 'unreachable', chordId: '3:1:right', chordCount: 1, shortfallCm: 1 }]}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /bar 3, right hand/i }));
    expect(onSelect).toHaveBeenCalledWith('3:1:right');
  });
});

describe('Property 13 — problem list completeness', () => {
  const arbChord = fc
    .record({
      bar: fc.integer({ min: 0, max: 12 }),
      beat: fc.integer({ min: 0, max: 3 }),
      hand: fc.constantFrom<Hand>('right', 'left'),
      status: fc.constantFrom<ReachStatus>('comfortable', 'strain', 'unreachable'),
      shortfall: fc.double({ min: 0, max: 5, noNaN: true }),
    })
    .map(r => chord(r.bar, r.beat, r.hand, r.status, r.status === 'unreachable' ? r.shortfall : 0));
  const arbChords = fc
    .uniqueArray(arbChord, { selector: c => c.id, maxLength: 40 })
    .map(cs => [...cs].sort((a, b) => a.bar - b.bar || a.beatOffset - b.beatOffset));

  // Feature: score-xray, Property 13: Problem list completeness
  it('lists exactly the bars with a chord that is a stretch or too wide, once each, with the worst status', () => {
    fc.assert(
      fc.property(arbChords, chords => {
        const problems = problemBars(chords);
        const expected = new Set(chords.filter(c => c.status !== 'comfortable').map(c => `${c.bar}|${c.hand}`));
        const listed = problems.map(p => `${p.bar}|${p.hand}`);
        expect(new Set(listed)).toEqual(expected);
        expect(listed).toHaveLength(expected.size);
        for (const p of problems) {
          const inBar = chords.filter(c => c.bar === p.bar && c.hand === p.hand);
          const worst = inBar.some(c => c.status === 'unreachable') ? 'unreachable' : 'strain';
          expect(p.worstStatus).toBe(worst);
          expect(p.chordCount).toBe(inBar.filter(c => c.status !== 'comfortable').length);
        }
      }),
      { numRuns: 300 },
    );
  });

  // Feature: score-xray, Property 13: Problem list completeness
  it('the rendered list has one item per problem bar', () => {
    fc.assert(
      fc.property(arbChords, chords => {
        const problems = problemBars(chords);
        const { container, unmount } = render(<ProblemList problems={problems} />);
        expect(container.querySelectorAll('li')).toHaveLength(problems.length);
        unmount();
      }),
      { numRuns: 300 },
    );
  });
});
