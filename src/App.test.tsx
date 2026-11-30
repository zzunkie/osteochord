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
  it('opens the Rachmaninoff sample at 18.0 cm without any action, from this site only', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByRole('heading', { name: /Prelude in C-sharp minor/ })).toBeTruthy());
    expect(requested).toEqual(['/samples/rachmaninoff-op3-no2.xml']);
    expect((screen.getByLabelText(/your span/i) as HTMLInputElement).value).toBe('18.0');
    // The excerpt's widest chords are octaves (17.0 cm, Boyle et al. 2015), so at 18.0 cm they are a stretch.
    expect(screen.getByText(/Every chord is within reach of your 18\.0 cm span\. \d+ chords are a stretch\./)).toBeTruthy();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThan(0);
  });

  it('a narrower span finds chords too wide, and Stitch rewrites them with a summary and a change list', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: /Prelude in C-sharp minor/ }));
    fireEvent.change(screen.getByLabelText(/your span/i), { target: { value: '16.0' } });
    expect(screen.getByText(/chords are too wide for your 16\.0 cm span/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Stitch$/ }));
    expect(screen.getAllByText(/chords rewritten, melody and bass kept\./).length).toBeGreaterThan(0);
    const undo = screen.getAllByRole('button', { name: /^Undo the change in bar/ });
    expect(undo.length).toBeGreaterThan(0);
    fireEvent.click(undo[0]!);
    expect(screen.getAllByText(/1 change undone/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Download MIDI' }).getAttribute('aria-disabled')).toBe('false');
  });
});
