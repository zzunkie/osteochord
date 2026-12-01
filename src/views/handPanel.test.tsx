// @vitest-environment jsdom
/**
 * The skeleton-hand panel for a hand-off: the Brahms Intermezzo Op. 118 No. 2
 * at 18.0 cm, where the left hand takes A3 so the right hand can keep holding D5.
 */
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App.tsx';

vi.mock('opensheetmusicdisplay', () => ({
  OpenSheetMusicDisplay: class {
    zoom = 1;
    GraphicSheet = { MeasureList: [] };
    load() { return Promise.resolve({}); }
    render() {}
    IsReadyToRender() { return true; }
  },
}));

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

beforeEach(() => {
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(resolve(root, 'public/samples', url.split('/').pop()!), 'utf8')));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const spanField = () => screen.getByLabelText(/^your span, thumb to little finger/i);
const caption = () => document.querySelector('.skeleton-caption')!.textContent!;
const handButton = (name: 'Right hand' | 'Left hand') => within(screen.getByRole('group', { name: 'Hand shown' })).getByRole('button', { name });
const changeRows = () => within(document.querySelector('.change-list') as HTMLElement).getAllByRole('button', { name: /^Bar \d+, right hand, beat/ });

async function openIntermezzo(span: string) {
  render(<App />);
  await waitFor(() => screen.getByRole('heading', { name: /Waltz in A-flat major/ }));
  fireEvent.click(screen.getByRole('button', { name: /Intermezzo in A major/ }));
  await waitFor(() => screen.getByRole('heading', { name: /Intermezzo/ }));
  fireEvent.change(spanField(), { target: { value: span } });
  fireEvent.click(screen.getByRole('button', { name: /^Stitch$/ }));
}

