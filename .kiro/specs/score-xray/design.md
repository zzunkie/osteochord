# Design Document — score-xray

## Overview

The score-xray feature is the complete user-facing product: it wires the existing
pure-TypeScript reach model and rewrite engine to a React UI, an OSMD score
renderer, a Web Audio player, and MusicXML / MIDI I/O. A pianist enters their
hand span, opens a score, sees every unreachable chord highlighted, presses one
button to stitch the score back together, compares the two versions by ear, and
downloads the rewritten file.

All processing happens in the browser. No user data leaves the device.

---

## Architecture

### Module dependency graph

```
         ┌─────────────────────────────────────┐
         │            src/reach/               │
         │  geometry.ts   reachModel.ts        │
         └───────────────┬─────────────────────┘
                         │  (pure functions)
         ┌───────────────▼─────────────────────┐
         │            src/engine/              │
         │  types.ts   rewriter.ts             │
         └───────────────┬─────────────────────┘
                         │
         ┌───────────────▼────────────────────────────┐
         │  src/score/              src/audio/         │
         │  musicXmlParser.ts       player.ts          │
         │  midiParser.ts                              │
         │  exporter.ts                                │
         └───────────────┬────────────────────────────┘
                         │
         ┌───────────────▼─────────────────────────────────────┐
         │                  src/components/                     │
         │  HandInput  ScorePicker  ScoreViewer  SkeletonHand   │
         │  ProblemList  StitchOverlay  ChangeList              │
         │  ExportControls  SourcesDialog  (handPose.ts: pure)  │
         └───────────────┬─────────────────────────────────────┘
                         │
         ┌───────────────▼─────────────────────────────────────┐
         │                    src/views/                        │
         │  XrayView (the one screen), appState.ts (reducer),   │
         │  useScoreLoader, usePlayback                         │
         └───────────────┬─────────────────────────────────────┘
                         │
                    src/App.tsx
```

Arrows point from depender to dependency. The key constraint: `src/reach/` and
`src/engine/` have no imports from React, OSMD, browser APIs, or anything in
`src/score/` or `src/audio/`. They are pure TypeScript modules testable in Node.

### State management

The main flow is one screen with no routing. `App.tsx` holds one reducer
(`src/views/appState.ts`, pure and tested in Node) and passes state and
dispatch to `XrayView`. With a single view there is no context object.

```
AppState
  ├─ profile: UserProfile             // default 20.1 cm (study's average for women), conventional
  ├─ score: LoadedScore | null        // file, parsed original moments, timing, title, spelling
  ├─ loading / loadError / renderError
  ├─ stitched: boolean                // Stitch has been pressed for this score
  ├─ undone: Set<string>              // "bar:beatOffset:hand" ids of undone changes
  ├─ view: 'original' | 'stitched'    // version shown and played
  └─ selectedId: string | null        // chord the hand shows
```

The rewrite itself is not stored. Reach limits, statuses, the rewrite (run
again when the span or keyboard changes after Stitch), the undone version, the
problem bars and the summary are derived with `useMemo` from the state above.
The original moments stay in `score` for the whole session, so undo never
re-parses the file. A span change clears the undos, because the new rewrite's
changes are not the old ones.

### End-to-end data flow

```
Page opens
  → App fetches /samples/chopin-op28-no15.xml → loadMusicXml → AppState.score
  → the chord that misses by most (else the first stretch) is selected

Span or keyboard changes (HandInput.onChange, every valid keystroke)
  → computeHandReach for both hands
  → assessScore(moments)  → AssessedChord[] (status, shortfall)
  → ScoreViewer paints noteheads, ProblemList, SkeletonHand update at once

Score opened (sample, or a file via the File API: .xml .musicxml .mxl .mid .midi)
  → loadScoreBytes → parseMusicXml / parseMidiScore → AppState.score

"Stitch"
  → rewriteScore(moments, rightReach, leftReach, keyboard)
  → withUndone(result, undone)          → effective rewrite
  → resolveMoments / assessRewrite      → stitched moments and statuses
  → exportMusicXml(effective, xml, { directions: false }) → the score OSMD draws
  → changedChords → stitch marks and the change list; summarizeRewrite → summary

Undo / Stitch again on one change → undone set changes → everything above re-derives

Download → exportMusicXml(effective, xml) / exportMidi(effective, timing) → Blob → download
```

