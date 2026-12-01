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
  it('groups by bar, hand and status and keeps the chord that misses by most', () => {
    const out = problemBars([
      chord(1, 0, 'right', 'strain'),
      chord(1, 1, 'right', 'unreachable', 0.4),
      chord(1, 2, 'right', 'unreachable', 1.2),
      chord(1, 0, 'left', 'comfortable'),
      chord(2, 0, 'left', 'strain'),
      chord(3, 0, 'right', 'unreachable', 2, true),
    ]);
    expect(out).toEqual([
      { bar: 1, hand: 'right', status: 'strain', chordId: '1:0:right', chordCount: 1, shortfallCm: 0, held: [] },
      { bar: 1, hand: 'right', status: 'unreachable', chordId: '1:2:right', chordCount: 2, shortfallCm: 1.2, held: [] },
      { bar: 2, hand: 'left', status: 'strain', chordId: '2:0:left', chordCount: 1, shortfallCm: 0, held: [] },
    ]);
  });
});

describe('ProblemList', () => {
  it('lists the chords that are too wide first, then the stretches in a closed section, each in words', () => {
    const { container } = render(
      <ProblemList
        problems={[
          { bar: 2, hand: 'left', status: 'strain', chordId: '2:0:left', chordCount: 2, shortfallCm: 0, held: [] },
          { bar: 3, hand: 'right', status: 'unreachable', chordId: '3:0:right', chordCount: 2, shortfallCm: 1.43, held: [] },
          { bar: 5, hand: 'left', status: 'strain', chordId: '5:0:left', chordCount: 1, shortfallCm: 0, held: [] },
          { bar: 6, hand: 'right', status: 'unreachable', chordId: '6:0:right', chordCount: 1, shortfallCm: 0.35, held: [] },
        ]}
      />,
    );
    const tooWide = screen.getByRole('heading', { name: 'Too wide (3)' });
    const items = within(tooWide.parentElement!).getAllByRole('listitem');
    expect(items.map(i => i.textContent)).toEqual([
      'Bar 3, right handtoo wide, 1.4 cm short, 2 chords',
      'Bar 6, right handtoo wide, 0.4 cm short',
    ]);
    const details = container.querySelector('details')!;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')!.textContent).toBe('Reachable with strain (3)');
    expect(Array.from(details.querySelectorAll('li')).map(i => i.textContent)).toEqual([
      'Bar 2, left handa stretch, reachable with strain, 2 chords',
      'Bar 5, left handa stretch, reachable with strain',
    ]);
    // The too-wide list comes before the stretches in the page.
    expect(tooWide.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('opens the stretches when one of them is the chosen chord', () => {
    const { container } = render(
      <ProblemList
        problems={[{ bar: 2, hand: 'left', status: 'strain', chordId: '2:0:left', chordCount: 1, shortfallCm: 0, held: [] }]}
        selectedId="2:0:left"
      />,
    );
    expect(container.querySelector('details')!.open).toBe(true);
    expect(screen.queryByRole('heading', { name: /Too wide/ })).toBeNull();
  });

  it('says which note is held when a problem comes from a held note', () => {
    render(
      <ProblemList
        problems={[
          { bar: 2, hand: 'left', status: 'unreachable', chordId: '2:1:left', chordCount: 1, shortfallCm: 1.3, held: [48] },
          { bar: 4, hand: 'right', status: 'strain', chordId: '4:0:right', chordCount: 1, shortfallCm: 0, held: [61, 70] },
        ]}
        spelling="flats"
      />,
    );
    expect(screen.getAllByRole('listitem')[0]!.textContent).toBe('Bar 2, left handtoo wide, 1.3 cm short, while C3 is still held');
    const stretch = screen.getByText('Reachable with strain (1)').closest('details')!;
    expect(stretch.textContent).toContain('a stretch, reachable with strain, while D♭4 and B♭4 are still held');
  });

  it('problemBars carries the held note of the chord it shows', () => {
    const held: AssessedChord = { ...chord(2, 1, 'left', 'unreachable', 1.3), held: [48] };
    expect(problemBars([chord(2, 0, 'left', 'unreachable', 0.5), held])).toEqual([
      { bar: 2, hand: 'left', status: 'unreachable', chordId: '2:1:left', chordCount: 2, shortfallCm: 1.3, held: [48] },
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
        problems={[{ bar: 3, hand: 'right', status: 'unreachable', chordId: '3:1:right', chordCount: 1, shortfallCm: 1, held: [] }]}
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
  it('lists exactly the bars with a chord that is a stretch or too wide, once per status, with their chords', () => {
    fc.assert(
      fc.property(arbChords, chords => {
        const problems = problemBars(chords);
        const problemsOnly = chords.filter(c => c.status !== 'comfortable');
        const expectedBars = new Set(problemsOnly.map(c => `${c.bar}|${c.hand}`));
        expect(new Set(problems.map(p => `${p.bar}|${p.hand}`))).toEqual(expectedBars);
        const expected = new Set(problemsOnly.map(c => `${c.bar}|${c.hand}|${c.status}`));
        const listed = problems.map(p => `${p.bar}|${p.hand}|${p.status}`);
        expect(new Set(listed)).toEqual(expected);
        expect(listed).toHaveLength(expected.size);
        for (const p of problems) {
          const group = chords.filter(c => c.bar === p.bar && c.hand === p.hand && c.status === p.status);
          expect(p.chordCount).toBe(group.length);
          expect(p.shortfallCm).toBe(Math.max(...group.map(c => c.shortfallCm)));
        }
        expect(problems.reduce((n, p) => n + p.chordCount, 0)).toBe(problemsOnly.length);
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