describe('the hand panel for a hand-off (Brahms Op. 118 No. 2 at 18.0 cm)', () => {
  it('shows the left hand with A3 for the change "Bar 1, right hand, beat 2", and says why', async () => {
    await openIntermezzo('18.0');
    const row = changeRows().find(b => b.textContent!.startsWith('Bar 1, right hand, beat 2L.H. takes A3'))!;
    expect(row).toBeTruthy();
    fireEvent.click(row);
    expect(caption()).toBe('Left hand, bar 1, beat 2: A3. The left hand takes A3, so the right hand can keep holding D5, the melody. Fits your 18.0 cm span comfortably.');
    expect(caption()).not.toMatch(/no notes here/);
    expect(handButton('Left hand').getAttribute('aria-pressed')).toBe('true');
    expect(row.closest('li')!.classList.contains('is-selected')).toBe(true);
    // The hand is drawn: the keyboard picture carries the same words.
    expect(screen.getByRole('img', { name: caption() })).toBeTruthy();
  });

  it('shows the right hand holding D5 when that button is pressed, at the same bar and beat', async () => {
    await openIntermezzo('18.0');
    fireEvent.click(changeRows().find(b => b.textContent!.startsWith('Bar 1, right hand, beat 2L.H.'))!);
    fireEvent.click(handButton('Right hand'));
    expect(caption()).toBe('Right hand, bar 1, beat 2: no new notes, still holding F♯4, D5. The left hand takes A3, so the right hand can keep holding D5, the melody.');
    expect(handButton('Right hand').getAttribute('aria-pressed')).toBe('true');
    // The change stays chosen in the list.
    expect(document.querySelector('.change.is-selected')!.textContent).toMatch(/^Bar 1, right hand, beat 2/);
  });

  it('keeps the bar and the beat when the hand is switched back and forth, and never jumps to the pickup', async () => {
    await openIntermezzo('18.0');
    fireEvent.click(changeRows().find(b => b.textContent!.startsWith('Bar 1, right hand, beat 2L.H.'))!);
    for (const name of ['Right hand', 'Left hand', 'Left hand', 'Right hand', 'Left hand'] as const) {
      fireEvent.click(handButton(name));
      expect(caption(), name).toMatch(/^(Right|Left) hand, bar 1, beat 2: /);
      expect(handButton(name).getAttribute('aria-pressed')).toBe('true');
    }
    expect(caption()).toMatch(/^Left hand, bar 1, beat 2: A3\./);
  });

  it('clicking the change again after looking at the other hand shows the hand that takes the notes again', async () => {
    await openIntermezzo('18.0');
    const row = changeRows().find(b => b.textContent!.startsWith('Bar 1, right hand, beat 2L.H.'))!;
    fireEvent.click(row);
    fireEvent.click(handButton('Right hand'));
    fireEvent.click(row);
    expect(caption()).toMatch(/^Left hand, bar 1, beat 2: A3\./);
  });

  it('is right for every hand-off row of the change list, at all four spans', async () => {
    await openIntermezzo('18.0');
    for (const span of ['15.0', '18.0', '20.1', '22.6']) {
      fireEvent.change(spanField(), { target: { value: span } });
      const rows = changeRows().filter(b => /L\.H\. takes/.test(b.textContent!));
      expect(rows.length, span).toBeGreaterThan(0);
      for (const row of rows) {
        const [, bar, beat] = /^Bar (\d+), right hand, beat ([\d.]+)/.exec(row.textContent!)!;
        fireEvent.click(row);
        expect(caption(), `${span} cm, bar ${bar}`).toMatch(new RegExp(`^Left hand, bar ${bar}, beat ${beat.replace('.', '\\.')}: .*The left hand takes .*so the right hand can keep holding D5, the melody\\.`));
        fireEvent.click(handButton('Right hand'));
        expect(caption(), `${span} cm, bar ${bar}`).toMatch(new RegExp(`^Right hand, bar ${bar}, beat ${beat.replace('.', '\\.')}: no new notes, still holding .*D5\\. The left hand takes `));
        fireEvent.click(handButton('Left hand'));
        expect(caption(), `${span} cm, bar ${bar}`).toMatch(new RegExp(`^Left hand, bar ${bar}, beat ${beat.replace('.', '\\.')}: `));
      }
    }
  });

  it('shows the written chord again for an undone change, in its own hand', async () => {
    await openIntermezzo('18.0');
    const row = changeRows().find(b => b.textContent!.startsWith('Bar 1, right hand, beat 2L.H.'))!;
    fireEvent.click(within(row.closest('li') as HTMLElement).getByRole('button', { name: /^Undo/ }));
    expect(caption()).toMatch(/^Right hand, bar 1, beat 2: A3, D5\. This chord is too wide while D5 is still held\./);
  });
});

describe('the pickup bar', () => {
  it('is written "pickup", not "bar 0", in the list of changes, the caption and the hand buttons', async () => {
    await openIntermezzo('15.0');
    const ui = () => document.body.textContent!;
    expect(ui()).not.toMatch(/\bbar 0\b/i);
    // The pickup bar of the Intermezzo has no change, and switching hands never lands there.
    fireEvent.click(changeRows().find(b => b.textContent!.startsWith('Bar 1, right hand, beat 2L.H.'))!);
    fireEvent.click(handButton('Left hand'));
    expect(caption()).toMatch(/^Left hand, bar 1, beat 2: /);
    expect(ui()).not.toMatch(/\bbar 0\b/i);
  });

  it('is named in the problem list and the caption for a pickup that is numbered 1 (Rachmaninoff)', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: /Waltz in A-flat major/ }));
    fireEvent.click(screen.getByRole('button', { name: /Prelude in C-sharp minor/ }));
    await waitFor(() => screen.getByRole('heading', { name: /C-sharp minor|Op\. 3/ }));
    fireEvent.change(spanField(), { target: { value: '15.0' } });
    const item = screen.getByRole('button', { name: /^Pickup, left hand/ });
    fireEvent.click(item);
    expect(caption()).toMatch(/^Left hand, pickup, beat \d/);
    fireEvent.click(handButton('Right hand'));
    expect(caption()).toMatch(/^Right hand, pickup, beat \d/);
  });
});
