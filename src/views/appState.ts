/**
 * State of the one-screen app, as a reducer. Pure: no React, no browser APIs.
 *
 * What is kept: the span, the loaded score (its original moments stay for the
 * whole session, so undoing a change never re-reads the file), whether the
 * score has been stitched, which changes are undone, which version is shown,
 * and which chord is chosen. Everything else (reach limits, statuses, the
 * rewrite itself) is derived from these in the view.
 */

import type { Version } from './version.ts';
import type { Hand, UserProfile } from '../engine/types.ts';
import type { AssessedChord } from '../engine/xray.ts';
import type { LoadedScore } from '../score/loadScore.ts';

export type AppState = {
  profile: UserProfile;
  score: LoadedScore | null;
  /** Name of the score being opened, while it loads. */
  loading: string | null;
  /** Why the last score could not be opened. The score before it stays. */
  loadError: string | null;
  /** Why the score could not be drawn. */
  renderError: string | null;
  /** Stitch has been pressed for this score. The rewrite follows span changes. */
  stitched: boolean;
  /** Chord ids whose change the person undid. */
  undone: ReadonlySet<string>;
  /** The version the score and the hand show. */
  view: Version;
  selectedId: string | null;
  /**
   * The hand the person chose to look at with the Right hand / Left hand
   * buttons, at the selected chord's bar and beat. Null shows the hand the
   * selection implies: the chord's own hand, or the hand that takes the notes
   * when the chord hands notes off.
   */
  shownHand: Hand | null;
};

export type AppAction =
  | { type: 'profile'; profile: UserProfile }
  | { type: 'load-start'; name: string }
  | { type: 'load-done'; score: LoadedScore; selectedId: string | null }
  | { type: 'load-failed'; message: string }
  | { type: 'render-failed'; message: string }
  | { type: 'stitch' }
  | { type: 'undo'; id: string }
  | { type: 'redo'; id: string }
  | { type: 'view'; view: Version }
  | { type: 'select'; id: string | null; hand?: Hand }
  | { type: 'show-hand'; hand: Hand };

export function initialState(profile: UserProfile): AppState {
  return {
    profile,
    score: null,
    loading: null,
    loadError: null,
    renderError: null,
    stitched: false,
    undone: new Set(),
    view: 'original',
    selectedId: null,
    shownHand: null,
  };
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'profile':
      // A new span gives a new rewrite, so earlier undos no longer apply to it.
      return { ...state, profile: action.profile, undone: state.undone.size > 0 ? new Set() : state.undone };
    case 'load-start':
      return { ...state, loading: action.name, loadError: null };
    case 'load-done':
      return {
        ...state,
        score: action.score,
        loading: null,
        loadError: null,
        renderError: null,
        stitched: false,
        undone: new Set(),
        view: 'original',
        selectedId: action.selectedId,
        shownHand: null,
      };
    case 'load-failed':
      return { ...state, loading: null, loadError: action.message };
    case 'render-failed':
      return { ...state, renderError: action.message };
    case 'stitch':
      return state.score ? { ...state, stitched: true, undone: new Set(), view: 'stitched', shownHand: null, renderError: null } : state;
    case 'undo': {
      if (state.undone.has(action.id)) return state;
      const undone = new Set(state.undone);
      undone.add(action.id);
      return { ...state, undone, selectedId: action.id, shownHand: null, renderError: null };
    }
    case 'redo': {
      if (!state.undone.has(action.id)) return state;
      const undone = new Set(state.undone);
      undone.delete(action.id);
      return { ...state, undone, selectedId: action.id, shownHand: null, renderError: null };
    }
    case 'view':
      return state.stitched || action.view === 'original' ? { ...state, view: action.view, shownHand: null, renderError: null } : state;
    case 'select': {
      // Choosing a chord shows the hand the chord implies, unless the caller names the hand.
      const shownHand = action.hand ?? null;
      return state.selectedId === action.id && state.shownHand === shownHand ? state : { ...state, selectedId: action.id, shownHand };
    }
    case 'show-hand':
      return state.shownHand === action.hand ? state : { ...state, shownHand: action.hand };
  }
}

/** The chord to show first: the one that misses by most, else the first stretch, else the first chord. */
export function defaultSelection(chords: AssessedChord[]): string | null {
  let best: AssessedChord | null = null;
  for (const c of chords) {
    if (c.status === 'unreachable' && (!best || best.status !== 'unreachable' || c.shortfallCm > best.shortfallCm)) best = c;
  }
  return best?.id ?? chords.find(c => c.status === 'strain')?.id ?? chords[0]?.id ?? null;
}