---

## Components and Interfaces

### Additional data types

```typescript
// ChordOverlay is passed from XrayView to ScoreViewer so the viewer
// knows which chords to colour without containing any reach logic.
type ChordOverlay = {
  bar: number;
  beatOffset: number;
  hand: Hand;
  status: ReachStatus;
};

// UserProfile is emitted by HandInput and stored in AppState.
type UserProfile = {
  span15Cm: number;
  keyboard: KeyboardSize;
};

// ScoreFile wraps a loaded score regardless of its source or format.
type ScoreFile = {
  name: string;
  source: 'builtin' | 'upload';
  xmlString?: string;      // present for MusicXML files
  midiBuffer?: ArrayBuffer; // present for MIDI files
};
```

### `src/score/musicXmlParser.ts`

```typescript
export type ParseResult = {
  moments: Moment[];
  singleStaffWarning: boolean;
  timing: ScoreTiming;
};

export function parseMusicXml(xml: string): ParseResult;
```

**Design:**

1. Parse the text with `DOMParser` and read the notes with the shared reader in
   `musicXmlModel.ts`. OSMD is not used here: the exporter must find the same
   `<note>` elements again, and OSMD cannot be loaded in Node tests. OSMD stays
   the renderer in `ScoreViewer`.
2. Each measure is walked with a time cursor that `<backup>` and `<forward>`
   move, so several voices per staff line up. A `<chord/>` note starts where
   the note before it started. Grace notes are skipped. A tied chain is one
   note at its first onset with the total duration. The length of a bar is
   what its voices fill, so a pickup measure is short.
3. `Moment.bar` is the printed measure number (a pickup may be 0 or 1).
4. If the document has 2 staves, each note goes to the hand of its voice's home
   staff (staff 1 → `right`, staff 2 → `left`). The home staff is where the
   voice has most of its notes and rests, the staff it starts on when tied. A
   cross-staff note keeps its voice and so its hand; its printed `<staff>` is
   kept for drawing and export. A voice number that sounds on both staves at
   overlapping times in a bar is two lines, and is read per staff.
5. If it has 1 staff, split at MIDI 60 (C4): pitch ≥ 60 → `right`, pitch < 60 →
   `left`; set `singleStaffWarning = true`.
6. Group simultaneous notes (same bar + beatOffset) into `Chord` objects, one
   per hand per moment.
7. `timing` lists each bar's length and the tempo (first `<sound tempo>`, else 80).

Error path: throws a `ParseError` (custom subclass of `Error`) with a message
naming the problem. Caller catches and surfaces in the UI. Scores with more
than one part or more than two staves are rejected with a message.

### `src/score/midiParser.ts`

```typescript
export function parseMidi(buffer: ArrayBuffer): Moment[];
export function parseMidiScore(buffer: ArrayBuffer): ParseResult;  // + timing, warning
```

**Design:**

Uses `@tonejs/midi`. Construct a `Midi` object from the buffer. Each MIDI
track with notes maps to a hand: track 0 → right, track 1 → left. If only one
track is present (or more than two), split at MIDI 60 as above. Tracks named
"Right hand" / "Left hand", which `exportMidi` writes, are assigned by name.

Convert `@tonejs/midi` note objects: `pitch = note.midi`, `durationBeats =
note.durationTicks / ppq`. Group notes that start at the same tick (within a
tolerance of ±1 tick) into a `Chord`. Collect chords into `Moment[]` sorted by
bar then beatOffset.

Quantisation: bar boundaries are computed from the time-signature events in the
MIDI header. If none are present, 4/4 is assumed.

### `src/score/exporter.ts`

```typescript
export function exportMusicXml(
  result: RewriteResult,
  originalXml: string,
): string;

export function exportMidi(result: RewriteResult): ArrayBuffer;
```

**MusicXML export design:**

The exporter patches the original document. It reads `originalXml` with the same
reader as the parser (`musicXmlModel.ts`), so it finds each `<note>` by bar,
beat offset and hand, then applies each recorded `RewriteMove` in order:
- `hand-off`: move the note into a new voice, used only for notes handed to
  that hand, on the other hand's staff. The copy is written before the chord
  it left, followed by a `<backup>` of its length; the original leaves its
  chord, or becomes an unprinted rest when it was alone. In a one-staff score
  the note stays.
