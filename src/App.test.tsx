// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App.tsx';

vi.mock('opensheetmusicdisplay', () => ({
  OpenSheetMusicDisplay: class {
    zoom = 1;
    GraphicSheet = { MeasureList: [] };
    load() { return Promise.resolve({}); }
    render() {}
    IsReadyToRender() { return true; }
  },
}));

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const requested: string[] = [];

beforeEach(() => {
  requested.length = 0;
  vi.stubGlobal('fetch', async (url: string) => {
    requested.push(url);
    const file = url.split('/').pop()!;
    return new Response(readFileSync(resolve(root, 'public/samples', file), 'utf8'));
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App', () => {
  const title = /Prelude in D-flat major, Op\. 28, No\. 15/;

  it('opens the Raindrop prelude at 20.1 cm without any action, from this site only', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByRole('heading', { name: title })).toBeTruthy());
    expect(requested).toEqual(['/samples/chopin-op28-no15.xml']);
    expect((screen.getByLabelText(/^your span, thumb to little finger/i) as HTMLInputElement).value).toBe('20.1');
    // Seven right-hand chords in bars 3, 4, 7 and 8 and the left-hand chord on bar 9, beat 4 are wider than 20.1 cm allows.
    expect(screen.getByRole('status').textContent).toBe('8 chords are too wide for your 20.1 cm span.');
    expect(screen.getByRole('heading', { name: 'Too wide (8)' })).toBeTruthy();
    // The chord that misses by most is chosen: C4, A-flat 4 and F5 in bar 4, 3.8 cm short.
    expect(screen.getByText(/^Right hand, bar 4, beat 1: .*This chord is too wide\. Your span of 20\.1 cm is 3\.8 cm short\./)).toBeTruthy();
  });

  it('the average man\'s span still finds five chords too wide', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    fireEvent.click(screen.getByRole('button', { name: 'Average man, 22.6 cm' }));
    expect(screen.getByRole('status').textContent).toBe('5 chords are too wide for your 22.6 cm span and 3 are a stretch.');
  });

  it('Stitch rewrites the chords that are too wide, with a summary, a change list and undo', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    fireEvent.click(screen.getByRole('button', { name: /^Stitch$/ }));
    expect(screen.getAllByText('8 chords rewritten, melody and bass kept.').length).toBeGreaterThan(0);
    // The chord on screen is now the stitched one: the left hand takes the C, so the right hand fits.
    expect(screen.getByText(/^Right hand, bar 4, beat 1: .*Fits your 20\.1 cm span comfortably\./)).toBeTruthy();
    const undo = screen.getAllByRole('button', { name: /^Undo the change in bar/ });
    expect(undo).toHaveLength(8);
    fireEvent.click(undo[0]!);
    expect(screen.getAllByText(/1 change undone/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Download MIDI' }).getAttribute('aria-disabled')).toBe('false');
  });
});
