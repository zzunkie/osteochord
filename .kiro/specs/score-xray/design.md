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
         │  HandInput  ScoreViewer  SkeletonHand                │
         │  ProblemList  StitchOverlay                          │
         └───────────────┬─────────────────────────────────────┘
                         │
         ┌───────────────▼─────────────────────────────────────┐
         │                    src/views/                        │
         │  MeasureView  ScoreView  XrayView  ExportView        │
         └───────────────┬─────────────────────────────────────┘
                         │
                    src/App.tsx
```

Arrows point from depender to dependency. The key constraint: `src/reach/` and
`src/engine/` have no imports from React, OSMD, browser APIs, or anything in
`src/score/` or `src/audio/`. They are pure TypeScript modules testable in Node.

### State management

React state only — no external store library. State lives at the lowest component
that needs it, with one exception: data that multiple views share is lifted to
`App.tsx` and passed down via props or a single React context object.

```
App.tsx  (AppState context)
  ├─ userProfile: UserProfile | null
  ├─ scoreFile: ScoreFile | null
  ├─ moments: Moment[] | null
  ├─ rewriteResult: RewriteResult | null
  └─ undoneChords: Set<string>        // "bar:beatOffset:hand" keys
```

Derived values (reach limits, overlay colours, problem bar list) are computed
inline or in `useMemo` hooks — they are not stored.

### End-to-end data flow

```
User enters span + keyboard
  → HandInput emits UserProfile
      → App stores UserProfile
          → computeHandReach(span15Cm, keyboard)
              → HandReach for each hand stored in AppState

User opens score (built-in or upload)
  → ScoreLoader fetches / reads file
      → parseMusicXml(xml) or parseMidi(buffer)
          → Moment[]  stored in AppState

XrayView mounts (Moment[] + UserProfile both present)
  → assessChord called per chord → ReachStatus per chord
  → ChordOverlay[] derived
  → ScoreViewer renders OSMD with overlays
  → ProblemList renders problem bars
  → SkeletonHand animates at playback cursor

User presses "Stitch"
  → rewriteScore(moments, rightReach, leftReach, keyboard)
      → RewriteResult stored in AppState
          → ScoreViewer re-renders with rewritten chords
          → StitchOverlay renders per-chord stitch annotations

User presses "Export"
  → exportMusicXml(rewriteResult, originalXml)  → Blob → download
  → exportMidi(rewriteResult)                   → Blob → download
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
4. If the document has 2 staves, staff 1 → `right`, staff 2 → `left`.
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
- `hand-off`: change the note's `<staff>` to the other staff (a cross-staff
  note). In a one-staff score the note stays.
- `drop-double`, `omit`: remove the `<note>`. If it led a chord, the next chord
  note takes over. If it is alone at its place in a voice, it becomes a rest of
  the same length so the voice keeps its timing.
- `octave-shift`: update `<octave>` in `<pitch>`.
- `roll`: add `<arpeggiate/>` inside `<notations>` of each note left in the chord.

A tied note is edited along its whole tie. Each rewritten chord also gets one
`<direction><words>` before it with the reasons. Everything else in the file is
left as it was. The patched DOM is serialised with `XMLSerializer`. A rewrite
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

### `src/components/HandInput.tsx`

```typescript
type HandInputProps = {
  onSubmit: (profile: UserProfile) => void;
  initialProfile?: UserProfile;
};

export default function HandInput({ onSubmit, initialProfile }: HandInputProps): JSX.Element;
```

Controlled form with:
- A numeric `<input>` for the span in cm, constrained to `[10.0, 30.0]` with
  `step="0.1"`. Displays inline validation error outside that range.
- A radio group for keyboard size (`conventional` / `DS6.0` / `DS5.5`), each
  with a text description of the physical octave width.
- A measurement guide element (ruler SVG at 1 : 1 scale, labelled in cm).
- The Boyle et al. 2015 citation beside every threshold number shown to the
  user.

Calls `onSubmit({ span15Cm, keyboard })` on form submission. Does not call
`computeHandReach` itself — that is the view's responsibility.

### `src/components/ScoreViewer.tsx`

```typescript
type ScoreViewerProps = {
  xmlString: string;
  overlays: ChordOverlay[];
  playbackPosition: { bar: number; beat: number } | null;
  onRenderError?: (err: Error) => void;
};

export default function ScoreViewer(props: ScoreViewerProps): JSX.Element;
```

