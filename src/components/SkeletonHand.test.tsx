// @vitest-environment jsdom
import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { assessChord, computeHandReach, formatCm, shortfallCm } from '../reach/reachModel.ts';
import SkeletonHand, { fitView } from './SkeletonHand.tsx';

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
  it('draws about two octaves of keys around the chord, the bones of the hand, and a text caption', () => {
    const { container } = hand([60, 64, 67]);
    const whites = container.querySelectorAll('.key-white').length;
    expect(whites).toBeGreaterThanOrEqual(14);
    expect(whites).toBeLessThan(52);
    // Thumb: metacarpal and two phalanges. Fingers: metacarpal and three phalanges.
    expect(container.querySelectorAll('.bone')).toHaveLength(3 + 4 * 4);
    expect(container.querySelectorAll('.carpal')).toHaveLength(8);
    expect(container.querySelectorAll('.radius')).toHaveLength(1);
    expect(container.querySelectorAll('.ulna')).toHaveLength(1);
    expect(container.querySelectorAll('.joint')).toHaveLength(3 + 4 * 4);
    expect(screen.getByRole('img', { name: 'Right hand, bar 1' })).toBeTruthy();
    expect(screen.getByText('Right hand, bar 1').tagName).toBe('FIGCAPTION');
    expect(container.querySelectorAll('.key-pressed')).toHaveLength(3);
    expect(container.querySelectorAll('.crack')).toHaveLength(0);
    // Relaxed: no tint and a slack web.
    expect(container.querySelectorAll('.bone-strain, .bone-unreachable')).toHaveLength(0);
    expect(container.querySelector('.web')!.getAttribute('class')).toBe('web web-comfortable');
  });

  it('keeps the same scale on both axes, so a centimetre on the hand is a centimetre on the keys', () => {
    const view = fitView({ x: 0, y: 4.5, width: 33, height: 25 }, { width: 480, height: 296 });
    expect(view.width * view.pxPerCm).toBeCloseTo(480, 6);
    expect(view.height * view.pxPerCm).toBeCloseTo(296, 6);
    expect(view.x).toBeLessThanOrEqual(0);
    expect(view.x + view.width).toBeGreaterThanOrEqual(33);
    expect(view.y).toBeCloseTo(4.5, 6);
  });

  it('cracks and shows the missing distance for a chord out of reach', () => {
    const { container } = hand([61, 64, 68, 77]);
    expect(container.querySelectorAll('.crack').length).toBeGreaterThan(0);
    expect(container.querySelector('.gap-label')!.textContent).toBe(`${formatCm(shortfallCm([61, 64, 68, 77], reach))} cm short`);
    // The stretched metacarpals, the thumb's and the little finger's, crack and turn red; the rest of the hand is amber.
    expect(container.querySelectorAll('.bone.bone-unreachable')).toHaveLength(2);
    expect(container.querySelectorAll('.bone.bone-strain')).toHaveLength(17);
    expect(container.querySelector('.web')!.getAttribute('class')).toContain('web-unreachable');
    // C#4 and E4 are both beyond the thumb side of an 18 cm hand anchored on F5.
    expect(container.querySelectorAll('.key-missed')).toHaveLength(2);
  });

  it('shows a strained chord in amber, without cracks', () => {
    const { container } = hand([60, 72]);
    expect(container.querySelector('figure')!.className).toContain('tone-strain');
    expect(container.querySelectorAll('.bone.bone-strain')).toHaveLength(19);
    expect(container.querySelector('.web')!.getAttribute('class')).toContain('web-strain');
    expect(container.querySelectorAll('.crack')).toHaveLength(0);
  });

  it('relaxes for a rolled chord', () => {
    const { container } = hand([61, 64, 68, 77], true);
    expect(container.querySelectorAll('.crack')).toHaveLength(0);
    expect(container.querySelector('.gap-label')).toBeNull();
    expect(container.querySelector('.roll-sign')).not.toBeNull();
  });
});
