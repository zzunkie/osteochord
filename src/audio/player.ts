/**
 * Piano playback with Tone.js and the Salamander Grand Piano samples
 * (Alexander Holm, CC BY 3.0, see docs/sources/README.md).
 *
 * Views talk to the `PlayerAPI` interface, so tests and components can use the
 * fake in fakePlayer.ts instead of a real audio context.
 *
 * Tone.js is imported on demand. It is loaded when a score is set, and the
 * piano samples are fetched the first time `play()` is called. Everything is
 * served from this site (`samples/audio/salamander/` under the base path).
 */

import type * as ToneModule from 'tone';
import { performedNotes } from '../engine/performance.ts';
import { absoluteBeats, DEFAULT_BPM } from '../engine/timing.ts';
import type { Hand, MidiPitch, Moment, RewriteResult, ScoreTiming } from '../engine/types.ts';

// ---------------------------------------------------------------------------
// Interface
// ---------------------------------------------------------------------------

export interface PlayerAPI {
  /**
   * Load a score into the player. Must be called before `play()`. Bar lengths
   * and tempo come from `timing`; without it bars are 4/4 and the tempo is 80.
   * Give the `rewrite` the moments came from when they are a rewritten score:
   * rolled chords are then played from the bottom up and an early lowest note
   * before the beat (see engine/performance.ts).
   */
  setScore(moments: Moment[], timing?: ScoreTiming, rewrite?: RewriteResult): void;

  /**
   * Start playback from the beginning. Call it from a click or tap, because
   * browsers keep audio off until the person has touched the page. The promise
   * resolves once playback has started. It rejects with
   * `AudioContextSuspendedError` when the browser keeps audio off, and with an
   * `Error` when the piano sounds cannot be loaded.
   *
   * `onBeat` is called at each moment of the score, at the time it sounds.
   */
  play(onBeat?: (bar: number, beat: number) => void): Promise<void>;

  /** Stop playback and silence the notes that are still ringing. */
  stop(): void;

  /** True when the audio context is running and the piano sounds are loaded. */
  readonly isReady: boolean;
}

/** The browser kept the audio context suspended after `play()` asked it to start. */
export class AudioContextSuspendedError extends Error {
  constructor() {
    super('The browser has not allowed sound yet. Tap or click the page, then press play again.');
    this.name = 'AudioContextSuspendedError';
  }
}

// ---------------------------------------------------------------------------
// Schedule: when each note and beat sounds, in quarter notes
// ---------------------------------------------------------------------------

export type ScheduledNote = {
  /** Quarter notes from the start of the score. */
  beat: number;
  durationBeats: number;
  pitch: MidiPitch;
  hand: Hand;
};

export type ScheduledBeat = {
  /** Quarter notes from the start of the score. */
  beat: number;
  bar: number;
  /** Quarter notes from the start of the bar. */
  beatOffset: number;
};

export type PlaybackSchedule = {
  /** In order of onset. */
  notes: ScheduledNote[];
  /** One entry per moment, in order. */
  beats: ScheduledBeat[];
  /** Quarter notes from the start of the score to the end of the last note. */
  endBeat: number;
  bpm: number;
};

/**
 * Turns moments into positions in time. Pure; the player and its tests share it.
 *
 * With `rewrite` (the result the moments were made from), the notes are the
 * rewrite as it is played: a rolled chord from the bottom up, about 40 ms per
 * note, and an early lowest note a sixteenth before the beat. The `beats` the
 * screen follows stay on the written beats.
 */
export function schedulePlayback(moments: Moment[], timing?: ScoreTiming, rewrite?: RewriteResult): PlaybackSchedule {
  const at = absoluteBeats(moments, timing);
  const notes: ScheduledNote[] = [];
  const beats: ScheduledBeat[] = [];
  const seen = new Set<string>();

  moments.forEach((moment, i) => {
    const beat = at[i]!;
    const key = `${moment.bar}|${moment.beatOffset}`;
    if (!seen.has(key)) {
      seen.add(key);
      beats.push({ beat, bar: moment.bar, beatOffset: moment.beatOffset });
    }
    if (rewrite) return;
    for (const hand of ['right', 'left'] as const) {
      for (const note of moment[hand]?.notes ?? []) {
        notes.push({ beat, durationBeats: note.durationBeats, pitch: note.pitch, hand });
      }
    }
  });
  if (rewrite) {
    for (const n of performedNotes(rewrite, timing)) notes.push({ beat: n.beat, durationBeats: n.durationBeats, pitch: n.pitch, hand: n.hand });
  }

  notes.sort((a, b) => a.beat - b.beat || a.pitch - b.pitch);
  beats.sort((a, b) => a.beat - b.beat);
  const endBeat = notes.reduce((end, n) => Math.max(end, n.beat + n.durationBeats), 0);
  return { notes, beats, endBeat, bpm: timing?.bpm ?? DEFAULT_BPM };
}

// ---------------------------------------------------------------------------
// Salamander samples
// ---------------------------------------------------------------------------

/** Where the sample files are, relative to the folder the site is served from (`public/`). */
export const SALAMANDER_PATH = 'samples/audio/salamander/';

/** URL of the sample folder when the site is served from `base` (Vite's `import.meta.env.BASE_URL`). */
export function salamanderBaseUrl(base: string): string {
  return `${base.endsWith('/') ? base : `${base}/`}${SALAMANDER_PATH}`;
}

