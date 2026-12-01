# Design Document: score-xray

## Overview

The score-xray feature is the whole product on one screen. It connects the
pure-TypeScript reach model and rewrite engine to a React UI, an OSMD score
renderer, a Tone.js piano player, and MusicXML / MIDI reading and writing. A
pianist enters their span, opens a score, sees every chord that is too wide or
a stretch, presses Stitch to rewrite the chords that are too wide, compares the
two versions by ear, and downloads or prints the stitched score.

The app opens the Brahms Waltz in A-flat major, Op. 39 No. 15 at a span of
20.1 cm, the average span of the women in Boyle, Boyle & Booker (2015). At that
span six left-hand tenths are too wide, so the first screen already shows red
chords and a hand that cannot reach them.

The app is a static site built with Vite (Requirement 22).

---

## Architecture

### Module dependency graph

```
         ┌──────────────────────────────────────────────┐
         │                 src/reach/                   │
         │  geometry.ts   reachModel.ts                 │
         └──────────────────────┬───────────────────────┘
                                │  (pure functions)
         ┌──────────────────────▼───────────────────────┐
         │                 src/engine/                  │
         │  types.ts  timing.ts  rewriter.ts            │
         │  resolve.ts  performance.ts  xray.ts         │
         │  describe.ts                                 │
         └──────────────────────┬───────────────────────┘
                                │
         ┌──────────────────────▼───────────────────────┐
         │  src/score/                  src/audio/      │
         │  musicXmlModel.ts            player.ts       │
         │  musicXmlParser.ts           fakePlayer.ts   │
         │  midiParser.ts                               │
         │  loadScore.ts  exporter.ts                   │
         │  sampleCheck.ts (tests only)                 │
         └──────────────────────┬───────────────────────┘
                                │
         ┌──────────────────────▼───────────────────────────────┐
         │                  src/components/                     │
         │  HandInput  ScorePicker  OpenFileButton  ScoreViewer │
         │  SkeletonHand  ProblemList  StitchOverlay ChangeList │
         │  ExportControls  SourcesDialog                       │
         │  (handPose.ts, scoreLayout.ts: pure)                 │
         └──────────────────────┬───────────────────────────────┘
                                │
         ┌──────────────────────▼───────────────────────────────┐
         │                    src/views/                        │
         │  XrayView (the one screen), appState.ts (reducer),   │
         │  useScoreLoader, usePlayback, samples.ts             │
         └──────────────────────┬───────────────────────────────┘
                                │
                           src/App.tsx

  src/testRuns.ts: run counts for property tests (test code only)
```

Arrows point from depender to dependency. `src/reach/` and `src/engine/` import
nothing from React, OSMD, browser APIs, `src/score/` or `src/audio/`; they run
in Node under Vitest.

The MusicXML reader is the app's own (`musicXmlModel.ts`, with `DOMParser`).
The parser and the exporter share it, so the exporter finds the same `<note>`
elements the parser read. OSMD is used only to draw the score, in
`ScoreViewer`.

### State management

The main flow is one screen with no routing. `App.tsx` holds one reducer
(`src/views/appState.ts`, pure, tested in Node) and passes state and dispatch to
`XrayView`.

```
AppState
  ├─ profile: UserProfile             // default 20.1 cm, conventional keyboard
  ├─ score: LoadedScore | null        // file, parsed moments, timing, title, composer, spelling
  ├─ loading / loadError / renderError
  ├─ stitched: boolean                // Stitch has been pressed for this score
  ├─ undone: ReadonlySet<string>      // "bar:beatOffset:hand" ids of undone changes
  ├─ view: 'original' | 'stitched'    // version shown and played
  ├─ selectedId: string | null        // the bar and beat the hand shows (a chord id, which need not exist)
  └─ shownHand: Hand | null           // hand chosen with Right hand / Left hand; null = the hand the selection implies
```

Actions: `profile`, `load-start`, `load-done` (with the chord to select first),
`load-failed`, `render-failed`, `stitch`, `undo`, `redo`, `view`, `select` (with an
optional `hand`) and `show-hand`. `select`, `undo`, `redo`, `stitch`, `view` and
`load-done` clear `shownHand`, except that `select` with a `hand` sets it (playback
uses this to stay on the hand it follows). `show-hand` changes only the hand, so
the selected bar, beat and change stay where they are.

The rewrite itself is not stored. Reach limits, statuses, the rewrite (run
again when the span or keyboard changes after Stitch), the version with undone
changes, the problem bars and the summary are derived with `useMemo` in
`XrayView`. The original moments stay in `score` for the session, so undo never
reads the file again. A span or keyboard change clears the undos, because the
new rewrite's changes are not the old ones.

### End-to-end data flow

```
Page opens
  → App loads DEFAULT_SAMPLE (brahms-op39-no15.xml) at 20.1 cm
  → useScoreLoader fetches `${import.meta.env.BASE_URL}samples/<file>` → loadMusicXml → load-done
  → defaultSelection: the chord that misses by most, else the first stretch, else the first chord

Span or keyboard changes (HandInput.onChange, every valid keystroke)
  → computeHandReach (same limits for both hands)
  → assessScore(moments, reach, keyboard, timing)
       uses heldWithFingers: each chord is checked with the notes its hand still holds
  → AssessedChord[] → ScoreViewer, ProblemList, SkeletonHand and the status line update

Score opened (sample, or a file: .xml .musicxml .mxl .mid .midi)
  → loadScoreBytes → parseMusicXml / parseMidiScore → load-done

"Stitch"
  → rewriteScore(moments, rightReach, leftReach, keyboard, timing)
  → withUndone(result, undone)                    → effective rewrite
  → resolveMoments                                → moments as played (hand-offs moved)
  → assessRewrite(effective, ...)                 → statuses of the stitched version
  → exportMusicXml(effective, xml, { directions: false }) → the stitched score OSMD draws
  → changedChords → stitch marks and the change list
  → summarizeRewrite → the status line

Undo / Stitch again on one change → undone set changes → everything above is derived again

Play stitched → usePlayback → player.setScore(moments, timing, effective)
  → schedulePlayback → performedNotes (rolls, early lowest notes, released notes)

Download → exportMusicXml(effective, xml) / exportMidi(effective, timing) → Blob → download
Print → window.print() (print styles keep only the notation)
```

---

## Reach model (`src/reach/`)

All numbers come from `docs/research/hand-span.md` (Boyle, Boyle & Booker 2015).

- **Geometry** (`geometry.ts`): key centre positions and centre-to-centre
  distances for the conventional (16.5 cm octave), DS6.0 (15.2 cm) and DS5.5
  (14.1 cm) keyboards. A reduced keyboard scales the geometry; the user's span
  stays the same.
- **Just-reachable** (`justReachableSpanCm`): centre-to-centre distance plus an
  allowance calibrated so that an octave, ninth and tenth need 17.0, 19.3 and
  21.6 cm on the conventional keyboard. The just-reachable limit is the user's
  1-5 span.
- **Comfortable** (`comfortableSpanCm`): centre-to-centre distance plus a larger
  allowance calibrated to the paper's comfortable octave at 19.3 cm. The
  comfortable limit is also the user's span, compared with this requirement. It
  is not capped at 19.3 cm, so a larger span is never less comfortable
  (Requirement 24.1).
- **Edge of reach**: `EDGE_OF_REACH_CM = 0.25`. A chord whose shortfall is at
  most 0.25 cm is `strain`, not `unreachable`, because the paper reports spans
  to 0.1 inch (Requirement 24.2).
- **Rounding**: `formatCm` rounds half up to one decimal (2.65 → "2.7"). Every
  centimetre value on screen and in the change report goes through it
  (Requirement 24.3); `src/reach/formatCm.test.ts` checks that no source file
  uses `toFixed(1)` for this.
