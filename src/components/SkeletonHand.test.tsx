// @vitest-environment jsdom
import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { assessChord, computeHandReach, shortfallCm } from '../reach/reachModel.ts';
import SkeletonHand from './SkeletonHand.tsx';

afterEach(cleanup);

const reach = computeHandReach(18);

function hand(pitches: number[], rolled = false) {
  return render(
    <SkeletonHand
      pitches={pitches}
      hand="right"
      reach={reach}
      keyboard="conventional"
      status={assessChord(pitches, reach)}
      rolled={rolled}
      shortfallCm={shortfallCm(pitches, reach)}
      caption="Right hand, bar 1"
      reducedMotion
    />,
  );
}

describe('SkeletonHand', () => {
  it('draws 88 keys, five fingers of bones and the carpals, with a text caption', () => {
    const { container } = hand([60, 64, 67]);
    expect(container.querySelectorAll('.key-white')).toHaveLength(52);
    expect(container.querySelectorAll('.key-black')).toHaveLength(36);
    expect(container.querySelectorAll('.bone')).toHaveLength(3 + 4 * 4);
    expect(container.querySelectorAll('.carpal')).toHaveLength(8);
    expect(screen.getByRole('img', { name: 'Right hand, bar 1' })).toBeTruthy();
    expect(screen.getByText('Right hand, bar 1').tagName).toBe('FIGCAPTION');
    expect(container.querySelectorAll('.key-pressed')).toHaveLength(3);
    expect(container.querySelectorAll('.crack')).toHaveLength(0);
  });

  it('cracks and shows the missing distance for a chord out of reach', () => {
    const { container } = hand([61, 64, 68, 77]);
    expect(container.querySelectorAll('.crack').length).toBeGreaterThan(0);
    expect(container.querySelector('.gap-label')!.textContent).toBe(`${shortfallCm([61, 64, 68, 77], reach).toFixed(1)} cm short`);
    expect(container.querySelectorAll('.bone-unreachable').length).toBeGreaterThan(0);
    // C#4 and E4 are both beyond the thumb side of an 18 cm hand anchored on F5.
    expect(container.querySelectorAll('.key-missed')).toHaveLength(2);
  });

  it('shows a strained chord in amber, without cracks', () => {
    const { container } = hand([60, 72]);
    expect(container.querySelector('figure')!.className).toContain('tone-strain');
    expect(container.querySelectorAll('.bone-strain').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.crack')).toHaveLength(0);
  });

  it('relaxes for a rolled chord', () => {
    const { container } = hand([61, 64, 68, 77], true);
    expect(container.querySelectorAll('.crack')).toHaveLength(0);
    expect(container.querySelector('.gap-label')).toBeNull();
    expect(container.querySelector('.roll-sign')).not.toBeNull();
  });
});