/**
 * The 30 samples Tone.js uses for its piano example: A, C, D# and F# in each
 * octave from 1 to 7, plus A0 and C8. Tone.js stretches them to the other keys.
 * Keys are note names, values are file names (D# is written Ds, F# is Fs).
 */
export const SALAMANDER_SAMPLES: Readonly<Record<string, string>> = (() => {
  const urls: Record<string, string> = { A0: 'A0.mp3', C8: 'C8.mp3' };
  for (let octave = 1; octave <= 7; octave += 1) {
    for (const [name, file] of [['C', 'C'], ['D#', 'Ds'], ['F#', 'Fs'], ['A', 'A']] as const) {
      urls[`${name}${octave}`] = `${file}${octave}.mp3`;
    }
  }
  return urls;
})();

// ---------------------------------------------------------------------------
// Tone.js player
// ---------------------------------------------------------------------------

type Tone = typeof ToneModule;

export type PlayerOptions = {
  /** Folder with the sample files. Default: the Salamander folder under `import.meta.env.BASE_URL`. */
  sampleBaseUrl?: string;
  /** How long `play()` waits for the browser to start audio. Default: 1500 ms. */
  resumeTimeoutMs?: number;
};

const VELOCITY = 0.7;
/** Seconds to let the last notes ring out before playback counts as finished. */
const RELEASE_SECONDS = 1;

const wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/**
 * A player that plays through Web Audio with Tone.js. Browser only.
 *
 * Playback runs on Tone's Transport, so `stop()` can cancel notes that have
 * not sounded yet.
 */
export function createPlayer(options: PlayerOptions = {}): PlayerAPI {
  const baseUrl = options.sampleBaseUrl ?? salamanderBaseUrl(import.meta.env.BASE_URL);
  const resumeTimeoutMs = options.resumeTimeoutMs ?? 1500;

  let schedule: PlaybackSchedule | null = null;
  let tone: Tone | null = null;
  let toneLoading: Promise<Tone> | null = null;
  let piano: ToneModule.Sampler | null = null;
  let pianoLoading: Promise<ToneModule.Sampler> | null = null;
  let parts: ToneModule.Part[] = [];
  /** Changes on every play() and stop(), so work that was started earlier can tell it is stale. */
  let session = 0;

  const loadTone = (): Promise<Tone> => {
    toneLoading ??= import('tone').then(
      module => (tone = module),
      error => {
        toneLoading = null;
        throw error;
      },
    );
    return toneLoading;
  };

  const loadPiano = (t: Tone): Promise<ToneModule.Sampler> => {
    pianoLoading ??= new Promise<ToneModule.Sampler>((resolve, reject) => {
      const sampler = new t.Sampler({
        urls: { ...SALAMANDER_SAMPLES },
        baseUrl,
        release: 1,
        onload: () => {
          piano = sampler;
          resolve(sampler);
        },
        onerror: () => reject(new Error('The piano sounds could not be loaded.')),
      }).toDestination();
    }).catch(error => {
      pianoLoading = null;
      throw error;
    });
    return pianoLoading;
  };

  const silence = (): void => {
    for (const part of parts) part.dispose();
    parts = [];
    if (tone) {
      const transport = tone.getTransport();
      transport.stop();
      transport.cancel(0);
    }
    piano?.releaseAll();
  };

  return {
    setScore(moments, timing, rewrite) {
      session += 1;
      silence();
      schedule = schedulePlayback(moments, timing, rewrite);
      // Start loading Tone now, so play() can ask for audio inside the click that called it.
      loadTone().catch(() => undefined);
    },

    async play(onBeat) {
      if (!schedule) throw new Error('setScore() must be called before play().');
      const current = schedule;
      session += 1;
      const mine = session;
      silence();

      // Browsers only start audio for code that runs from a click or tap, so ask
      // for it first and do not wait for anything else before doing so.
      const alreadyLoaded = tone;
      const asked = alreadyLoaded ? alreadyLoaded.start() : null;
      const t = alreadyLoaded ?? (await loadTone());
      await Promise.race([asked ?? t.start(), wait(resumeTimeoutMs)]);
      if (t.getContext().state !== 'running') throw new AudioContextSuspendedError();

      const sampler = await loadPiano(t);
      if (mine !== session) return; // stop() or another play() came first

      const secondsPerBeat = 60 / current.bpm;
      const transport = t.getTransport();
      transport.bpm.value = current.bpm;
      transport.position = 0;

      const notes = new t.Part<[number, ScheduledNote]>((time, note) => {
        const name = t.Frequency(note.pitch, 'midi').toNote();
        sampler.triggerAttackRelease(name, Math.max(0.05, note.durationBeats * secondsPerBeat), time, VELOCITY);
      }, current.notes.map(n => [n.beat * secondsPerBeat, n] as [number, ScheduledNote]));
      const ticks = new t.Part<[number, ScheduledBeat]>((time, beat) => {
        if (onBeat) t.getDraw().schedule(() => onBeat(beat.bar, beat.beatOffset), time);
      }, current.beats.map(b => [b.beat * secondsPerBeat, b] as [number, ScheduledBeat]));
      notes.start(0);
      ticks.start(0);
      parts = [notes, ticks];

      transport.scheduleOnce(() => {
        if (mine === session) silence();
      }, current.endBeat * secondsPerBeat + RELEASE_SECONDS);
      transport.start();
    },

    stop() {
      session += 1;
      silence();
    },

    get isReady() {
      return tone !== null && piano !== null && tone.getContext().state === 'running';
    },
  };
}