- `drop-double`, `omit`: remove the `<note>`. If it led a chord, the next chord
  note takes over. If it is alone at its place in a voice, it becomes a rest of
  the same length so the voice keeps its timing.
- `octave-shift`: update `<octave>` in `<pitch>`.
- `roll`: add `<arpeggiate/>` inside `<notations>` of each note left in the chord.

A tied note is edited along its whole tie. Each rewritten chord also gets one
`<direction><words>` before it with a short label per move ("roll", "L.H.
takes E4", "G#4 octave up", "omit Ab2"; `moveLabel` in
`src/engine/describe.ts`, spelled for the key signature). The full reasons stay
in the app. `exportMusicXml(result, xml, { directions: false })` leaves the
directions out; the app uses it for the stitched score it draws. Everything else in the file is
left as it was. The patched DOM is serialised with `XMLSerializer`; Chrome's
serializer writes the XML declaration and jsdom's does not, so it is removed
and written once. A rewrite
with no moves returns the original text. A rewrite that does not belong to the
score throws `ExportError`.

**MIDI export design:**

```typescript
export function exportMidi(result: RewriteResult, timing?: ScoreTiming): ArrayBuffer;
```

Construct a new `Midi` object from scratch. Resolve the rewrite with
`resolveMoments` (this puts handed-off notes in the receiving hand), emit the
right-hand notes to track 0 and the left-hand notes to track 1 using the
`durationBeats` values unchanged, write the tempo and one time-signature event
per change of bar length, and serialise with `toArray()` → `ArrayBuffer`. A
pitch that is struck again while it still sounds in the same hand is cut short
at the new onset, because a MIDI track cannot hold one pitch twice at once.

### `src/audio/player.ts`

```typescript
export interface PlayerAPI {
  /** Load a score. Must be called before play(). */
  setScore(moments: Moment[], timing?: ScoreTiming): void;

  /** Start playback from the beginning. Resolves once playback has started. */
  play(onBeat?: (bar: number, beat: number) => void): Promise<void>;

  /** Stop playback. */
  stop(): void;

  /** True when the AudioContext is running and the piano sounds are loaded. */
  readonly isReady: boolean;
}

export function createPlayer(options?: PlayerOptions): PlayerAPI;
export function schedulePlayback(moments: Moment[], timing?: ScoreTiming): PlaybackSchedule;
export class AudioContextSuspendedError extends Error {}
```

**Design:**

Views use the `PlayerAPI` interface. `src/audio/fakePlayer.ts` has
`createFakePlayer()` (no sound, moved by hand with `advance()`) for tests.

The real player uses Tone.js with the Salamander Grand Piano samples (CC BY 3.0,
credit in `docs/sources/README.md`). The 30 MP3 files are served from
`/samples/audio/salamander/`. Tone.js is imported on demand when a score is set,
and `Tone.Sampler` fetches the samples on the first `play()`.

`schedulePlayback` turns moments into positions in quarter notes (pure, tested
in Node). The player puts them on Tone's Transport as `Part`s, so `stop()` can
cancel notes that have not sounded. `onBeat` is fired through `Tone.Draw` at the
time each moment sounds, which keeps the UI cursor in step.

`play()` must run inside the click that asked for it: it calls `Tone.start()`
before it waits for anything else. If the context is still suspended after that,
`play()` rejects with `AudioContextSuspendedError`.

### Screen layout

One screen, dark X-ray lightbox (near-black blue, bones and keys in a cool
off-white glow, red `#ff4b4b` for too wide, amber `#ffb224` for a stretch).

- **Left:** `HandInput` (span in cm, how to measure, a small drawing of the
  thumb-to-little-finger span, keyboard size, thresholds with the citation),
  `ScorePicker` (three samples, "Open MusicXML or MIDI").
- **Centre:** score title, Stitch (one primary button; after it runs, an
  Original / Stitched toggle), Play original / Play stitched / Play both /
  Stop, a status line ("3 chords are too wide for your 18.0 cm span…", then
  "3 chords rewritten, melody and bass kept."), a key, the score, and below it
  the skeleton hand over a keyboard with a Right hand / Left hand toggle.
- **Right:** the problem list, the change list after Stitch, and the
  download and print buttons.
