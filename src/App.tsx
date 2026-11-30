import { useCallback, useEffect, useReducer, useRef } from 'react';
import { DEFAULT_PROFILE } from './components/HandInput.tsx';
import { appReducer, initialState } from './views/appState.ts';
import { DEFAULT_SAMPLE } from './views/samples.ts';
import { useScoreLoader } from './views/useScoreLoader.ts';
import XrayView from './views/XrayView.tsx';

/**
 * Holds the app state and opens the Brahms waltz Op. 39 No. 15 on first load at 20.1 cm,
 * the average span of women in the study, so a visitor sees chords that are
 * too wide and the hand that cannot reach them without doing anything. One
 * screen, no routing. No analytics or tracking scripts.
 */
export default function App() {
  const [state, dispatch] = useReducer(appReducer, DEFAULT_PROFILE, initialState);
  const profile = useRef(state.profile);
  profile.current = state.profile;
  const getProfile = useCallback(() => profile.current, []);
  const { loadSample, openFile } = useScoreLoader(dispatch, getProfile);

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void loadSample(DEFAULT_SAMPLE);
  }, [loadSample]);

  return <XrayView state={state} dispatch={dispatch} onPickSample={s => void loadSample(s)} onOpenFile={f => void openFile(f)} />;
}