- Helpers for the screen, all derived from the same formulas: `shortfallCm`,
  `maxCenterToCenterCm`, `stretchFraction`, `intervalSpansCm`, `chordFits`,
  `assessChord`, `AVERAGE_SPAN_CM` (20.1 cm women, 22.6 cm men).

### Held notes (`src/engine/timing.ts`)

`heldWithFingers(moments, timing)` lists, for every moment, the notes each hand
struck earlier and still holds when the moment starts (a note counts until its
start plus its duration; half of it for a note the score marks staccato,
`fingerBeats`). `assessScore` (`src/engine/xray.ts`) checks each chord
together with these notes and records in `held` the held notes at the outer edge
of the grip that make the status worse. The problem list, the hand caption and
the change report name them ("while A♭3 is still held") (Requirement 23.1,
23.2). `absoluteBeats` and `barStartBeats` turn (bar, beat offset) into
quarter notes from the start, using the bar lengths in `ScoreTiming`.

---

## Rewrite engine (`src/engine/rewriter.ts`)

`rewriteScore(moments, rightReach, leftReach, keyboard, timing)` works through
the score in order. For each moment it knows, per hand, the notes still held
(as rewritten), the notes let go of to the pedal, the notes the other hand
plays later while a handed-off note would still sound, and which held notes the
hand struck itself (only those can be released). Only chords beyond the
just-reachable limit, held notes included, are rewritten. Moves are tried in
this order and the rewrite of a chord stops as soon as it fits (Requirement 9):

1. **Hand off** (`hand-off`). The inner-edge note (lowest right-hand note,
   highest left-hand note) goes to the other hand when that hand is free at
   that moment (it starts no note and holds none), can reach it together with
   any notes it already received, and can still reach what it plays later while
   it holds the note. Repeats while the chord is too wide. The melody and bass
   are never handed off, and a note inside a held note's reach is not handed off.