- **Header:** "Sources" opens a dialog with the hand-span study, the Mutopia
  sources and licenses and the piano-sound credit.
- Under 1100 px wide the score and hand come first and the two panels sit
  below; under 700 px everything is one column.

### Pure helpers for the screen

- `src/engine/xray.ts`: `chordId`, `assessScore` (status and shortfall for
  every chord), `withUndone`, `changedChords`, `assessRewrite` (statuses of
  the stitched version; a chord the rewrite rolls and that is still too wide
  is marked `rolled`, not a problem), `summarizeRewrite` (chords changed, notes
  left out, melody and bass kept).
- `src/engine/describe.ts`: note names, `moveReason` (one sentence per move
  for the app) and `moveLabel` (a few words for the score).
- `src/reach/reachModel.ts`: `maxCenterToCenterCm`, `shortfallCm`,
  `stretchFraction`, `intervalSpansCm`, all derived from the calibrated
  formula, no new numbers.
- `src/score/loadScore.ts`: file types, `.mxl` unpacking with `fflate`,
  title / composer / key from the header.

### `src/components/HandInput.tsx`

```typescript
type HandInputProps = {
  onChange: (profile: UserProfile) => void;  // every valid change
  initialProfile?: UserProfile;              // default 18.0 cm, conventional
};
```

Numeric input `[10.0, 30.0]`, `step="0.1"`; outside the range an inline
message (`role="alert"`) and no `onChange` (pure rule: `validateSpan`). Radio
group for keyboard size with a description of each. A one-line guide and a
labelled drawing of the 1-5 span. The octave / ninth / tenth spans for the
chosen keyboard with the Boyle, Boyle & Booker 2015 citation. Does not call
`computeHandReach`.

### `src/components/ScoreViewer.tsx`

```typescript
type ScoreViewerProps = {
  xmlString: string | null;      // null for MIDI: a piano roll is drawn
  moments: Moment[];
  timing?: ScoreTiming;
  barOrder: number[];            // measure i of the drawing is barOrder[i]
  singleStaff: boolean;
  overlays: AssessedChord[];
  selectedId: string | null;
  playingIds: ReadonlySet<string>;
  stitches: StitchAnnotation[];
  spelling: Spelling;
  onSelect: (id: string) => void;
  onRenderError?: (err: Error) => void;
};
```

OSMD is imported on demand and given a parsed `Document`. After rendering, the
viewer walks `GraphicSheet.MeasureList`, maps each staff entry to a chord id
(bar from `barOrder`, beat from `relInMeasureTimestamp`, hand from the note's
staff and voice through the parser's `readVoiceHands`, or from middle C in a
one-staff score; grace notes, rests and tie
continuations skipped) and keeps the notehead elements and their boxes. It
colours the notehead paths of problem chords directly in the SVG. A layer
over the notation has a solid (too wide) or dashed (a stretch) mark under each
problem chord with a text label, a ring round the selected chord, a glow on
the playing chord and the stitch marks. Clicks select the nearest chord; the
score is one tab stop with arrow-key navigation. The score is drawn again when
its width changes.

OSMD draws a chord that has one cross-staff note (a hand-off) on one staff, so
such a chord may be found under the other hand's id; the stitch mark falls
back to that position.

### `src/components/SkeletonHand.tsx` and `handPose.ts`

```typescript
type SkeletonHandProps = {
  pitches: MidiPitch[] | null;
  hand: Hand;
  reach: HandReach;
  keyboard: KeyboardSize;
  status: ReachStatus;
  rolled: boolean;
  shortfallCm: number;
  caption: string;               // text equivalent, also the SVG's aria-label
  reducedMotion?: boolean;
};
```

`handPose.ts` (pure) lays out a right hand seen from above, mirrored for the
left: fingertips on the key centres from `keyCenterPositionCm`, fingering by
chord width, knuckles that spread with the stretch, metacarpals from a carpal
block of eight bones, radius and ulna. The little finger keeps the melody (right
hand) or the bass (left hand). When a chord is too wide, the thumb side stops at
`maxCenterToCenterCm(reach)`, the missed keys are marked, cracks are drawn
across the bones at the widest gap between fingers, and the gap is labelled
with `shortfallCm` ("1.4 cm short"). A tendon line between thumb and little
finger sags at rest and is taut at the limit (amber at strain, red when out of
reach). Poses are blended over 240 ms; with reduced motion the hand jumps.