Creates one OSMD instance per mount. `useEffect` calls `osmd.load(xmlString)`
and `osmd.render()` when `xmlString` changes. Overlay `<div>` elements are
positioned absolutely on top of the OSMD canvas using coordinates from
`osmd.GraphicSheet` to map bar + beatOffset to pixel positions. Overlay colour
is determined by `status`: `unreachable` → `#e53e3e` (red), `strain` →
`#d69e2e` (amber). Each overlay also carries an `aria-label` text.

Playback cursor is a vertical line element repositioned on each `onBeat`
callback by reading the cursor's bounding rect from OSMD.

### `src/components/SkeletonHand.tsx`

```typescript
type SkeletonHandProps = {
  chord: Chord | null;
  reach: HandReach;
  keyboard: KeyboardSize;
  reducedMotion?: boolean;
};

export default function SkeletonHand(props: SkeletonHandProps): JSX.Element;
```

An SVG component. The keyboard diagram is a row of white-key and black-key
rectangles scaled to the chosen `KeyboardSize`. The hand skeleton is a layered
SVG group of path elements (metacarpals + phalanges for all five fingers)
with named joints. Finger positions are computed from the chord pitches using
`centerToCenterCm` and `keyCenterPositionCm` from `src/reach/geometry.ts`.

Strain states:
- `strain`: bone segment paths gain a stroke colour of `#d69e2e` (amber).
- `unreachable`: bone segments gain `#e53e3e` (red) and a subtle distortion
  transform applied to the stretch segments.
- Neither: neutral (`#e2e8f0`).

When `reducedMotion` is true (or `window.matchMedia('(prefers-reduced-motion: reduce)').matches`),
the component renders a static SVG frame for the given chord position with no
CSS transitions or keyframe animations.

### `src/components/ProblemList.tsx`

```typescript
type ProblemBar = {
  bar: number;
  hand: Hand;
  worstStatus: 'strain' | 'unreachable';
};

type ProblemListProps = {
  problems: ProblemBar[];
};

export default function ProblemList({ problems }: ProblemListProps): JSX.Element;
```

Renders a `<ul>` list. Each `<li>` reads: "Bar {n} — {hand} hand — {status
label}". Uses plain text; no colour-only indicators. Empty state: "No problem
chords — this score fits your span."

### `src/components/StitchOverlay.tsx`

```typescript
type StitchAnnotation = {
  id: string;        // "bar:beatOffset:hand"
  bar: number;
  beatOffset: number;
  hand: Hand;
  moves: RewriteMove[];
  undone: boolean;
};

type StitchOverlayProps = {
  annotations: StitchAnnotation[];
  onUndo: (id: string) => void;
};

export default function StitchOverlay({ annotations, onUndo }: StitchOverlayProps): JSX.Element;
```

For each annotation with `undone === false`, renders a stitch marker
(decorative SVG thread icon) positioned over the chord plus a tooltip/popover
listing each move's `reason` text and an "Undo" button. The undo button calls
`onUndo(id)`.

---

## Views

### `src/views/MeasureView.tsx`

Renders `HandInput`. On submit, calls `computeHandReach` from
`src/reach/reachModel.ts` and updates `AppState` via context. Navigates to
`ScoreView` on success.

### `src/views/ScoreView.tsx`

Renders:
- A score-selection panel (three built-in excerpt cards + a file-upload input).
- When a score is loaded, `ScoreViewer` with no overlays.
- Playback controls (play/stop/seek) that drive the Player instance.

On load, calls `parseMusicXml` or `parseMidi` and stores `moments` in AppState.
Shows parse errors inline; does not navigate away on error.

### `src/views/XrayView.tsx`

Mounted when both `userProfile` and `moments` are present in AppState.

Local state:
- `overlays: ChordOverlay[]` — derived from `moments` + current HandReach.
- `problems: ProblemBar[]` — derived from `overlays`.

On mount and whenever `userProfile` changes: recompute `assessChord` for every
chord, rebuild `overlays` and `problems`. Does not re-parse the score.

Renders:
- `ScoreViewer` with `overlays` and `playbackPosition`.
- `SkeletonHand` driven by the playback cursor's current chord.
- `ProblemList`.
- "Stitch" button (disabled when no problem chords exist).
- When `rewriteResult` is present: `StitchOverlay`.

Stitch button handler: calls `rewriteScore`, stores result in AppState.
Undo handler: adds chord ID to `undoneChords` in AppState; the view re-derives
the stitched `Moment[]` by merging original and rewritten moments, skipping
undone IDs.

### `src/views/ExportView.tsx`

Enabled when `rewriteResult` is present. Renders two download buttons:

- **MusicXML**: calls `exportMusicXml(rewriteResult, scoreFile.xmlString!)`,
  wraps the string in a `Blob` with MIME type `application/xml`, and triggers
  download via `URL.createObjectURL`.
