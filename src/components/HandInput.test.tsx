// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import HandInput, { keyboardName, MAX_SPAN_CM, MIN_SPAN_CM, validateSpan } from './HandInput.tsx';

afterEach(cleanup);

const spanInput = () => screen.getByLabelText(/your span/i) as HTMLInputElement;

describe('HandInput', () => {
  it('starts at 20.1 cm, the average span of women in the study, on a conventional keyboard', () => {
    render(<HandInput onChange={() => {}} />);
    expect(spanInput().value).toBe('20.1');
    expect(screen.getByRole('button', { name: 'Average woman, 20.1 cm' }).getAttribute('aria-pressed')).toBe('true');
    expect((screen.getByLabelText(/conventional/i) as HTMLInputElement).checked).toBe(true);
  });

  it('sets the span from the presets and cites the study beside them', () => {
    const onChange = vi.fn();
    render(<HandInput onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Average man, 22.6 cm' }));
    expect(spanInput().value).toBe('22.6');
    expect(onChange).toHaveBeenLastCalledWith({ span15Cm: 22.6, keyboard: 'conventional' });
    expect(screen.getByRole('button', { name: 'Average man, 22.6 cm' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Average woman, 20.1 cm' }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Average woman, 20.1 cm' }));
    expect(onChange).toHaveBeenLastCalledWith({ span15Cm: 20.1, keyboard: 'conventional' });
    expect(screen.getByText(/Averages of 473 adult pianists/).textContent).toMatch(/Boyle, Boyle & Booker, 2015/);
  });

  it('reports a valid span as it is typed', () => {
    const onChange = vi.fn();
    render(<HandInput onChange={onChange} />);
    fireEvent.change(spanInput(), { target: { value: '19.4' } });
    expect(onChange).toHaveBeenLastCalledWith({ span15Cm: 19.4, keyboard: 'conventional' });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows a message and reports nothing for a span out of range', () => {
    const onChange = vi.fn();
    render(<HandInput onChange={onChange} />);
    fireEvent.change(spanInput(), { target: { value: '35' } });
    expect(screen.getByRole('alert').textContent).toMatch(/between 10\.0 and 30\.0 cm/);
    expect(spanInput().getAttribute('aria-invalid')).toBe('true');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reports the keyboard size with the last valid span', () => {
    const onChange = vi.fn();
    render(<HandInput onChange={onChange} />);
    fireEvent.change(spanInput(), { target: { value: '17.2' } });
    fireEvent.change(spanInput(), { target: { value: '' } });
    fireEvent.click(screen.getByLabelText(/DS5\.5/));
    expect(onChange).toHaveBeenLastCalledWith({ span15Cm: 17.2, keyboard: 'DS5.5' });
  });

  it('describes every keyboard size and cites the source beside the thresholds', () => {
    render(<HandInput onChange={() => {}} />);
    expect(screen.getByText(/one octave is 16\.5 cm/i)).toBeTruthy();
    expect(screen.getByText(/15\/16 as wide/i)).toBeTruthy();
    expect(screen.getByText(/7\/8 as wide/i)).toBeTruthy();
    const thresholds = screen.getByText(/a tenth 21\.6 cm/);
    expect(thresholds.textContent).toMatch(/Boyle, Boyle & Booker, 2015/);
  });

  it('labels the drawing of how to measure', () => {
    render(<HandInput onChange={() => {}} />);
    expect(screen.getByRole('img', { name: /thumb to the tip of the little finger/i })).toBeTruthy();
  });
});

describe('Property 12 — input validation', () => {
  const outOfRange = fc.oneof(
    fc.double({ min: -1000, max: MIN_SPAN_CM, maxExcluded: true, noNaN: true }),
    fc.double({ min: MAX_SPAN_CM, max: 1000, minExcluded: true, noNaN: true }),
  );

  // Feature: score-xray, Property 12: Input validation covers all out-of-range spans
  it('every span outside 10.0–30.0 cm is rejected with a message', () => {
    const onChange = vi.fn();
    render(<HandInput onChange={onChange} />);
    fc.assert(
      fc.property(outOfRange, value => {
        // A value that rounds into the range is accepted by the number input, so test the exact text.
        fireEvent.change(spanInput(), { target: { value: String(value) } });
        expect(validateSpan(String(value)).ok).toBe(false);
        expect(screen.getByRole('alert')).toBeTruthy();
        expect(onChange).not.toHaveBeenCalled();
      }),
      { numRuns: 300 },
    );
  });

  // Feature: score-xray, Property 12: Input validation covers all out-of-range spans
  it('every span inside the range is accepted', () => {
    fc.assert(
      fc.property(fc.double({ min: MIN_SPAN_CM, max: MAX_SPAN_CM, noNaN: true }), value => {
        const result = validateSpan(String(value));
        expect(result.ok).toBe(true);
      }),
      { numRuns: 300 },
    );
  });
});

describe('keyboardName', () => {
  it('names the keyboard in a few words for the span line', () => {
    expect(keyboardName('conventional')).toBe('conventional keyboard');
    expect(keyboardName('DS6.0')).toBe('DS6.0 keyboard');
    expect(keyboardName('DS5.5')).toBe('DS5.5 keyboard');
  });
});
