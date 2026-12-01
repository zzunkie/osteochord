// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

  it('the average man\'s span finds nothing too wide: the six tenths are 0.25 cm or less past it, so they are a stretch', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    fireEvent.click(screen.getByRole('button', { name: 'Average man, 22.6 cm' }));
    expect(screen.getByRole('status').textContent).toBe('Every chord is within reach of your 22.6 cm span. 6 chords are a stretch.');
  });

  it('Stitch rewrites the chords that are too wide, with a summary, a change list and undo', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    fireEvent.click(screen.getByRole('button', { name: /^Stitch$/ }));
    // The summary is said once, in the status line under the toolbar.
    expect(screen.getAllByText('6 chords rewritten, melody and bass kept.')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toBe('6 chords rewritten, melody and bass kept.');
    // Nothing is left too wide or at full stretch, and the panel heading says so.
    expect(screen.getByRole('heading', { name: 'Every chord fits' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Still a stretch' })).toBeNull();
    expect(screen.getByText('After stitching, every chord fits your 20.1 cm span without a stretch.')).toBeTruthy();
    // Saving and printing are in the toolbar, next to the version switch, as soon as the stitched version appears.
    const save = screen.getByRole('group', { name: 'Save the stitched score' });
    expect(save.closest('.stage-head')).toBeTruthy();
    expect(within(save).getAllByRole('button').map(b => b.textContent)).toEqual(['Download MusicXML', 'Download MIDI', 'Print']);
    // The chord on screen is now the stitched one: the left hand leaves out the C4 the right hand also plays, so it fits.
    expect(screen.getByText(/^Left hand, bar 5, beat 3: .*Fits your 20\.1 cm span comfortably\./)).toBeTruthy();
    const undo = screen.getAllByRole('button', { name: /^Undo the change in bar/ });
    expect(undo).toHaveLength(6);
    fireEvent.click(undo[0]!);
    expect(screen.getAllByText(/1 change undone/)).toHaveLength(1);
    expect((screen.getByRole('button', { name: 'Download MIDI' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('names the held note in the problem list, and Stitch lets go of it for the pedal, in the change list and the hand caption', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    fireEvent.click(screen.getByRole('button', { name: /Raindrop/ }));
    await waitFor(() => screen.getByRole('heading', { name: /Raindrop|Op\. 28, No\. 15/ }));
    fireEvent.change(screen.getByLabelText(/^your span, thumb to little finger/i), { target: { value: '18' } });
    // Bar 3: the left hand holds A-flat 3 while it strikes B-flat 4. Neither chord is too wide alone.
    const list = screen.getByRole('heading', { name: /^Too wide/ }).parentElement!;
    expect(list.textContent).toContain('Bar 3, left handtoo wide, 1.3 cm short, while A♭3 is still held, 4 chords');
    fireEvent.click(screen.getByRole('button', { name: /^Stitch$/ }));
    const release = /^Release [A-G][♭♯]?\d on beat \d(\.\d+)? and hold it with the pedal\./;
    expect(screen.getAllByText(release).length).toBeGreaterThan(0);
    // The hand caption says it too, for the chord chosen in the list of changes.
    fireEvent.click(within(document.querySelector('.change-list')! as HTMLElement).getAllByRole('button', { name: /^Bar 3, left hand/ })[0]!);
    expect(screen.getByText(/^Left hand, bar 3, beat \d.*Release [A-G][♭♯]?\d on beat \d and hold it with the pedal\./)).toBeTruthy();
    // Playing the stitched version and saving still work with the release in the rewrite.
    expect((screen.getByRole('button', { name: 'Download MIDI' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('keeps stretches that remain after Stitch under the stretch heading', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    fireEvent.click(screen.getByRole('button', { name: /Raindrop/ }));
    await waitFor(() => screen.getByRole('heading', { name: /Raindrop|Op\. 28, No\. 15/ }));
    fireEvent.change(screen.getByLabelText(/^your span, thumb to little finger/i), { target: { value: '18' } });
    fireEvent.click(screen.getByRole('button', { name: /^Stitch$/ }));
    const heading = screen.getByRole('heading', { name: 'Still a stretch' });
    expect(heading.parentElement!.querySelectorAll('.problem').length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Every chord fits' })).toBeNull();
  });

  it('shows the span and keyboard at the top, and Change goes to the span field', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    const line = document.querySelector('.span-line')!;
    expect(line.textContent).toBe('20.1 cm, conventional keyboard · Change');
    fireEvent.click(screen.getByRole('radio', { name: /^DS6\.0/ }));
    expect(line.textContent).toBe('20.1 cm, DS6.0 keyboard · Change');
    fireEvent.click(within(line as HTMLElement).getByRole('button', { name: /^Change your span/ }));
    expect(document.activeElement).toBe(screen.getByLabelText(/^your span, thumb to little finger/i));
  });

  it('offers to open your own file next to the score title as well as in the score list', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    const buttons = screen.getAllByRole('button', { name: 'Open MusicXML or MIDI' });
    expect(buttons).toHaveLength(2);
    expect(buttons.filter(b => b.closest('.score-title'))).toHaveLength(1);
    // Either button opens the same kind of file chooser.
    for (const b of buttons) expect((b.previousElementSibling as HTMLInputElement).type).toBe('file');
  });

  it('writes note names with the flat and sharp signs', async () => {
    render(<App />);
    await waitFor(() => screen.getByRole('heading', { name: title }));
    expect(screen.getByText(/^Left hand, bar 5, beat 3: A♭2, E♭3, C4\./)).toBeTruthy();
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