### `src/components/ProblemList.tsx`

`ProblemBar = { bar, hand, worstStatus, chordId, chordCount, shortfallCm }`,
built by `problemBars(chords)`. A real `<ul>`; each item is a button ("Bar 3,
right hand / too wide, 1.4 cm short, 2 chords") that selects the bar's worst
chord. Empty state: "No problem chords. This score fits your span."

### `src/components/StitchOverlay.tsx` and `ChangeList.tsx`

`StitchAnnotation = { id, bar, beatOffset, hand, moves, undone }`.
`StitchOverlay` draws a stitch glyph above each changed chord that is not
undone, with an `aria-label` and the reasons on hover. `ChangeList` lists every
change with its place, short label, one sentence per move and an Undo button;
an undone change stays listed with "Stitch again".

### `src/components/ExportControls.tsx`

Download MusicXML (`application/xml`), Download MIDI (`audio/midi`) and Print.
The downloads are `aria-disabled` with "Run Stitch first" until a rewrite
exists; a score opened from MIDI can only be saved as MIDI. Files:
`{name}-stitched.musicxml`, `{name}-stitched.mid`.

---

## Views

### `src/views/XrayView.tsx`

The one screen described above. It derives everything from `AppState` and
calls the pure helpers; it holds no reach or rewrite logic itself.

### `src/views/useScoreLoader.ts`

Fetches samples by path, reads chosen files with the File API, dispatches
`load-done` with the default selection, or `load-failed` with a message that
names the file. A newer request wins over one still loading.

### `src/views/usePlayback.ts`

Wraps `PlayerAPI`: play the original or stitched moments, or both in turn
(the second starts when the first's schedule ends), and stop. Each beat
updates the position readout and moves the hand to its hand's chord. A
suspended audio context shows a prompt to press play again.

### `src/App.tsx`

Holds the reducer and opens the Rachmaninoff sample on first load. No
routing, no analytics.

The earlier design had four views (Measure, Score, X-ray, Export) behind a
step bar. The one-screen layout replaced them; nothing of that design is
left in the code.

---

## Data Models

```typescript
// Existing types from src/engine/types.ts (confirmed unchanged)
// MidiPitch, Hand, KeyboardSize, Note, Chord, Moment, ReachStatus,
// HandReach, RewriteMove, RewrittenChord, RewriteResult, RewrittenMoment

// New types added in this feature (defined in src/engine/types.ts or
// collocated with the component that owns them)

export type ChordOverlay = {
  bar: number;
  beatOffset: number;
  hand: Hand;
  status: ReachStatus;
};

export type UserProfile = {
  span15Cm: number;      // validated to [10.0, 30.0]
  keyboard: KeyboardSize;
};

export type ScoreFile = {
  name: string;
  source: 'builtin' | 'upload';
  xmlString?: string;
  midiBuffer?: ArrayBuffer;
};

// Bar lengths and tempo. A Moment[] cannot say how long a bar is, and
// playback and MIDI export need that. Returned by both parsers.
export type ScoreTiming = {
  bars: { bar: number; beats: number }[];  // in score order; beats = quarter notes
  bpm: number;
};

// Internal to StitchOverlay
export type StitchAnnotation = {
  id: string;             // `${bar}:${beatOffset}:${hand}`
  bar: number;
  beatOffset: number;
  hand: Hand;
  moves: RewriteMove[];
  undone: boolean;
};

// Internal to ProblemList
export type ProblemBar = {
  bar: number;
  hand: Hand;
  worstStatus: 'strain' | 'unreachable';
};
```

**Type placement rule:** `ChordOverlay`, `UserProfile`, and `ScoreFile` are
pure data shapes with no React or browser dependency. They live in
`src/engine/types.ts`. `StitchAnnotation` and `ProblemBar` are UI-layer types
and live in their respective component files.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all
valid executions of a system — essentially, a formal statement about what the
system should do. Properties serve as the bridge between human-readable
specifications and machine-verifiable correctness guarantees.*

### Property 1: Reach after rewriting

*For any* valid `Moment[]`, hand-span value in [14, 28] cm, and keyboard size,
after calling `rewriteScore` every chord in the result fits within the
corresponding hand's `justReachableLimit`, except when even a two-note chord
already exceeds the limit (degenerate case the engine cannot resolve).

**Validates: Requirements 13.1, 13.2**

### Property 2: Melody preservation

*For any* right-hand `Chord`, the highest-pitched note in the original chord
is present in the rewritten chord (unless the single note by itself exceeds
the just-reachable limit).

**Validates: Requirements 14.1, 14.3**

### Property 3: Bass preservation

*For any* left-hand `Chord`, the lowest-pitched note in the original chord is
present in the rewritten chord (unless the single note by itself exceeds the
just-reachable limit).

**Validates: Requirements 14.2, 14.3**

### Property 4: Pitch-class conservation

*For any* `Chord`, when `rewriteChord` applies moves that are not `omit`, the
union of pitch classes across the rewritten chord and any handed-off notes
equals the original chord's pitch classes.

**Validates: Requirements 15.1, 15.4**

### Property 5: Third and seventh protection

*For any* `Chord` and any `omit` move applied to it, the omitted note's pitch
class is neither the third (3 or 4 semitones above the root) nor the seventh
(10 or 11 semitones above the root) of the chord.

**Validates: Requirements 15.2, 15.3, 15.4**

### Property 6: No-op on fitting scores

*For any* `Chord` whose physical width does not exceed the hand's
`justReachableLimit`, calling `rewriteChord` returns a `RewrittenChord` with
an empty `moves` array.

**Validates: Requirements 16.1, 16.2, 16.3**

### Property 7: Monotonicity

*For any* pair of span values `spanSmall ≤ spanLarge` and identical `Chord`
input, if the chord fits at `spanSmall` then it fits at `spanLarge`, and the
number of `omit` moves for `spanLarge` is never greater than for `spanSmall`.

**Validates: Requirements 17.1, 17.2, 17.3**

### Property 8: Idempotence

*For any* `Chord`, when `rewriteChord` achieves a fit on the first call,
calling `rewriteChord` again on the rewritten chord produces an identical pitch
set and an empty `moves` array.

**Validates: Requirements 18.1, 18.2**

### Property 9: Duration invariance

*For any* `Chord` with distinct per-note `durationBeats` values, every note
that survives a rewrite (i.e. is not omitted) retains its original
`durationBeats`, including notes that are handed off to the other hand.

**Validates: Requirements 19.1, 19.3**

### Property 10: MusicXML round-trip fidelity

*For any* valid `Moment[]`, calling `exportMusicXml` then `parseMusicXml`
produces a `Moment[]` that is musically equivalent to the input (same pitches,
durations, bar positions, and hand assignments).

**Validates: Requirements 12.2, 12.3**

### Property 11: MIDI round-trip fidelity

*For any* valid `Moment[]`, calling `exportMidi` then `parseMidi` produces a
`Moment[]` with the same pitches and durations as the input, within one
tick of quantisation tolerance.

**Validates: Requirements 12.4**

### Property 12: Input validation covers all out-of-range spans

*For any* numeric span value outside [10.0, 30.0], the hand-span form rejects
the value and shows an inline error without advancing to score loading.

**Validates: Requirements 3.1, 3.5**

### Property 13: Problem list completeness

*For any* `Moment[]` with known reach statuses, the `ProblemList` contains
exactly the bars in which at least one chord has `ReachStatus` `strain` or
`unreachable`, and no bar that has only `comfortable` chords.

**Validates: Requirements 7.6**

---

## Error Handling

| Failure | Location | Behaviour |
|---|---|---|
| Score fetch fails (network or 404) | `useScoreLoader` → `ScorePicker` | Inline error names the file; pressing the piece again retries; the current score stays |
| MusicXML / .mxl / MIDI parse error | `loadScore.ts` → `ScorePicker` | `ParseError` with a message that names the file and the problem; the current score stays |
| OSMD render failure | `ScoreViewer` `onRenderError` | "Could not draw this score" with a pointer to choose another piece; cleared when the version or score changes |
| Stitched score cannot be patched | `XrayView` | `ExportError` caught; the original is drawn with a message |
| `AudioContext` suspended | `player.ts` → `usePlayback` | "Your browser has kept sound off. Press play again to allow it." |
| File upload: wrong type | `ScorePicker` / `loadScore.ts` | `accept` filters in the picker; other types get an inline message |
| Export with no rewrite | `ExportControls` | Downloads `aria-disabled`, title and text say to run Stitch first |

---

## Testing Strategy

### Unit and example tests

Each pure module has a companion test file:

| File | Test file |
|---|---|
| `src/reach/geometry.ts` | `src/reach/geometry.test.ts` |
| `src/reach/reachModel.ts` | `src/reach/reachModel.test.ts` |
| `src/engine/rewriter.ts` | `src/engine/rewriter.test.ts` |
| `src/score/musicXmlParser.ts` | `src/score/musicXmlParser.test.ts` |
| `src/score/midiParser.ts` | `src/score/midiParser.test.ts` |
| `src/score/exporter.ts` | `src/score/exporter.test.ts` |
| `src/audio/player.ts` | `src/audio/player.test.ts` |
| `src/engine/resolve.ts`, `timing.ts` | `resolve.test.ts`, `timing.test.ts` |

Tests of `src/score/` that need `DOMParser` and `XMLSerializer` run in jsdom
(`// @vitest-environment jsdom` at the top of the file). `src/reach/` and
`src/engine/` tests run in Node. The Tone.js player is not run in the test suite;
its schedule and a fake player are.

Component tests use `@testing-library/react` in jsdom (`.test.tsx`, OSMD
mocked) for form validation, ARIA labels, notehead colouring, the problem and
change lists, the skeleton hand's states and the whole app (`App.test.tsx`).
`handPose.ts`, `xray.ts`, `describe.ts`, `appState.ts` and `loadScore.ts` have
their own tests.

### Property-based tests

The property-based tests use **fast-check**. All existing tests in
`src/engine/rewriter.test.ts` and `src/reach/reachModel.test.ts` cover
Properties 1–9 above. Properties 10–13 require new test files.

**fast-check generators:**

```typescript
// A valid MIDI pitch within the piano range
const arbPitch = fc.integer({ min: 21, max: 108 });

// A set of 1–6 distinct pitches for one hand
function arbPitches(min: number, max: number): fc.Arbitrary<MidiPitch[]> {
  return fc.uniqueArray(fc.integer({ min, max }), { minLength: 1, maxLength: 6 });
}

// A single Chord
function arbChord(hand: Hand): fc.Arbitrary<Chord> {
  const range = hand === 'right' ? [48, 84] : [28, 72];
  return arbPitches(range[0]!, range[1]!).map(pitches => ({
    hand,
    notes: pitches.map(pitch => ({
      pitch,
      durationBeats: fc.sample(fc.constantFrom(0.25, 0.5, 1.0, 2.0), 1)[0]!,
    })),
    beatOffset: 0,
  }));
}

// A Moment with right and/or left chord
const arbMoment: fc.Arbitrary<Moment> = fc.record({
  bar:        fc.integer({ min: 1, max: 20 }),
  beatOffset: fc.float({ min: 0, max: 3, noNaN: true }),
  right:      fc.option(arbChord('right'), { nil: null }),
  left:       fc.option(arbChord('left'),  { nil: null }),
});

// A score of 1–20 moments
const arbMoments: fc.Arbitrary<Moment[]> = fc.array(arbMoment, {
  minLength: 1,
  maxLength: 20,
});

// A hand span across the research range
const arbSpanCm = fc.float({ min: 14.0, max: 28.0, noNaN: true });

const arbKeyboard = fc.constantFrom<KeyboardSize>('conventional', 'DS6.0', 'DS5.5');
```

**Property test locations and minimum run counts:**

| Property | Test file | Min runs |
|---|---|---|
| 1: Reach after rewriting | `src/engine/rewriter.test.ts` | 500 |
| 2: Melody preservation | `src/engine/rewriter.test.ts` | 500 |
| 3: Bass preservation | `src/engine/rewriter.test.ts` | 500 |
| 4: Pitch-class conservation | `src/engine/rewriter.test.ts` | 500 |
| 5: Third/seventh protection | `src/engine/rewriter.test.ts` | 300 |
| 6: No-op on fitting scores | `src/engine/rewriter.test.ts` | 300 |
| 7: Monotonicity | `src/engine/rewriter.test.ts` | 300 |
| 8: Idempotence | `src/engine/rewriter.test.ts` | 500 |
| 9: Duration invariance | `src/engine/rewriter.test.ts` | 500 |
| 10: MusicXML round-trip | `src/score/exporter.test.ts` | 200 |
| 11: MIDI round-trip | `src/score/exporter.test.ts` | 200 |
| 12: Input validation range | `src/components/HandInput.test.tsx` | 300 |
| 13: Problem list completeness | `src/components/ProblemList.test.tsx` | 300 |

Each property test is tagged with a comment in the format:
`// Feature: score-xray, Property N: <property title>`

Properties 1–9 are already implemented and passing. Properties 10–13 are new
work required by this design.

---

## Sample MusicXML Files

Four excerpts are transcribed by hand into MusicXML 3.1 from Mutopia
LilyPond sources and placed in `public/samples/`. All are scored for two
staves (treble + bass). The wide-chord facts below are measured with the
app's own assessment (`src/score/sampleReach.test.ts`).

### `chopin-op28-no15.xml` (the default)

- **Piece:** Prelude in D-flat major, Op. 28 No. 15, "Raindrop" (Chopin),
  Mutopia 471, public domain, typeset by Magnus Lewis-Smith from the Peters
  edition.
- **Bars covered:** 1–12. 4/4, 5 flats. Grace notes in bars 4 and 11 and a run
  of seven eighths in the time of two in bar 4.
- **Wide chords:** at 20.1 cm (the study's average for women) eight chords are
  too wide: right hand bar 3 beats 1 and 4, bar 4 beats 1 and 4, bar 7 beats 1
  and 4, bar 8 beat 1, and left hand bar 9 beat 4. The widest, C4–A♭4–F5, is
  3.8 cm short. At 22.6 cm (the average for men) five are still too wide.
- **Why chosen:** one of the pieces adult learners most want to play, and its
  opening has right-hand tenths that an average span cannot hold.

### `rachmaninoff-op3-no2.xml`

- **Piece:** Prelude in C-sharp minor, Op. 3 No. 2 (Rachmaninoff)
- **Bars covered:** 1–13 (the opening molto agitato section up to the first
  fff climax)
- **Time signature:** C (common time, 4/4)
- **Key signature:** 4 sharps (C-sharp minor)
- **Notable wide chords:** (corrected from the transcribed file) the widest
  chords in both hands are octaves, which need a 17.0 cm span to just reach and
  19.3 cm to play without strain (Boyle et al. 2015). At the default 18.0 cm
  they are all a stretch and none is too wide; below 17.0 cm they are too wide.
  At 20.1 cm every chord is comfortable.
  The earlier list of tenths and ninths here was written from memory and was
  wrong.
- **Why chosen:** The opening bars are almost entirely wide chords that
  exemplify the piece's notorious hand-size demand, within a short excerpt
  that completes a musical phrase.

### `chopin-op28-no20.xml`

- **Piece:** Prelude in C minor, Op. 28 No. 20 (Chopin)
- **Bars covered:** 1–13 (complete piece)
- **Time signature:** 4/4
- **Key signature:** 3 flats (C minor)
- **Wide chords:** (measured) three right-hand ninths, in bars 2, 6 and 10,
  need 19.3 cm: too wide at 18.0 cm, a stretch at 20.1 cm. Everything else is
  an octave or less.
- **Why chosen:** Short enough to include in full (13 bars), well-known, and
  contains the archetypal Romantic-era block chord that troubles small hands.

### `brahms-op118-no2.xml`

- **Piece:** Intermezzo in A major, Op. 118 No. 2 (Brahms)
- **Bars covered:** 1–16 (the opening A-section theme)
- **Time signature:** 3/4
- **Key signature:** 3 sharps (A major)
- **Wide chords:** (measured) the right-hand F♯4–A5 in bars 2 and 10 needs
  20.45 cm, so it is 0.35 cm short at 20.1 cm and reachable at 22.6 cm.
- **Why chosen:** Brahms's hand-span requirements are documented in the
  source paper as requiring "significant modifications". The Op. 118 No. 2
  opening is representative without being as extreme as the late piano works.

All four files include `<work-title>` and `<creator type="composer">` elements
in the MusicXML header so `ScoreView` can display the title and composer
without additional metadata.
