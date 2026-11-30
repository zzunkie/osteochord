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
  const title = /Waltz in A-flat major, Op\. 39, No\. 15/;

  it('opens the Brahms waltz at 20.1 cm without any action, from this site only', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByRole('heading', { name: title })).toBeTruthy());
    expect(requested).toEqual(['/samples/brahms-op39-no15.xml']);
    expect((screen.getByLabelText(/^your span, thumb to little finger/i) as HTMLInputElement).value).toBe('20.1');
    // Six left-hand tenths on beat 3 of bars 5, 6, 7, 13, 14 and 15 are wider than 20.1 cm allows.
    expect(screen.getByRole('status').textContent).toBe('6 chords are too wide for your 20.1 cm span.');
    expect(screen.getByRole('heading', { name: 'Too wide (6)' })).toBeTruthy();
    // The chord that misses by most is chosen: A-flat 2, E-flat 3 and C4 in bar 5.
    expect(screen.getByText(/^Left hand, bar 5, beat 3: .*This chord is too wide\. Your span of 20\.1 cm is 2\.\d cm short\./)).toBeTruthy();
  });

  it('the average man\'s span still finds four chords too wide', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    fireEvent.click(screen.getByRole('button', { name: 'Average man, 22.6 cm' }));
    expect(screen.getByRole('status').textContent).toBe('4 chords are too wide for your 22.6 cm span and 2 are a stretch.');
  });

  it('Stitch rewrites the chords that are too wide, with a summary, a change list and undo', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    fireEvent.click(screen.getByRole('button', { name: /^Stitch$/ }));
    expect(screen.getAllByText('6 chords rewritten, melody and bass kept.').length).toBeGreaterThan(0);
    // The chord on screen is now the stitched one: the left hand leaves out the C4 the right hand also plays, so it fits.
    expect(screen.getByText(/^Left hand, bar 5, beat 3: .*Fits your 20\.1 cm span comfortably\./)).toBeTruthy();
    const undo = screen.getAllByRole('button', { name: /^Undo the change in bar/ });
    expect(undo).toHaveLength(6);
    fireEvent.click(undo[0]!);
    expect(screen.getAllByText(/1 change undone/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Download MIDI' }).getAttribute('aria-disabled')).toBe('false');
  });

  it('says that a MIDI file is split into hands by track, and a MusicXML file is not', async () => {
    const { container } = render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    expect(screen.queryByText(/MIDI files don’t say which hand plays a note/)).toBeNull();
    const bytes = readFileSync(resolve(root, 'docs/sources/brahms-op39-no15.mid'));
    const file = new File([new Uint8Array(bytes)], 'waltz.mid', { type: 'audio/midi' });
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole('heading', { name: 'waltz' })).toBeTruthy());
    expect(screen.getByText(/MIDI files don’t say which hand plays a note, so the first track is read as the right hand/)).toBeTruthy();
  });
});
