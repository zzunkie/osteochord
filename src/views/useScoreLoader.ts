import { useCallback, useRef, type Dispatch } from 'react';
import type { UserProfile } from '../engine/types.ts';
import { assessScore } from '../engine/xray.ts';
import { computeHandReach } from '../reach/reachModel.ts';
import { baseName, loadMusicXml, loadScoreBytes, type LoadedScore } from '../score/loadScore.ts';
import { defaultSelection, type AppAction } from './appState.ts';
import { sampleUrl, type Sample } from './samples.ts';

function firstChord(score: LoadedScore, profile: UserProfile): string | null {
  const reach = computeHandReach(profile.span15Cm, profile.keyboard);
  return defaultSelection(assessScore(score.parsed.moments, { right: reach, left: reach }, profile.keyboard));
}

/**
 * Opens built-in samples (fetched from this site by path) and files the person
 * chooses (read with the File API, never uploaded). A newer request wins over
 * one still loading.
 */
export function useScoreLoader(dispatch: Dispatch<AppAction>, profile: () => UserProfile) {
  const token = useRef(0);

  const done = useCallback(
    (mine: number, score: LoadedScore) => {
      if (mine !== token.current) return;
      dispatch({ type: 'load-done', score, selectedId: firstChord(score, profile()) });
    },
    [dispatch, profile],
  );

  const failed = useCallback(
    (mine: number, message: string) => {
      if (mine === token.current) dispatch({ type: 'load-failed', message });
    },
    [dispatch],
  );

  const loadSample = useCallback(
    async (sample: Sample) => {
      const mine = ++token.current;
      dispatch({ type: 'load-start', name: sample.title });
      let text: string;
      try {
        const response = await fetch(sampleUrl(sample, import.meta.env.BASE_URL));
        if (!response.ok) throw new Error(`the server answered ${response.status}`);
        text = await response.text();
      } catch (err) {
        const why = err instanceof Error ? err.message : String(err);
        failed(mine, `Could not fetch ${sample.file} (${why}). Press the piece again to retry, or choose another one.`);
        return;
      }
      try {
        done(mine, loadMusicXml(baseName(sample.file), text, 'builtin'));
      } catch (err) {
        failed(mine, `Could not read ${sample.file}. ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [dispatch, done, failed],
  );

  const openFile = useCallback(
    async (file: File) => {
      const mine = ++token.current;
      dispatch({ type: 'load-start', name: file.name });
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        done(mine, loadScoreBytes(file.name, bytes));
      } catch (err) {
        failed(mine, err instanceof Error ? err.message : String(err));
      }
    },
    [dispatch, done, failed],
  );

  return { loadSample, openFile };
}
