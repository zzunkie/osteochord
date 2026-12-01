import { describe, it, expect } from 'vitest';
import type { AssessedChord } from '../engine/xray.ts';
import type { LoadedScore } from '../score/loadScore.ts';
import { appReducer, defaultSelection, initialState } from './appState.ts';

const score = { file: { name: 's', source: 'builtin' }, parsed: { moments: [], singleStaffWarning: false, timing: { bars: [], bpm: 80 }, handsFrom: 'voice' }, title: 's', composer: null, spelling: 'sharps' } as LoadedScore;
const start = initialState({ span15Cm: 18, keyboard: 'conventional' });

describe('appReducer', () => {
  it('loads a score as not stitched, showing the original', () => {
    const s = appReducer(appReducer(start, { type: 'load-start', name: 's' }), { type: 'load-done', score, selectedId: '1:0:right' });
    expect(s).toMatchObject({ score, loading: null, stitched: false, view: 'original', selectedId: '1:0:right' });
  });

  it('keeps the old score when a new one fails to load', () => {
    const loaded = appReducer(start, { type: 'load-done', score, selectedId: null });
    const s = appReducer(appReducer(loaded, { type: 'load-start', name: 'x' }), { type: 'load-failed', message: 'bad' });
    expect(s.score).toBe(score);
    expect(s.loadError).toBe('bad');
  });

  it('stitches, undoes and redoes single changes, and shows the stitched version', () => {
    let s = appReducer(start, { type: 'stitch' });
    expect(s.stitched).toBe(false); // nothing to stitch without a score
    s = appReducer(appReducer(start, { type: 'load-done', score, selectedId: null }), { type: 'stitch' });
    expect(s).toMatchObject({ stitched: true, view: 'stitched' });
    s = appReducer(s, { type: 'undo', id: 'a' });
    expect([...s.undone]).toEqual(['a']);
    expect(s.selectedId).toBe('a');
    s = appReducer(s, { type: 'redo', id: 'a' });
    expect(s.undone.size).toBe(0);
  });

  it('a new span clears undos and keeps the score and the stitch', () => {
    let s = appReducer(appReducer(start, { type: 'load-done', score, selectedId: null }), { type: 'stitch' });
    s = appReducer(s, { type: 'undo', id: 'a' });
    s = appReducer(s, { type: 'profile', profile: { span15Cm: 20, keyboard: 'DS6.0' } });
    expect(s).toMatchObject({ score, stitched: true, profile: { span15Cm: 20, keyboard: 'DS6.0' } });
    expect(s.undone.size).toBe(0);
  });

  it('cannot show the stitched version before stitching', () => {
    expect(appReducer(start, { type: 'view', view: 'stitched' }).view).toBe('original');
  });
});

describe('the hand shown at the selected beat', () => {
  const loaded = appReducer(start, { type: 'load-done', score, selectedId: '1:1:right' });

  it('starts as the hand the selection implies (null) and is set by the hand buttons without moving the selection', () => {
    expect(loaded.shownHand).toBeNull();
    const left = appReducer(loaded, { type: 'show-hand', hand: 'left' });
    expect(left).toMatchObject({ selectedId: '1:1:right', shownHand: 'left' });
    expect(appReducer(left, { type: 'show-hand', hand: 'left' })).toBe(left);
  });

  it('is cleared by choosing a chord, unless the caller names the hand (playback follows the hand it is on)', () => {
    const left = appReducer(loaded, { type: 'show-hand', hand: 'left' });
    expect(appReducer(left, { type: 'select', id: '1:1:right' })).toMatchObject({ selectedId: '1:1:right', shownHand: null });
    expect(appReducer(left, { type: 'select', id: '2:0:right', hand: 'left' })).toMatchObject({ selectedId: '2:0:right', shownHand: 'left' });
    expect(appReducer(loaded, { type: 'select', id: '1:1:right' })).toBe(loaded);
  });

  it('is cleared when the version changes, a chord is stitched again or undone, and when a score opens', () => {
    const stitchedState = appReducer(appReducer(start, { type: 'load-done', score, selectedId: '1:1:right' }), { type: 'stitch' });
    const left = appReducer(stitchedState, { type: 'show-hand', hand: 'left' });
    expect(appReducer(left, { type: 'view', view: 'original' }).shownHand).toBeNull();
    expect(appReducer(left, { type: 'undo', id: '1:1:right' }).shownHand).toBeNull();
    expect(appReducer(appReducer(left, { type: 'undo', id: 'a' }), { type: 'redo', id: 'a' }).shownHand).toBeNull();
    expect(appReducer(left, { type: 'load-done', score, selectedId: null }).shownHand).toBeNull();
  });
});

describe('defaultSelection', () => {
  const c = (id: string, status: AssessedChord['status'], shortfallCm = 0): AssessedChord => ({ id, bar: 1, beatOffset: 0, hand: 'right', status, shortfallCm, rolled: false });
  it('prefers the chord that misses by most, then a stretch, then the first chord', () => {
    expect(defaultSelection([c('a', 'strain'), c('b', 'unreachable', 1), c('d', 'unreachable', 2)])).toBe('d');
    expect(defaultSelection([c('a', 'comfortable'), c('b', 'strain')])).toBe('b');
    expect(defaultSelection([c('a', 'comfortable')])).toBe('a');
    expect(defaultSelection([])).toBeNull();
  });
});