2. **Release a held note to the pedal** (`release-held`). When the held notes
   are what keeps the chord out of reach and releasing the fewest of them alone
   makes it fit, the finger lets go as the new chord is struck and the sustain
   pedal keeps the note sounding ("Release C3 on beat 2 and hold it with the
   pedal."). When a held note is also what keeps a doubled note from narrowing
   the chord, the doubled notes are dropped as if the held notes were gone and
   the fewest held notes are then released (`dropThenRelease` in
   `src/engine/rewriter.ts`). A note the hand received from the other hand is
   never released (Requirement 23.3), and neither is the right hand's melody,
   its highest note at that moment, struck or held (Requirement 28.1).
3. **Drop doubled octave** (`drop-double`). An outer note is removed when
   another copy of its pitch class still sounds at that moment (in this chord or
   the other hand's chord there) and removing it narrows the grip. The melody
   and bass are never dropped.
4. **Roll** (`roll`). Only a sustained chord (every note at least a half note,
   `ROLL_MIN_BEATS = 2`) whose struck notes are too wide on their own. All
   notes are kept and the rewrite of that chord ends.
5. **Octave shift, then omit** (`octave-shift`, `omit`). One search over every
   combination of shifting notes by an octave and leaving notes out, starting
   again from the chord before any doubled octave was dropped. It prefers the
   fewest pitch classes lost, then the fewest notes left out, then the fewest
   notes shifted. The melody (highest right-hand note) and bass (lowest
   left-hand note) never move. A shifted note stays on the keyboard, below the
   melody or above the bass (when the right hand holds a note above everything
   the chord strikes, that held note is the melody and the ceiling: an inner
   note may go up past the highest struck note, as far as the held melody; run
   20), does not land on a pitch already sounding, does
   not cross the other hand, and does not land on a key struck again while it
   is held, unless the same hand strikes that key again with a note that lasts
   to where the shifted note would end (the two then join into one sound; run
   19, from review round 8). The third and seventh of the harmony at that
   moment (both hands and held notes) are never left out. A removed note whose
   pitch class still sounds is recorded as `drop-double`, otherwise as `omit`.

When nothing above fits:

- If the struck notes fit by themselves (only held notes are in the way), the
  release is tried again after the narrowing moves. If the only release that
  would help lets go of the right hand's held melody, **hand off from under the
  melody** (`handOffUnderHeld`, a `hand-off` with `underHeld`): the struck
  notes go to the left hand, from the lowest up and as few as it takes, when
  the left hand starts nothing at that moment and can reach them, together with
  the notes it keeps holding, and what it plays while it holds them. The left
  hand lets go for the pedal of as few of the notes it struck itself as it
  needs, the lowest first, and of none when the notes it takes fit beside
  everything it holds (run 20; before, it let go of all of them). Each is a
  `release-held` with `hand: 'left'`, recorded on the right-hand chord, so one
  undo takes back both. The right-hand chord may then strike nothing. If that does not help
  either, the chord is left as it is (Requirement 28.2). This is the Brahms
  Op. 118 No. 2 inner voice: D4 A3 F#3 under the half-note D5, printed on the
  bass staff, played by the left hand over its pedalled bass.
- Otherwise **lowest note early** (a `roll` move with `bassFirst`): the lowest
  note is taken just before the beat and held with the pedal, and the rest
  sounds together on the beat. Used when the chord without its lowest note fits,
  after dropping doubled octaves from it if needed, and only when every note the
  same hand played before has stopped a sixteenth (`EARLY_BASS_BEATS`) before
  the beat (`soundsUntil` in the context; Requirement 28.3). The Chopin
  Op. 28 No. 20 quarter chords of bars 2 and 3 are legato into the beat, so
  they are rolled instead.
- Otherwise the chord is rolled anyway, keeping every note.

`rewriteChord(chord, reach, opposite, oppositeReach, keyboard, context)` rewrites
one chord in a given situation; `rewriteScore` calls the same code per chord.
Each move carries a reason string, and `src/engine/describe.ts` turns moves into
the sentences and short labels the user sees.

### Resolving a rewrite (`src/engine/resolve.ts`)

- `resolveMoments(result)`: the score as played, with each handed-off note in
  the hand that receives it.
- `writtenMoments(result)`: the same, except that a note released to the pedal
  ends where the finger lets go (`keptBeats` after it began). The notation, the
  reach check of the stitched score (`assessRewrite`) and a second rewrite use
  this version; playback and MIDI keep the full length.

### How a rewrite is played (`src/engine/performance.ts`)

`performedNotes(result, timing)` gives every note of the rewrite with the time
it is played. Playback and the MIDI export both use it (Requirement 25).

- A rolled chord plays bottom to top, `ROLL_SECONDS_PER_NOTE = 0.04` s per note,
  and every note still ends where it was written to end (25.1).
- The early lowest note starts `EARLY_BASS_BEATS = 0.25` (a sixteenth) before
  the beat, but never before the same hand's previous chord or the start of the
  score, and still ends where it was written to end (25.2).
- A released held note keeps sounding its full length (23.4).

### Pure helpers for the screen (`src/engine/xray.ts`, `describe.ts`)

- `chordId(bar, beatOffset, hand)`: `"bar:beatOffset:hand"`.
- `assessScore`: status, shortfall and held notes for every chord.
- `withUndone(result, undone)`: the rewrite with the chosen chords put back.
  Undoing a chord also takes back the notes it handed off and the held notes it
  released, since those are its own moves.
- `changedChords`, `summarizeRewrite` (chords changed, notes left out, melody
  kept, bass kept), `assessRewrite` (statuses of the stitched version: a chord
  the rewrite rolls that is still too wide is marked `rolled`, with `earlyNote`
  for lowest note early; a chord that releases held notes lists them in
  `released`).
- `describe.ts`: `noteName` (with ♭ and ♯), `asciiAccidentals` (Ab, F# for the
  change report file), `spellingForFifths`, `moveReason` (one sentence per
  move), `moveLabel` (a few words for the score: "roll", "L.H. takes E4",
  "drop C4", "G♯4 octave up", "omit A♭2", "C3 early", "release C3 to pedal"),
  `releaseCaption`, `heldNoteText`, `earlyNoteCaption`, `handOffCaption`
  (the sentence for a chord's hand-offs, from either hand's side), and
  `barName` / `barNameCapital` / `isPickupBar` ("pickup" for bar 0 and for a
  first bar shorter than the second; "bar 3" otherwise).
- `src/engine/handView.ts` answers what the hand panel shows for any hand at any
  bar and beat of the version on screen:
  - `shownVersion(moments, rewrite, chords, reach, keyboard, timing)`: the notes
    as played, the notes each hand still holds per moment (`heldWithFingers` on
    `writtenMoments`, so a note let go of for the pedal is not held), the
    assessed chords and the rewrite with undone changes put back (null for the
    original).
  - `handAtMoment(version, bar, beatOffset, hand)` gives `struck`, `held`,
    `pitches` (what the hand is drawn on), the chord when there is one, status,
    shortfall, `rolled`, and `gives` / `takes`, the hand-offs that leave or
    reach this hand at this beat. `pitches` is the struck notes plus every held
    note when the hand gives, takes or strikes nothing, and otherwise the chord
    plus the held note that widens it, as before. A hand with only held notes is
    assessed on those notes, so a held D5 is a hand at rest.
  - `defaultHand(version, bar, beatOffset, hand)`: the hand that takes the notes
    when the chord hands any off, else `hand`.
  - `handCaption(view, spanCm, spelling, timing)` and `parseChordId`.

---

## Components and Interfaces

### `src/score/musicXmlModel.ts` and `musicXmlParser.ts`

```typescript
export type ParseResult = {
  moments: Moment[];
  singleStaffWarning: boolean;
  timing: ScoreTiming;
  handsFrom: 'voice' | 'track' | 'pitch';
};

export function parseMusicXml(xml: string): ParseResult;
export function readVoiceHands(xml: string): VoiceHands;
```

1. The text is parsed with `DOMParser` and read by `readScoreModel` in
   `musicXmlModel.ts`, which the exporter uses too.
2. Each measure is walked with a time cursor that `<backup>` and `<forward>`
   move, so several voices per staff line up. A `<chord/>` note starts where the
   note before it started. Grace notes are skipped. A tied chain is one note at
   its first onset with the total duration. A bar is as long as its voices fill,
   so a pickup measure is short.
3. `Moment.bar` is the printed measure number (a pickup may be 0 or 1).
4. With two staves, each note goes to the hand of its voice's home staff
   (staff 1 right, staff 2 left). The home staff is where the voice has most of
   its notes and rests. A cross-staff note keeps its voice and so its hand; its
   printed `<staff>` is kept for drawing and export. A voice number that sounds
   on both staves at overlapping times in a bar is read per staff.
   `handsFrom = 'voice'`.
5. With one staff, notes from MIDI 60 (C4) up are right hand and the rest left;
   `singleStaffWarning = true`, `handsFrom = 'pitch'`, and the screen says so.
6. Simultaneous notes (same bar and beat offset) form one `Chord` per hand per
   moment.
7. `timing` lists each bar's length and the tempo (first `<sound tempo>`, else 80).
8. `readVoiceHands` gives the hand of each printed staff and voice, so the
   viewer colours a cross-staff note with its own hand.

A malformed document, more than one part or more than two staves gives a
`ParseError` with a message naming the problem.

### `src/score/midiParser.ts`

```typescript
export function parseMidiScore(buffer: ArrayBuffer): ParseResult;
export function parseMidi(buffer: ArrayBuffer): Moment[];
```

Uses `@tonejs/midi`. Tracks without notes and percussion tracks are not
counted. The first track with notes is the right hand and the second the left
(`handsFrom = 'track'`); the screen shows a notice that MIDI does not say which
hand plays a note. Files OsteoChord wrote name their tracks "Right hand" and
"Left hand", and the names decide. One track, or more than two, is split at
middle C with the one-staff notice. Notes that start within one tick form one
chord. Bars come from the time-signature events (4/4 when there are none); the
tempo is the first tempo event, else 120.

### `src/score/loadScore.ts`

File types (`ACCEPTED_EXTENSIONS`), `.mxl` unpacking with `fflate`, title,
composer and key signature from the header (`readScoreInfo`), and the spelling
for note names (`spellingForFifths`). `loadScoreBytes` throws a `ParseError`
that names the file.

### `src/score/exporter.ts`

```typescript
export function exportMusicXml(result: RewriteResult, originalXml: string, options?: { directions?: boolean }): string;
export function exportMidi(result: RewriteResult, timing?: ScoreTiming): ArrayBuffer;
```

**MusicXML export** patches the original document. It reads `originalXml` with
`readScoreModel`, finds each rewritten chord's `<note>` elements by bar, beat
offset and hand, checks they match the rewrite (else `ExportError`), and applies
the moves:

- `hand-off`: the note moves into a new voice, used only for notes handed to
  that hand, on the other hand's staff. The copy is written before the chord it
  left, followed by a `<backup>` of its length; the original leaves its chord,
  or becomes an unprinted rest when it was alone. In a one-staff score the note
  stays.
- `drop-double`, `omit`: the note is removed. If it led a chord, the next chord
  note takes over. A note alone at its place in a voice becomes a rest of the
  same length so the voice keeps its timing.
- `octave-shift`: the `<octave>` in `<pitch>` changes.
- `roll`: every note left in the chord gets `<arpeggiate/>` in `<notations>`.
  Lowest note early (`bassFirst`) gets no sign, only its words direction.
- `release-held`: the held note, struck in an earlier chord, is written
  shorter, ending where the finger lets go. A hidden rest of the length cut
  keeps its voice in time; a tied note is cut along its whole tie; a note that
  shares its chord with other notes moves to a voice of its own to be
  shortened. A pedal-down mark goes just before the chord that is struck, and a
  pedal-up mark where the released note used to end (Requirement 23.4). A
  release with `hand` shortens that hand's note; the pedal-down mark goes where
  the right-hand chord that records it was struck, even when that chord handed
  all its notes to the left hand.

A tied note is edited along its whole tie. Each rewritten chord gets one
`<direction><words>` before it with the `moveLabel` of each move, spelled for the
key signature. `{ directions: false }` leaves the words out; the app uses it for
the stitched score it draws, which has its own stitch marks. Everything else in
the file is left as it was. A rewrite with no moves returns the original text.

**MIDI export** builds a new `Midi`: the notes of `performedNotes` (so rolls go
bottom to top about 40 ms per note, an early lowest note starts a sixteenth
before the beat, and a released note keeps its full length), right hand on
track 0 ("Right hand") and left hand on track 1 ("Left hand"), the tempo, and a
time-signature event wherever the bar length changes. A pitch struck again
while it still sounds in the same hand is cut at the new onset, and two copies
starting together become one, because a MIDI track cannot hold one pitch twice
at once.

### `src/audio/player.ts`

```typescript
export interface PlayerAPI {
  setScore(moments: Moment[], timing?: ScoreTiming, rewrite?: RewriteResult): void;
  play(onBeat?: (bar: number, beat: number) => void): Promise<void>;
  stop(): void;
  readonly isReady: boolean;
}

export function createPlayer(options?: PlayerOptions): PlayerAPI;
export function schedulePlayback(moments: Moment[], timing?: ScoreTiming, rewrite?: RewriteResult): PlaybackSchedule;
export class AudioContextSuspendedError extends Error {}
```

Views use `PlayerAPI`; `src/audio/fakePlayer.ts` (`createFakePlayer`, moved by
hand with `advance()`) stands in for it in tests.

`schedulePlayback` is pure. Without `rewrite` every note sounds on its beat.
With `rewrite` the notes come from `performedNotes`, so a stitched score is
played as the rewrite asks. The beats the screen follows stay on the written
beats.

The real player uses Tone.js with 30 Salamander Grand Piano samples (CC BY 3.0,
credit in `docs/sources/README.md` and the Sources dialog), served from
`samples/audio/salamander/` under `import.meta.env.BASE_URL`. Tone.js is
imported when a score is set; `Tone.Sampler` fetches the samples on the first
`play()`. Notes go on Tone's Transport, so `stop()` cancels notes not yet
sounded, and `onBeat` fires through `Tone.Draw`. `play()` calls `Tone.start()`
before it waits for anything, so it must run inside the click; if the context
is still suspended it rejects with `AudioContextSuspendedError`.

### `src/components/HandInput.tsx`

```typescript
type HandInputProps = {
  onChange: (profile: UserProfile) => void;  // every valid change
  initialProfile?: UserProfile;              // DEFAULT_PROFILE: 20.1 cm, conventional
};
export function validateSpan(text: string): { ok: true; value: number } | { ok: false; message: string };
export function keyboardName(keyboard: KeyboardSize): string;  // "conventional keyboard", "DS6.0 keyboard"
```

A number field (`input.span-input`, 10.0 to 30.0 cm, step 0.1); outside the
range an inline message with `role="alert"` and no `onChange`. Two preset
buttons, "Average woman, 20.1 cm" and "Average man, 22.6 cm", with "Averages of
473 adult pianists" and the Boyle, Boyle & Booker 2015 citation. A drawing and
one sentence on how to measure the 1-5 span. Radio buttons for the keyboard
size, each with a description. The octave, ninth and tenth spans for the chosen
keyboard, from `intervalSpansCm`, with the citation. It does not call
`computeHandReach`.

`XrayView` puts HandInput in the section `#hand-settings` and also renders a
span line under the top bar, "20.1 cm, conventional keyboard · Change" (using
`keyboardName`). CSS shows that line only at 1100 px wide or less. Change
scrolls to `#hand-settings` and focuses the span field (Requirement 27.5).

### `src/components/ScorePicker.tsx` and `OpenFileButton.tsx`

`ScorePicker` lists the five samples from `src/views/samples.ts` as buttons
(title, composer, bars; the one on screen is pressed), then an "Open MusicXML or
MIDI" button, the accepted extensions, the loading line and the load error.

`OpenFileButton` is that button: a hidden file input with `accept` set to
`ACCEPTED_EXTENSIONS` and a visible button that opens it. It is used in
`ScorePicker` and again next to the score title (Requirement 27.4).

### `src/components/ScoreViewer.tsx`

```typescript
type ScoreViewerProps = {
  xmlString: string | null;      // null for MIDI: a piano roll is drawn
  moments: Moment[];
  timing?: ScoreTiming;
  barOrder: number[];            // measure i of the drawing is barOrder[i]
  singleStaff: boolean;
  voiceHands?: VoiceHands;       // hand of each printed staff and voice
  overlays: AssessedChord[];
  selectedId: string | null;
  playingIds: ReadonlySet<string>;
  stitches: StitchAnnotation[];
  spelling: Spelling;
  onSelect: (id: string) => void;
  onRenderError?: (err: Error) => void;
};
export function scrollTargetFor(box, content, scroller, view): { top?: number; left?: number } | null;
```

OSMD is imported on demand. After drawing, the viewer walks
`GraphicSheet.MeasureList`, maps each notehead to a chord id (bar from
`barOrder`, beat from `relInMeasureTimestamp`, hand from `voiceHands`, or from
middle C in a one-staff score; grace notes, rests and tie continuations are
skipped) and keeps the noteheads and their boxes. It colours the noteheads of
problem chords in the SVG. A layer over the notation draws a solid mark (too
wide) or dashed mark (a stretch) under each problem chord with a text label, a
ring round the selected chord, a glow on the playing chord and the stitch
marks. A rolled chord is not marked. Clicks select the nearest chord. The score
is one tab stop: left and right arrows move between chords, up and down switch
hands, Home and End go to the first and last. The score is drawn again when its
width changes. For MIDI files a piano roll is drawn instead.

Scrolling (Requirement 27.6):

- The notation scrolls inside `.score-scroll`, within the score area, so every
  system can be reached while the hand panel stays below.
- When more of the score is below the visible part, a strip "More of the score
  below ↓" appears under the notation (never over it). Pressing it scrolls down
  by 80% of the visible height.
- When the selected chord changes, `scrollTargetFor` (pure) works out where to
  scroll so the chord's box is in sight with 40 px of room for its stitch mark;
  a chord out of sight is placed about a third of the way down. Reduced motion
  scrolls without animation.

OSMD draws a chord that has one cross-staff note (a hand-off) on one staff, so
such a chord may be found under the other hand's id; the stitch mark falls back
to that position.

### `src/components/SkeletonHand.tsx` and `handPose.ts`

```typescript
type SkeletonHandProps = {
  pitches: MidiPitch[] | null;   // struck notes plus the held notes that widen the grip
  hand: Hand;
  reach: HandReach;
  keyboard: KeyboardSize;
  status: ReachStatus;
  rolled: boolean;
  shortfallCm: number;
  caption: string;               // text equivalent, also the SVG's label
  controls?: ReactNode;          // the Right hand / Left hand toggle
  reducedMotion?: boolean;
};
```

`handPose.ts` (pure) lays out a right hand seen from above, mirrored for the
left: fingertips on the key centres from `keyCenterPositionCm`, fingering by
chord width, knuckles that spread with the stretch, metacarpals, carpal bones,
radius and ulna. The little finger keeps the melody (right hand) or the bass
(left hand). When a chord is too wide, the thumb side stops at
`maxCenterToCenterCm(reach)`, the missed keys are marked, cracks are drawn at
the widest gap and the gap is labelled with the shortfall ("1.4 cm short"). A
tendon line between thumb and little finger sags at rest and is taut at the
limit. Poses blend over 240 ms; with reduced motion the hand jumps.

The caption (`handCaption` in `handView.ts`) names the hand, bar ("pickup" for
the pickup), beat and notes, then one of: the release sentence
(`releaseCaption`), the lowest-note-early sentence (`earlyNoteCaption`), the roll
sentence, "This chord is too wide while A♭3 is still held. Your span of 20.1 cm
is 2.7 cm short.", the stretch sentence, or "Fits your 20.1 cm span
comfortably." For a hand-off it adds `handOffCaption` before that: the receiving
hand reads "Left hand, bar 1, beat 2: A3. The left hand takes A3, so the right
hand can keep holding D5, the melody. Fits your 18.0 cm span comfortably." (with
"Still holding C3." after the notes when it holds something), and the giving hand
reads "Right hand, bar 1, beat 2: no new notes, still holding F♯4, D5. The left
hand takes A3, so the right hand can keep holding D5, the melody." A hand with
nothing to play or hold reads "Left hand, bar 2, beat 1: no notes here in this
version."

`XrayView` reads the selection with `parseChordId`, picks the hand
(`state.shownHand ?? defaultHand(...)`), and passes `handAtMoment`'s pitches,
status, shortfall and rolled flag to `SkeletonHand`. Before this change the hand
was drawn only for a selected chord that existed in the version shown, so a
change whose right-hand chord had handed every note away looked empty, and
pressing Left hand with that chord selected jumped to the first chord of the
score (the pickup). The score marks the chord of the hand that is shown
(`ScoreViewer`'s `markedId`) while the change list and stitch marks keep the
selected change.

### `src/components/ProblemList.tsx`

```typescript
type ProblemBar = {
  bar: number;
  hand: Hand;
  status: 'strain' | 'unreachable';
  chordId: string;        // the chord that misses by most, else the first
  chordCount: number;
  shortfallCm: number;
  held: MidiPitch[];      // held notes that widen the chosen chord
};
export function problemBars(chords: AssessedChord[]): ProblemBar[];
export function problemText(p: ProblemBar, spelling?: Spelling): string;
```

`problemBars` groups problem chords by bar, hand and status, in score order; a
bar with chords of both kinds gives one item of each, and a rolled chord is not
a problem. The list is a real `<ul>` of buttons ("too wide, 1.4 cm short, while
C3 is still held"); choosing one selects the bar's chosen chord.

The right panel's first heading comes from `problemsHeading` in `XrayView.tsx`
(Requirement 27.1): "Problem bars" for the original; for the stitched version
"Still a stretch" when chords remain too wide or a stretch, else "Every chord
fits" with the empty text "After stitching, every chord fits your 20.1 cm span
without a stretch." For the original with no problems the empty text is "No
problem chords. This score fits your span."

### `src/components/StitchOverlay.tsx` and `ChangeList.tsx`

`StitchAnnotation = { id, bar, beatOffset, hand, moves, undone }`.
`StitchOverlay` draws a stitch glyph above each changed chord that is not
undone, with an accessible label and the short labels. `ChangeList` lists every
change with its place ("Bar 5, left hand, beat 3"), short label, one sentence
per move and an Undo button; an undone change stays listed with "Stitch again".
Choosing a change shows the stitched version and selects the chord. The change
list does not repeat the rewrite summary; the summary appears once, in the
status line (Requirement 27.2).

### `src/components/ExportControls.tsx`

A group labelled "Save the stitched score" with Download MusicXML
(`application/xml`), Download MIDI (`audio/midi`) and Print. `XrayView` renders
it in the score toolbar as soon as a stitched version exists (Requirement 27.3).
For a score opened from MIDI, Download MusicXML is `aria-disabled` with the title
"A MIDI file can only be saved as MIDI". Files: `{name}-stitched.musicxml`,
`{name}-stitched.mid`.

### `src/components/SourcesDialog.tsx`

"Sources" in the top bar opens a dialog with the hand-span study (with a link),
the Mutopia sources and licences, and the piano-sound credit.

---

## Views

### `src/views/XrayView.tsx`

The one screen. It derives everything from `AppState` and calls the pure
helpers; it holds no reach or rewrite logic itself. It also builds the status
line, the hand caption, the span line, `problemsHeading`, and the downloads.

Status line (`role="status"`): before Stitch, "6 chords are too wide for your
20.1 cm span." (with "and N are a stretch" when there are), or "Every chord is
within reach…" / "Every chord fits your … span."; after Stitch, the summary,
for example "6 chords rewritten, melody and bass kept.", with "N changes
undone." when some are. The Stitch button is disabled and reads "No rewrites
needed" when no chord is too wide.

Choosing from the problem list or the change list selects the chord; on a phone
or tablet, where the lists are below the score, the page first scrolls back to
the score area when it is out of sight, and the viewer then scrolls the chord
into view.

### `src/views/useScoreLoader.ts`

Fetches samples from `samples/<file>` under `import.meta.env.BASE_URL`, reads
chosen files with the File API, and dispatches `load-done` with the first chord
to select, or `load-failed` with a message that names the file. A newer request
wins over one still loading.

### `src/views/usePlayback.ts`

Wraps `PlayerAPI`: play the original, the stitched version (with its rewrite,
so rolls and early notes are played as asked), or both in turn (the stitched
version starts when the original's schedule ends), and stop. Each beat updates
the position line and moves the hand to the chord its hand plays. A suspended
audio context shows "Your browser has kept sound off. Press play again to allow
it."

### `src/App.tsx`

Holds the reducer and opens `DEFAULT_SAMPLE` (the Brahms waltz) on first load.

### Screen layout (`src/styles.css`)

Dark X-ray lightbox: near-black blue, bones and keys in a cool off-white glow,
red `#ff4b4b` for too wide, amber `#ffb224` for a stretch.

- **Top bar:** the name, the tagline, and "Sources".
- **Left panel:** "Your hand" (`#hand-settings`: span field, presets with the
  study cited, how to measure, keyboard size, thresholds with the source), then
  "Score" (the five samples and "Open MusicXML or MIDI").
- **Middle:** the score title with the composer and its own "Open MusicXML or
  MIDI" button; the toolbar with Stitch (after Stitch, the Original / Stitched
  switch), Play original / Play stitched / Play both / Stop, and the "Save the
  stitched score" group once it exists; the status line and the key (too wide,
  a stretch, stitched); notices for one-staff scores and MIDI hands; the score
  area with the "More of the score below" strip; below it the skeleton hand over
  the keyboard with Right hand / Left hand and the caption.
- **Right panel:** the problem section (heading as above), then "Changes" after
  Stitch.

Sizes:

- **Desktop (wider than 1100 px):** the page fills the window height. Three
  columns of 280 px, the rest, and 300 px (260 px and 290 px at 1240 px or less,
  where the tagline is hidden). The side panels scroll on their own. The middle
  column has the header, the score area taking the remaining height, and the
  hand panel (at least 230 px, about 36% of the height).
- **Tablet (1100 px or less):** the page scrolls as a whole. The span line
  appears under the top bar. The middle column spans the full width first; the
  left and right panels sit side by side below it. The score area is 38% of the
  viewport height (at least 260 px) and the hand panel 250 px, so the keyboard
  and hand are on the first screen of a 4:3 tablet.
- **Phone (700 px or less):** one column: the score and hand first, then the
  left panel, then the right panel. The score area is 32% of the viewport
  height (at least 250 px), the hand panel 285 px, the four playback buttons
  share one row, the title wraps, and the hand's side panel moves under the
  drawing, so the hand's caption is on the first screen of a 390x844 phone.
- **Print:** only the notation, in black on white.

---

## Data Models

```typescript
// src/engine/types.ts
type MidiPitch = number;                       // 60 = C4
type Hand = 'right' | 'left';
type KeyboardSize = 'conventional' | 'DS6.0' | 'DS5.5';
type Note = { pitch: MidiPitch; durationBeats: number };
type Chord = { hand: Hand; notes: Note[]; beatOffset: number };
type Moment = { bar: number; beatOffset: number; right: Chord | null; left: Chord | null };
type ReachStatus = 'comfortable' | 'strain' | 'unreachable';
type HandReach = { justReachableCm: number; comfortableCm: number };  // both the user's span

type RewriteMove =
  | { kind: 'hand-off'; pitch: MidiPitch; toHand: Hand; reason: string;
      underHeld?: MidiPitch }   // the held right-hand melody the note was struck under
  | { kind: 'drop-double'; pitch: MidiPitch; reason: string }
  | { kind: 'roll'; reason: string; bassFirst?: MidiPitch }   // bassFirst: lowest note early
  | { kind: 'octave-shift'; pitch: MidiPitch; semitones: number; reason: string }
  | { kind: 'omit'; pitch: MidiPitch; reason: string }
  | {
      kind: 'release-held';
      hand?: Hand;               // the hand that lets go, when it is the other hand
      pitch: MidiPitch;          // the held note, after any octave shift
      fromBar: number;           // where it was struck
      fromBeatOffset: number;
      atBeatOffset: number;      // where the finger lets go: this chord's beat
      keptBeats: number;         // quarter notes held by the finger
      reason: string;
    };

type RewrittenChord = { original: Chord; rewritten: Chord; moves: RewriteMove[] };
type RewrittenMoment = { bar: number; beatOffset: number; right: RewrittenChord | null; left: RewrittenChord | null };
type RewriteResult = { moments: RewrittenMoment[] };

type ChordOverlay = { bar: number; beatOffset: number; hand: Hand; status: ReachStatus };
type UserProfile = { span15Cm: number; keyboard: KeyboardSize };   // span validated to [10.0, 30.0]
type ScoreFile = { name: string; source: 'builtin' | 'upload'; xmlString?: string; midiBuffer?: ArrayBuffer };
type BarTiming = { bar: number; beats: number };                   // beats in quarter notes
type ScoreTiming = { bars: BarTiming[]; bpm: number };

// src/engine/xray.ts
type HandsReach = Record<Hand, HandReach>;
type AssessedChord = ChordOverlay & {
  id: string;                // "bar:beatOffset:hand"
  shortfallCm: number;       // beyond the just-reachable limit, held notes included; 0 when it fits
  held?: MidiPitch[];        // held notes at the edge of the grip that make it worse
  released?: RewriteMove[];  // release-held moves of this chord in the stitched version
  rolled: boolean;           // the rewrite rolls it and it is still too wide to hold
  earlyNote?: MidiPitch;     // lowest note early: the note taken before the beat
};
type ChordChange = { id: string; bar: number; beatOffset: number; hand: Hand; chord: RewrittenChord };
type RewriteSummary = { chordsChanged: number; notesLeftOut: number; melodyKept: boolean; bassKept: boolean };

// src/engine/performance.ts
type PerformedNote = { hand: Hand; pitch: MidiPitch; beat: number; durationBeats: number };

// src/components/StitchOverlay.tsx and ProblemList.tsx (UI types)
type StitchAnnotation = { id: string; bar: number; beatOffset: number; hand: Hand; moves: RewriteMove[]; undone: boolean };
type ProblemBar = { bar: number; hand: Hand; status: 'strain' | 'unreachable'; chordId: string; chordCount: number; shortfallCm: number; held: MidiPitch[] };
```

`ChordOverlay`, `UserProfile`, `ScoreFile` and `ScoreTiming` are plain data
with no React or browser dependency and live in `src/engine/types.ts`.
`StitchAnnotation` and `ProblemBar` are UI types and live in their component
files. `LoadedScore` (file, parsed result, title, composer, spelling) lives in
`src/score/loadScore.ts`.

---

## Correctness Properties

*A property is a statement that must hold for every valid input, checked by
fast-check with generated inputs rather than a few examples.*

Each numbered property's tests carry the comment
`// Feature: score-xray, Property N: <title>`.

### Property 1: Reach after rewriting

*For any* chord, span in [14, 28] cm and keyboard, the rewritten chord fits the
hand when its two outer notes alone fit. *For any* score and spans for each
hand, every chord of the rewritten score as played (handed-off notes in the hand
that plays them) fits that hand, except where the original chord's outer notes
alone exceed the reach. On the five samples, no chord of the stitched version
is too wide to hold except one the rewrite rolls.

**Tested in:** `src/engine/rewriter.test.ts`; samples in `src/score/roundTrip.test.ts`.
**Validates: Requirements 13.1, 13.2**

### Property 2: Melody preservation

*For any* right-hand chord, its highest note is kept when it fits alone. *For
any* score, the original highest right-hand note at each moment is still played
by the right hand, **unless the right hand still holds a higher note with its
fingers at that moment** (in the rewrite as written), which is then the melody
and stays under the finger.

The score-level form without the "unless" held until run 19 and no longer
holds, on purpose. A teacher never lets go of a held melody to the pedal
(Requirement 28.1), so when the right hand cannot reach the notes it strikes
under its held melody, the left hand plays them (Requirement 28.2), and the
right hand strikes nothing at that moment.

Counterexample to the old form (Brahms Op. 118 No. 2, bar 1, 18.0 cm,
conventional keyboard): the right hand holds F#4 D5 (half notes from beat 1)
and strikes A3 on beat 2; the left hand struck A1 on beat 1 for a quarter and
is free. A3 to D5 is an eleventh. Before run 19 the engine let go of D5 to the
pedal and the right hand played A3; now the left hand plays A3 and the right
hand keeps D5. The highest note the right hand strikes on beat 2, A3, is not
played by the right hand, but the melody D5 is. A random case the property test
found: R.H. C3 half note and C#4 sixteenth on beat 2.5 (C3 is shifted up to C4),
then C3 sixteenth on beat 3.5, at 14 cm; the left hand takes C3 under the held
C4.

**Tested in:** `src/engine/rewriter.test.ts` (the narrower property and the
Brahms case as an example).
**Validates: Requirements 14.1, 14.3, 14.4**

### Property 3: Bass preservation

*For any* left-hand chord, its lowest note is kept when it fits alone. *For any*
score, the original lowest left-hand note at each moment is still played by the
left hand.

**Tested in:** `src/engine/rewriter.test.ts`.
**Validates: Requirements 14.2, 14.3**

### Property 4: Pitch-class conservation

*For any* chord rewritten without an `omit` move, the pitch classes across both
hands are unchanged. *For any* score, every pitch class sounding at a moment
still sounds after the rewrite unless the engine recorded it as omitted. Helper
properties cover `samePitchClasses`, `chordTones` and `isOmittable`.

**Tested in:** `src/engine/rewriter.test.ts`.
**Validates: Requirements 15.1, 15.4**

### Property 5: Third and seventh protection

*For any* chord of three or more notes, a note removed by `omit` is never 3, 4,
10 or 11 semitones above the lowest note of the chord it left. *For any* minor
triad with an octave doubling, the third is never omitted.

**Tested in:** `src/engine/rewriter.test.ts` (the harmony of both hands in
`src/engine/teacherRules.test.ts`, see below).
**Validates: Requirements 15.2, 15.3, 15.4**

### Property 6: No-op on fitting scores

*For any* chord that already fits, `rewriteChord` returns no moves and an
identical chord. *For any* score in which every chord fits, `rewriteScore`
returns it unchanged.

**Tested in:** `src/engine/rewriter.test.ts`.
**Validates: Requirements 16.1, 16.2, 16.3**

### Property 7: Monotonicity

*For any* chord and spans `small ≤ large`: if it fits at `small` it fits at
`large`, and the rewrite at `large` has no more `omit` moves. *For any* score in
which no hand holds a note into its own next chord, the rewrite at `large`
changes no more chords than at `small`. In the reach model, `justReachableCm`
and `comfortableCm` never decrease as the span grows, on every keyboard.

**Tested in:** `src/engine/rewriter.test.ts`, `src/reach/reachModel.test.ts`.
Scores with held notes are covered by the held-notes monotonicity property below.
**Validates: Requirements 17.1, 17.2, 17.3, 17.4**

The held-notes form, "a larger span never leaves more chords too wide than a
smaller span, not counting rolled chords", was narrowed in run 19. With the
melody rule (Requirement 28.1), a right-hand chord whose own notes fit but that
its held melody keeps out of reach is left as written when the left hand cannot
take the notes under the melody. At a smaller span the same notes can be too
wide by themselves, and the engine rolls them, which the count leaves out.

Counterexample (14.0 and 17.9 cm, conventional keyboard; kept as an example in
`src/engine/heldNotes.test.ts`): R.H. G3 half note on beat 1; G3 eighth and
G#5 half note on beat 1.5; G#4 and G3 eighths on beat 2. On beat 2, at 14.0 cm
G3-G#4 (a minor ninth) is too wide by itself and the chord is rolled; at
17.9 cm it fits, but the hand still holds G3 and G#5, and G#5 is the melody, so
the chord is left too wide. The larger span leaves one more chord too wide.
What holds, and is tested at 30,000 runs: a larger span never leaves more
chords too wide, not counting rolled chords and right-hand chords whose struck
notes fit by themselves under a held melody.

### Property 8: Idempotence

*For any* chord whose first rewrite fits, rewriting it again changes nothing.
*For any* score whose rewrite, as written, leaves no chord too wide (held notes
included), rewriting that written score again gives no moves and the same score.

**Tested in:** `src/engine/rewriter.test.ts`.
**Validates: Requirements 18.1, 18.2**

### Property 9: Duration invariance

*For any* chord with mixed note lengths, every note that survives a rewrite
keeps its `durationBeats`. *For any* score, every surviving note keeps its
duration, including notes handed to the other hand.

**Tested in:** `src/engine/rewriter.test.ts`.
**Validates: Requirements 19.1, 19.3**

### Property 10: MusicXML round-trip fidelity

*For any* generated two-staff MusicXML score of one to four bars,
`parseMusicXml` reads back the moments it was written from. *For
any* such score and spans, exporting the rewrite with `exportMusicXml` and
reading it again gives `writtenMoments` of the rewrite and the same timing.

**Tested in:** `src/score/exporter.test.ts`.
**Validates: Requirements 12.2, 12.3**

### Property 11: MIDI round-trip fidelity

*For any* generated score, timing and spans, `exportMidi` of the rewrite read
back with `parseMidiScore` gives the same notes as `performedNotes` (after the
one-pitch-at-a-time rule), with starts and lengths within one tick.

**Tested in:** `src/score/exporter.test.ts`.
**Validates: Requirements 12.4**

### Property 12: Input validation covers all out-of-range spans

*For any* number below 10.0 or above 30.0, `validateSpan` rejects it with a
message; *for any* number in [10.0, 30.0] it accepts it.

**Tested in:** `src/components/HandInput.test.tsx`.
**Validates: Requirements 3.1, 3.5**

### Property 13: Problem list completeness

*For any* set of assessed chords, `problemBars` lists exactly the bars, hands
and statuses that have a chord that is a stretch or too wide, once each, with
their chord counts, and the rendered list has one item per problem bar. *For any*
score and spans, the problem bars of `assessScore` are exactly those bars, and
no bar with only comfortable chords is listed. The sample test checks the same
on the five samples at 17.0, 18.0, 20.1 and 22.6 cm.

**Tested in:** `src/components/ProblemList.test.tsx`,
`src/score/problemBarsProperty.test.ts`; samples in `src/score/sampleReach.test.ts`.
**Validates: Requirements 7.6**

### Further property tests

These have no number but run with the others:

| Topic | What holds for every input | File |
|---|---|---|
| Held notes | A chord still too wide after the rewrite is one no move can cure (its held note could not be released, or nothing helps) | `src/engine/heldNotes.test.ts` |
| Held notes | A chord that releases held notes fits, and would not fit with one of them held again | `src/engine/heldNotes.test.ts` |
| Held notes | A released note keeps its full length in the sounding score and is written shorter, to where the finger lets go | `src/engine/heldNotes.test.ts` |
| Held notes | A score where every chord, held notes included, is within reach is returned unchanged | `src/engine/heldNotes.test.ts` |
| Held notes | A larger span never leaves more chords too wide, held notes included, not counting rolled chords and right-hand chords whose own notes fit under a held melody (narrowed in run 19, see Property 7) | `src/engine/heldNotes.test.ts` |
| Performance | Every note is played once and ends where it was written to end; rolled notes start in pitch order one roll step apart; an early lowest note starts at most a sixteenth early and never before the hand's previous chord; chords without a roll start on the beat | `src/engine/performance.test.ts` |
| Reach model | A shortfall of at most 0.25 cm is strain on every keyboard; every chord has a span at which it is comfortable, and every larger span too; comfortable never exceeds just-reachable; a single note is always comfortable; `formatCm` rounds to the nearest tenth, ties up | `src/reach/reachModel.test.ts` |
| Teacher rules | No released right-hand note is the right hand's highest note at that moment (the melody); a lowest note is taken early only when nothing of that hand sounds in the sixteenth before the beat; hand-off only to a free hand (free once it has let go of its held notes for the pedal) that can still reach what it plays next; a roll only on a sustained chord or as the last resort; a drop-double note still sounds in another octave; the third and seventh of the harmony at each moment (both hands) still sound; an octave shift stays inside the hand and does not cross the other hand | `src/engine/teacherRules.test.ts` |
| Undo and statuses | Undoing every change gives back the original score; rolled chords are marked and every other chord is within reach | `src/engine/xray.test.ts` |
| Hand pose | Distinct fingers in order, thumb first; the view holds every bone and the gap; every coordinate is finite | `src/components/handPose.test.ts` |
| Player | Every note of every chord is in the schedule, in order of onset | `src/audio/player.test.ts` |

### Run counts

- The properties in `src/engine/` and `src/reach/` take their run count from
  `runs(n)` in `src/testRuns.ts`; `n` is the committed count in the test file
  (100 to 500). The environment variable `FC_RUNS`, when it is a positive whole
  number, replaces every `n`.
- `npm run test:long` runs `src/engine` and `src/reach` with `FC_RUNS=30000`.
  The latest recorded run (2026-12-01, 54 properties, all pass) is in
  `docs/review/long-property-run.md` (Requirement 26).
- The properties in `src/score/`, `src/components/` and `src/audio/` pass a
  fixed `numRuns` (200 or 300) and run at that count in every mode.

---

## Error Handling

| Failure | Location | Behaviour |
|---|---|---|
| Sample fetch fails (404 or other) | `useScoreLoader` → `ScorePicker` | Inline error names the file; pressing the piece again retries; the current score stays |
| MusicXML / .mxl / MIDI cannot be read | `loadScore.ts` → `ScorePicker` | `ParseError` with a message that names the file and the problem; the current score stays |
| Wrong file type | `OpenFileButton` / `loadScore.ts` | `accept` filters the chooser; other types get "OsteoChord reads MusicXML (.xml, .musicxml, .mxl) and MIDI (.mid, .midi) files." |
| OSMD cannot draw the score | `ScoreViewer` `onRenderError` | "Could not draw this score" with a pointer to choose another piece; cleared when the version or score changes |
| Stitched score cannot be patched | `XrayView` | `ExportError` caught; the original is drawn with a message |
| Audio context suspended | `player.ts` → `usePlayback` | "Your browser has kept sound off. Press play again to allow it." |
| No chord too wide | `XrayView` | Stitch is disabled and reads "No rewrites needed" |
| MusicXML download for a MIDI score | `ExportControls` | Button `aria-disabled`, title "A MIDI file can only be saved as MIDI" |

---

## Testing Strategy

### Unit and example tests

| Code | Tests |
|---|---|
| `src/reach/reachModel.ts`, `geometry.ts` | `src/reach/reachModel.test.ts`, `src/reach/formatCm.test.ts` |
| `src/engine/rewriter.ts` | `rewriter.test.ts`, `heldNotes.test.ts`, `teacherRules.test.ts` |
| `src/engine/resolve.ts`, `timing.ts`, `performance.ts`, `xray.ts`, `describe.ts` | `resolve.test.ts`, `timing.test.ts`, `performance.test.ts`, `xray.test.ts` |
| `src/score/musicXmlParser.ts`, `midiParser.ts`, `loadScore.ts` | `musicXmlParser.test.ts`, `midiParser.test.ts`, `loadScore.test.ts` |
| `src/score/exporter.ts` | `exporter.test.ts`, `exporterHeldAndRoll.test.ts`, `roundTrip.test.ts` |
| Samples | `samples.test.ts`, `sampleReach.test.ts`, `problemBarsProperty.test.ts`, `src/views/samples.test.ts` |
| `src/audio/player.ts` | `src/audio/player.test.ts` (the schedule; the Tone.js player is not run) |
| Components | `HandInput.test.tsx`, `ProblemList.test.tsx`, `ScoreViewer.test.tsx`, `SkeletonHand.test.tsx`, `StitchOverlay.test.tsx`, `handPose.test.ts` |
| Hand panel | `src/engine/handView.test.ts` (one hand at one beat, captions, bar names), `src/views/handOffView.test.ts` (every hand-off in the five samples at 15.0, 18.0, 20.1 and 22.6 cm), `src/views/handPanel.test.tsx` (the screen: selection, buttons, pickup) |
| Views | `appState.test.ts`, `usePlayback.test.tsx`, `src/App.test.tsx` |

`src/reach/` and `src/engine/` tests run in Node. Tests that need `DOMParser`
and `XMLSerializer` and the component tests run in jsdom
(`// @vitest-environment jsdom`), with `@testing-library/react` and OSMD mocked.
`src/App.test.tsx` runs the whole screen: the Brahms default at 20.1 cm, Stitch
with "6 chords rewritten, melody and bass kept." once, in the status line, the
panel headings, the toolbar downloads, the span line and Change, and undo.
`ScoreViewer.test.tsx` covers `scrollTargetFor`, `HandInput.test.tsx` covers
`keyboardName`, and `xray.test.ts` covers `noteName` and `asciiAccidentals`.
Held notes, release and roll in the exporter are covered by
`exporterHeldAndRoll.test.ts`; playback of rolls and early notes by
`performance.test.ts`, `player.test.ts` and `usePlayback.test.tsx`.

Run with `npm test` (watch) or `npm run test:run` (once). Property tests run the
same way; `npm run test:long` runs the engine and reach properties at 30,000.

### Sample check against Mutopia MIDI

`src/score/samples.test.ts` compares each of the five samples with Mutopia's
MIDI of the same LilyPond source (`docs/sources/*.mid`), using
`src/score/sampleCheck.ts`: the measure count, and the onset and pitch of every
note per printed staff, with grace notes and the seven-in-two run of the
Raindrop sample allowed for. The Kiro hook
`.kiro/hooks/sample-check-on-save.json` runs this test whenever a file in
`public/samples/` is saved.

### Change report and voicing reviewer

`npm run report` (`scripts/change-report.ts`) writes
`docs/review/change-report.md`: every chord the engine changes in the five
samples at 15.0, 18.0, 20.1 and 22.6 cm, with the held notes, the other hand,
the moves and their reasons. Note names in this file are ASCII (Ab2, F#3)
through `asciiAccidentals`; the screen uses ♭ and ♯ (Requirement 27.7). The
read-only custom agent `.kiro/agents/voicing-reviewer.json` judges every change
in the report against the LilyPond sources, as a piano teacher would; its
reviews are in `docs/review/voicing-review*.md`. Its prompt carries the two
teacher rules (Requirement 28). With them, round 8 (run 19) rejected 2 rows,
the five-note roll in Chopin Op. 28 No. 20 bar 2 beat 3 at 15.0 and 18.0 cm,
which led to the octave-shift rule for a key the same hand strikes again and
sustains; round 9 rejected none (`docs/review/voicing-review-round-9.md`). The same
report generator runs on 20 holdout pieces from MIDI (`--midi`); the latest
measurement is `docs/review/holdout-report.md` and `holdout-review.md` (run 20),
the run-19 one is kept as `holdout-report-run19.md` and `holdout-review-run19.md`,
the run-18 one as `holdout-report-run18.md` and `holdout-review-run18.md`.
Round 10 (run 20) rejected none, after the held-melody octave-shift ceiling and
the fewer-releases hand-off (`docs/review/voicing-review-round-10.md`).
Round 11 reran the reviewer on the same report (`npm run report` run by the
agent) and rejected none of 373 changes (`docs/review/voicing-review-round-11.md`,
also `docs/review/voicing-review.md`).

### Browser check with Playwright MCP

Kiro opened the app with the Playwright MCP server
(`.kiro/settings/mcp.json`, headless, isolated profile) at 1440×900, 1024×768
and 390×844 and saved `docs/screenshots/desktop.png`, `tablet.png`,
`phone.png` and `after-stitch.png`. In run 22 it reproduced the hand-off fault
(Brahms Op. 118 No. 2 at 18.0 cm, "Bar 1, right hand, beat 2 · L.H. takes A3"),
looked at the panel after each fix, and saved `docs/screenshots/hand-off.png`
(that change selected in the stitched view) and a new `after-stitch.png`.

### musicxml-checks power

`powers/musicxml-checks` is a Kiro power with two skills (writing-musicxml,
checking-a-transcription) and an MCP server with `compare_musicxml_to_midi`,
`check_measure_timing` and `chord_reach`. Its output on all five samples is in
`docs/review/power-check.md`.

---

## Sample MusicXML Files

Five excerpts in `public/samples/`, listed in `src/views/samples.ts`. Each was
transcribed by Kiro into MusicXML from the Mutopia Project LilyPond source in
`docs/sources/` and is checked note for note against Mutopia's MIDI of the same
source by `src/score/samples.test.ts`. All have two staves and carry
`<work-title>`, `<creator type="composer">`, `<rights>`, the edition and the
Mutopia ID in their header, so the screen shows the title and composer. The
reach facts below are asserted in `src/score/sampleReach.test.ts` (conventional
keyboard).

### `brahms-op39-no15.xml` (the default)

- **Piece:** Brahms, Waltz in A-flat major, Op. 39 No. 15. Mutopia 794,
  typeset by Brian D. Rude from the Joseffy edition, public domain.
- **Bars:** 1–16. 3/4, four flats, tempo 116.
- **Reach:** at 20.1 cm six left-hand tenths are too wide, on beat 3 of bars 5,
  6, 7, 13, 14 and 15 (A♭2–E♭3–C4 is 2.65 cm short, G2–F3–B3 1.50 cm), and no
  chord is a stretch. At 18.0 cm the same six are too wide and eight chords are
  a stretch. At 22.6 cm none is too wide and the six are a stretch (A♭2–C4 is
  0.15 cm short, inside the 0.25 cm edge of reach).
- **Stitch at 20.1 cm:** "6 chords rewritten, melody and bass kept." Each drops
  the doubled C4 or B3, which the right hand also plays.

### `chopin-op28-no15.xml`

- **Piece:** Chopin, Prelude in D-flat major, Op. 28 No. 15 ("Raindrop").
  Mutopia 471, typeset by Magnus Lewis-Smith from the Peters edition, public
  domain.
- **Bars:** 1–12. 4/4, five flats. Grace notes in bars 4 and 11 and a run of
  seven eighths in the time of two in bar 4. Left-hand notes printed on the
  upper staff in bars 3, 4, 7 and 8 are read as left hand.
- **Reach:** the left-hand D♭3–C♭4–F4 in bar 9, beat 4, is too wide from 17.0 to
  20.1 cm (2.65 cm short at 20.1 cm) and a stretch at 22.6 cm. In bars 3 and 7
  the left hand holds B♭4 while it plays A♭3 eighths below it: too wide at 17.0
  and 18.0 cm, a stretch at 20.1 cm.

### `rachmaninoff-op3-no2.xml`

- **Piece:** Rachmaninoff, Prelude in C-sharp minor, Op. 3 No. 2. Mutopia 2033,
  from the Bosworth (1896) and Universal Edition (1910) editions, CC BY-SA 4.0.
- **Bars:** 1–13, with the pickup as measure 1. 4/4, four sharps.
- **Reach:** no chord is too wide by itself. Every problem is a long bass or
  inner note the hand still holds while it strikes chords above it, such as C♯1
  held from bar 2 under the left-hand chord at bar 3, beat 1.5. 64 chords are
  too wide at 18.0 cm, 63 at 20.1 cm and 62 at 22.6 cm, and 148 at 15.0 cm
  (`docs/review/change-report.md`).

### `chopin-op28-no20.xml`

- **Piece:** Chopin, Prelude in C minor, Op. 28 No. 20. Mutopia 472, Peters
  edition, public domain.
- **Bars:** the whole prelude, 13 bars. 4/4, three flats.
- **Reach:** three right-hand ninths (bar 2 beat 3, bar 6 beat 2, bar 10 beat
  2) are too wide at 18.0 cm and a stretch at 20.1 cm.

### `brahms-op118-no2.xml`

- **Piece:** Brahms, Intermezzo in A major, Op. 118 No. 2. Mutopia 535, Simrock
  edition (1892), public domain.
- **Bars:** pickup (measure 0) and bars 1–16. 3/4, three sharps.
- **Reach:** the right-hand F♯4–A5 at the start of bars 2 and 10 is 0.35 cm short
  at 20.1 cm (too wide) and a stretch at 22.6 cm. In bars 1, 5, 9 and 13 the
  right hand holds D5 while it plays below it, which is too wide at both 20.1
  and 22.6 cm.

Credits and licences for all five are in `docs/sources/README.md` and in the
Sources dialog.