- **MIDI**: calls `exportMidi(rewriteResult)`, wraps the buffer in a `Blob`
  with MIME type `audio/midi`, and triggers download.

Filenames: `{scoreFile.name}.xml` and `{scoreFile.name}.mid`.

Both buttons are disabled with an explanatory tooltip when `rewriteResult`
is null.

### `src/App.tsx`

Manages the single `AppState` object in React state. Provides it via
`AppContext`. Renders a simple tab/step bar: Measure → Score → X-ray → Export.
Each step becomes accessible once its prerequisites are met (e.g. X-ray tab is
active only when both `userProfile` and `moments` are set).

No external router. Navigation is a `currentView: ViewName` string in state.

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
| Score fetch fails (network or 404) | `ScoreView` | Inline error names the file; offers link to retry or choose another excerpt |
| MusicXML parse error | `src/score/musicXmlParser.ts` → `ScoreView` | Custom `ParseError` caught in view; message names the file and describes the problem; score loader state reset; no navigation |
| MIDI parse error | `src/score/midiParser.ts` → `ScoreView` | Same pattern as above |
| OSMD render failure | `ScoreViewer` `onRenderError` prop | Error boundary catches; shows "Could not render score" with an option to load a different file |
| `AudioContext` suspended | `player.ts` | Returns `AudioContextSuspendedError`; `ScoreView` renders a "tap to enable audio" prompt |
| File upload: wrong type | `ScoreView` | `accept` attribute on `<input type="file">` filters at the OS level; second-line check in JS shows an inline message if the wrong type slips through |
| Export with no rewrite | `ExportView` | Buttons disabled; tooltip explains that "Stitch" must run first |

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

Component tests use `@testing-library/react` for example-based assertions
(form validation messages, correct ARIA attributes, overlay rendering for
given `ChordOverlay[]` inputs).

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

Three public-domain excerpts are authored as hand-crafted MusicXML 3.1 and
placed in `public/samples/`. All are scored for two staves (treble + bass).

### `rachmaninoff-op3-no2.xml`

- **Piece:** Prelude in C-sharp minor, Op. 3 No. 2 (Rachmaninoff)
- **Bars covered:** 1–13 (the opening molto agitato section up to the first
  fff climax)
- **Time signature:** C (common time, 4/4)
- **Key signature:** 4 sharps (C-sharp minor)
- **Notable wide chords:**
  - Bar 1–4, right hand: repeated triple-octave chords spanning a tenth
    (C#4–E#4–C#5, outer edge ~21.6 cm on a conventional keyboard)
  - Bar 5–8, left hand: bass pattern spanning a tenth (C#2–G#3)
  - Bar 9–12: ff chords — both hands span ninths and tenths simultaneously
- **Why chosen:** The opening bars are almost entirely wide chords that
  exemplify the piece's notorious hand-size demand, within a short excerpt
  that completes a musical phrase.

### `chopin-op28-no20.xml`

- **Piece:** Prelude in C minor, Op. 28 No. 20 (Chopin)
- **Bars covered:** 1–13 (complete piece)
- **Time signature:** 4/4
- **Key signature:** 3 flats (C minor)
- **Notable wide chords:**
  - Right hand: each beat carries a four-note block chord (the thickest span
    an octave + third in bar 1: C4–E♭4–G4–C5)
  - Left hand: bass octaves throughout (C2–C3, 16.5 cm conventional)
  - Bar 9–12: the climactic ff passage has right-hand spans reaching a tenth
    (C4–E♭4–G4–E♭5)
- **Why chosen:** Short enough to include in full (13 bars), well-known, and
  contains the archetypal Romantic-era block chord that troubles small hands.

### `brahms-op118-no2.xml`

- **Piece:** Intermezzo in A major, Op. 118 No. 2 (Brahms)
- **Bars covered:** 1–16 (the opening A-section theme)
- **Time signature:** 3/4
- **Key signature:** 3 sharps (A major)
- **Notable wide chords:**
  - Right hand, bars 1–4: the opening thirds-and-sixths melody has
    span-of-sixth accompaniment chords (comfortable for large hands, strain
    for small)
  - Bars 5–8, left hand: broken chord pattern spanning a ninth (A2–C#4)
  - Bars 9–16: the thicker middle-voice texture introduces right-hand
    chords spanning a tenth
- **Why chosen:** Brahms's hand-span requirements are documented in the
  source paper as requiring "significant modifications". The Op. 118 No. 2
  opening is representative without being as extreme as the late piano works.

All three files include `<work-title>` and `<creator type="composer">` elements
in the MusicXML header so `ScoreView` can display the title and composer
without additional metadata.
