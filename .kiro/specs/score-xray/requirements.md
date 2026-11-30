# Requirements Document

## Introduction

The score-xray feature is the complete user-facing flow for OsteoChord. It
covers every step a pianist takes from measuring their hand to exporting a
rewritten score they can play without strain: hand-span entry, score loading,
visual X-ray marking of unreachable chords, single-button rewriting (stitching),
side-by-side playback comparison, and MusicXML / MIDI export.

The feature builds on existing pure-TypeScript modules (`src/reach/` and
`src/engine/`) and wires them to a React UI, an OpenSheetMusicDisplay score
renderer, and a Web Audio player. All processing happens in the browser; no
user data is ever sent to a server.

All numeric span thresholds are taken exclusively from:
Boyle, Boyle & Booker, "Pianist hand spans: gender and ethnic differences and
implications for piano playing", Proceedings of the 12th Australasian Piano
Pedagogy Conference, Melbourne, 2015
(hereafter "the paper").

---

## Glossary

- **App**: The OsteoChord static web application running in the browser.
- **HandSpanInput**: The React component that collects the user's 1-5 span in
  centimetres and their chosen keyboard size.
- **KeyboardSize**: One of `conventional` (16.5 cm octave), `DS6.0` (15.2 cm),
  or `DS5.5` (14.1 cm), as defined in the paper.
- **ScoreLoader**: The component and associated score-module code responsible
  for accepting file input and built-in excerpts, parsing them, and producing
  a `Moment[]` array.
- **MusicXmlParser**: The module in `src/score/musicXmlParser.ts` that wraps
  OSMD and converts a MusicXML document into the engine's `Moment[]` structure.
- **MidiParser**: The module in `src/score/midiParser.ts` that converts a
  MIDI file into `Moment[]`.
- **Moment**: A simultaneous snapshot of left- and right-hand chords at one
  beat offset in one bar, as defined in `src/engine/types.ts`.
- **ReachStatus**: One of `comfortable`, `strain`, or `unreachable`, as
  computed by `assessChord` in `src/reach/reachModel.ts`.
- **XrayView**: The React view that renders the score with reach-status colour
  overlays and the skeleton-hand animation.
- **SkeletonHand**: The SVG or WebGL component that animates a hand skeleton
  over a piano-keyboard diagram.
- **StitchOverlay**: The React component that renders stitch annotations on
  the score for each applied rewrite move.
- **RewriteEngine**: The functions `rewriteChord` and `rewriteScore` exported
  from `src/engine/rewriter.ts`.
- **RewriteMove**: One of the five atomic changes the RewriteEngine can make
  to a chord: hand-off, drop-double, roll, octave-shift, or omit.
- **Player**: The module in `src/audio/player.ts` that drives Web Audio
  playback using a free piano sample set.
- **Exporter**: The module in `src/score/exporter.ts` that serialises a
  rewritten score to MusicXML and MIDI for download.
- **ProblemBar**: Any bar that contains at least one chord whose `ReachStatus`
  is `strain` or `unreachable`.
- **JustReachableLimit**: The widest physical chord span (in cm) the user can
  cover with strain, equal to the user's raw 1-5 span. Computed by
  `computeHandReach` in `src/reach/reachModel.ts`.
- **SampleExcerpt**: One of the three built-in public-domain MusicXML files
  shipped in `public/samples/`.

---

## Requirements

### Requirement 1: Project hygiene — `.gitignore`

**User Story:** As a developer, I want a `.gitignore` file in the repository
root, so that build output and dependency directories are not accidentally
committed.

#### Acceptance Criteria

1. THE App's repository SHALL contain a `.gitignore` file at the repository
   root that excludes `node_modules/`, `dist/`, and `.DS_Store` at minimum.

---

### Requirement 2: Built-in sample MusicXML excerpts

**User Story:** As a pianist, I want to open a built-in sample piece
immediately, so that I can try the app without having my own score file.

#### Acceptance Criteria

1. THE App SHALL ship three MusicXML files in `public/samples/`:
   - `rachmaninoff-op3-no2.xml` — opening 8–16 bars of Rachmaninoff Prelude
     in C-sharp minor, Op. 3 No. 2.
   - `chopin-op28-no20.xml` — the complete Chopin Prelude in C minor,
     Op. 28 No. 20 (approximately 13 bars).
   - `brahms-op118-no2.xml` — opening 8–16 bars of Brahms Intermezzo in
     A major, Op. 118 No. 2.
2. THE App SHALL make each SampleExcerpt accessible at its `public/samples/`
   path without authentication or server-side logic.
3. THE App SHALL display the title and composer of each SampleExcerpt in the
   score-selection UI.

---

### Requirement 3: Hand-span entry

**User Story:** As a pianist, I want to enter my thumb-to-little-finger span
in centimetres with a measurement guide, and optionally choose a reduced-size
keyboard, so that the App can personalise reach limits to my hand.

#### Acceptance Criteria

1. THE HandSpanInput SHALL accept a numeric span value in the range 10.0–30.0 cm
   (inclusive), corresponding to the range found in the paper (16.3–27.4 cm),
   with a 2 cm margin on each side.
2. THE HandSpanInput SHALL display a visual ruler guide that shows the user how
   to measure the 1-5 span (outer tip of thumb to outer tip of little finger on
   a flat surface).
3. THE HandSpanInput SHALL offer a keyboard-size selector with three options:
   `Conventional (6.5 in)`, `DS6.0 (6.0 in)`, and `DS5.5 (5.5 in)`.
4. WHEN the user submits a span value and keyboard selection, THE App SHALL
   call `computeHandReach` from `src/reach/reachModel.ts` with those inputs
   and store the resulting `HandReach` for both hands.
5. IF the user submits a span value outside the range 10.0–30.0 cm, THEN THE
   HandSpanInput SHALL display an inline validation message and SHALL NOT
   proceed to score loading.
6. THE HandSpanInput SHALL display the source citation (Boyle, Boyle &
   Booker 2015) alongside any threshold number shown to the user.
7. THE HandSpanInput SHALL provide a text description of each keyboard-size
   option so the selection is understandable without prior knowledge of the
   DS-keyboard product names.

---

### Requirement 4: Score loading — built-in excerpts

**User Story:** As a pianist, I want to open one of the three built-in sample
excerpts with one click, so that I can explore the feature without uploading a
file.

#### Acceptance Criteria

1. WHEN the user selects a SampleExcerpt, THE ScoreLoader SHALL fetch the
   corresponding MusicXML file from `public/samples/` using a relative URL.
2. WHEN a SampleExcerpt is fetched successfully, THE ScoreLoader SHALL pass
   the MusicXML text to MusicXmlParser and produce a `Moment[]` array.
3. IF the fetch of a SampleExcerpt fails, THEN THE ScoreLoader SHALL display
   an error message that names the file and suggests the user try a different
   excerpt.
4. THE ScoreLoader SHALL NOT make any network request that transmits user
   data or the contents of a user-uploaded file to any server.

---

### Requirement 5: Score loading — user file upload

**User Story:** As a pianist, I want to upload my own MusicXML or MIDI file,
so that the App can analyse a piece I actually want to play.

#### Acceptance Criteria

1. THE ScoreLoader SHALL accept MusicXML files with the extensions `.xml` and
   `.mxl`, and MIDI files with the extension `.mid` or `.midi`.
2. WHEN a MusicXML file is uploaded, THE MusicXmlParser SHALL parse it into
   a `Moment[]` array with one `Chord` per simultaneous note group per hand.
3. WHEN a MIDI file is uploaded, THE MidiParser SHALL parse it into a
   `Moment[]` array using the same `Chord`, `Note`, and `Moment` types defined
   in `src/engine/types.ts`.
4. WHEN the uploaded file has two or more staves, THE MusicXmlParser SHALL
   assign each note to the hand of its voice's home staff (staff 1 right,
   staff 2 left), where the home staff is the staff on which the voice has
   most of its notes and rests, so that a note printed on the other staff
   (a cross-staff note) keeps its hand. WHEN a MIDI file is opened, THE App
   SHALL say that its hands come from its tracks.
5. WHEN the uploaded file has exactly one staff, THE MusicXmlParser SHALL
   split notes at middle C (MIDI pitch 60): notes at or above C4 go to the
   right hand, notes below C4 go to the left hand, and THE App SHALL display
   a one-time notice informing the user of this split.
6. IF the uploaded file cannot be parsed (malformed XML, unsupported MIDI
   format, or empty file), THEN THE ScoreLoader SHALL display a descriptive
   error message that states which file was rejected and what the problem is,
   and SHALL NOT crash or navigate away from the current view.
7. THE ScoreLoader SHALL process the uploaded file entirely within the browser
   using the File API; THE ScoreLoader SHALL NOT upload the file contents to
   any network endpoint.

---

### Requirement 6: Score rendering

**User Story:** As a pianist, I want to see the score rendered on screen after
loading, so that I can read the notation while the App analyses it.

#### Acceptance Criteria

1. WHEN a `Moment[]` array is available, THE App SHALL render the score using
   OpenSheetMusicDisplay (OSMD) inside the `ScoreViewer` component.
2. THE ScoreViewer SHALL display bar numbers, clefs, key signatures, and time
   signatures as rendered by OSMD.
3. THE App SHALL provide a playback button that plays the score using THE
   Player and piano samples loaded from the local sample set.
4. WHILE playback is active, THE App SHALL advance a visual cursor in the
   score to track the current position.
5. IF OSMD fails to render a score, THEN THE App SHALL display an error
   message and offer the user a way to load a different file.

---

### Requirement 7: X-ray view — chord reach overlays

**User Story:** As a pianist, I want unreachable and strained chords
highlighted on the score, so that I can immediately see which parts of the
piece I cannot play.

#### Acceptance Criteria

1. WHEN the hand-span data and score are both loaded, THE XrayView SHALL call
   `assessChord` from `src/reach/reachModel.ts` on every chord in the
   `Moment[]` array and store a `ReachStatus` for each.
2. THE XrayView SHALL mark every chord with `ReachStatus` `unreachable` with a
   red visual indicator on the rendered score.
3. THE XrayView SHALL mark every chord with `ReachStatus` `strain` with an
   amber visual indicator on the rendered score.
4. THE XrayView SHALL leave every chord with `ReachStatus` `comfortable` with
   no additional visual indicator.
5. WHEN a chord is marked unreachable or strained, THE XrayView SHALL provide
   a text label (not only colour) on or near that chord so the marking is
   perceivable without colour vision.
6. THE XrayView SHALL display a summary panel listing every ProblemBar by
   number, the hand affected, and the `ReachStatus` of its worst chord.
7. THE XrayView SHALL update all reach overlays and the ProblemBar list
   immediately whenever the user changes their span value or keyboard-size
   selection.
8. WHILE the span or keyboard selection is being changed, THE App SHALL NOT
   discard the loaded score or require the user to reload the file.

---

### Requirement 8: X-ray view — skeleton hand animation

**User Story:** As a pianist, I want to see an animated skeleton hand playing
over a piano keyboard diagram, so that I can visually understand the reach
problem.

#### Acceptance Criteria

1. THE SkeletonHand SHALL render an anatomically plausible SVG or WebGL
   hand skeleton positioned over a piano keyboard diagram.
2. WHILE the score is being reviewed, THE SkeletonHand SHALL animate to
   reflect the notes in each chord at the playback cursor position.
3. WHEN the SkeletonHand attempts to span a chord whose `ReachStatus` is
   `unreachable`, THE SkeletonHand SHALL display a visual strain indicator
   (for example, a colour change or distortion of the bone segments).
4. WHEN the SkeletonHand attempts to span a chord whose `ReachStatus` is
   `strain`, THE SkeletonHand SHALL display a lesser visual strain indicator
   distinguishable from the unreachable state.
5. WHEN the SkeletonHand is playing the rewritten score, THE SkeletonHand
   SHALL animate without displaying any strain indicator, reflecting that the
   rewritten chords fit within the user's reach.
6. WHERE the user has enabled the reduced-motion accessibility preference, THE
   SkeletonHand SHALL substitute a static frame for each chord position in
   place of frame-by-frame animation.

---

### Requirement 9: Stitch — single-button rewrite

**User Story:** As a pianist, I want to press one button to rewrite all
problem chords, so that I get a playable version of the score without manually
editing notation.

#### Acceptance Criteria

1. WHEN the user activates the "Stitch" button, THE App SHALL call
   `rewriteScore` from `src/engine/rewriter.ts` with the current `Moment[]`
   array, the computed `HandReach` for each hand, and the selected
   `KeyboardSize`.
2. WHEN `rewriteScore` returns a `RewriteResult`, THE App SHALL update the
   rendered score to display the rewritten chords.
3. THE StitchOverlay SHALL render a visual stitch annotation on each chord
   that has at least one `RewriteMove` in its `moves` array.
4. THE StitchOverlay SHALL display a one-line human-readable reason for each
   `RewriteMove`, sourced from the `reason` field of the `RewriteMove` object.
5. THE App SHALL present each stitch annotation with a dedicated undo control
   that, when activated, restores that individual chord to its pre-rewrite
   state.
6. WHEN an individual stitch is undone, THE App SHALL remove the stitch
   annotation and restore the chord's `ReachStatus` indicator to its
   pre-rewrite value.
7. THE App SHALL retain the original `Moment[]` array in memory throughout
   the session so that undone changes do not require re-parsing the file.
8. WHEN all chords already fit the user's reach (no chord has `ReachStatus`
   `unreachable`), THE App SHALL disable the "Stitch" button and display a
   message indicating no rewrites are needed.

---

### Requirement 10: Playback comparison

**User Story:** As a pianist, I want to hear the original and rewritten
versions back to back, so that I can confirm the rewrite preserves the
character of the piece.

#### Acceptance Criteria

1. THE App SHALL provide separate playback controls labelled "Original" and
   "Rewritten" that play the respective `Moment[]` using THE Player.
2. WHEN "Original" playback is active, THE SkeletonHand SHALL animate to
   the original chord spans, including strain indicators where applicable.
3. WHEN "Rewritten" playback is active, THE SkeletonHand SHALL animate to
   the rewritten chord spans with no strain indicators.
4. THE App SHALL provide a "Play both" control that plays the original version
   to completion and then plays the rewritten version without user interaction
   between them.
5. WHILE playback is active, THE App SHALL display the current bar number and
   beat position.
6. IF THE Player cannot initialise the Web Audio context (for example because
   the browser requires a user gesture), THEN THE App SHALL display a
   prompt asking the user to interact with the page before attempting playback
   again.

---

### Requirement 11: Export

**User Story:** As a pianist, I want to download the rewritten score as
MusicXML and MIDI, so that I can open it in MuseScore or take it to a lesson.

#### Acceptance Criteria

1. WHEN a rewritten score is available, THE App SHALL display download buttons
   for MusicXML (`.xml`) and MIDI (`.mid`).
2. WHEN the user activates the MusicXML download button, THE Exporter SHALL
   serialise the rewritten `Moment[]` to a valid MusicXML document and trigger
   a browser file download.
3. WHEN the user activates the MIDI download button, THE Exporter SHALL
   serialise the rewritten `Moment[]` to a standard MIDI file and trigger a
   browser file download.
4. THE Exporter SHALL NOT transmit any data to a network endpoint; all
   serialisation SHALL occur in the browser using the Blob and URL APIs.
5. THE Exporter SHALL name the downloaded file after the loaded score's title
   with the appropriate extension.
6. IF a rewritten score is not yet available (the user has not pressed
   "Stitch"), THEN THE App SHALL disable the download buttons and display a
   tooltip explaining that a rewrite is required first.

---

### Requirement 12: Parser round-trip fidelity

**User Story:** As a developer, I want the MusicXML parser and exporter to
preserve note content round-trip, so that an exported score is musically
equivalent to the parsed input.

#### Acceptance Criteria

1. THE MusicXmlParser SHALL parse a valid MusicXML document into a `Moment[]`
   array such that every note in the source document is represented exactly
   once as a `Note` in a `Chord`.
2. THE Exporter SHALL serialise a `Moment[]` array back to a MusicXML document
   such that re-parsing the output produces a `Moment[]` that is musically
   equivalent to the input (same pitches, durations, bar positions, and hand
   assignments).
3. FOR ALL valid `Moment[]` arrays, parsing the MusicXML produced by THE
   Exporter and then re-exporting SHALL produce a byte-for-byte or
   musically-equivalent MusicXML document (round-trip property).
4. THE MidiParser SHALL parse a valid MIDI file such that re-parsing the
   exported MIDI produces an equivalent `Moment[]` (same pitches and durations
   within one tick of quantisation tolerance).

---

### Requirement 13: Engine correctness — reach after rewriting

**User Story:** As a pianist, I want every rewritten chord to be within my
reach, so that the stitched score is actually playable.

#### Acceptance Criteria

1. FOR ALL `Moment[]` inputs and hand-span values, WHEN `rewriteScore` is
   called, THE RewriteEngine SHALL produce a `RewriteResult` in which every
   chord in every `RewrittenMoment` has a physical width (as returned by
   `chordWidthCm`) not exceeding the `justReachableLimit` for the
   corresponding hand, unless the chord cannot be reduced below that limit
   even when only two notes remain (degenerate case).
2. THE property in criterion 1 SHALL be verified with a property-based test
   covering randomly generated `Moment[]` inputs and span values across the
   range 14.0–28.0 cm and all three `KeyboardSize` values.

---

### Requirement 14: Engine correctness — melody and bass preservation

**User Story:** As a pianist, I want the rewrite to keep the top melody note
and the bass note, so that the musical line is preserved.

#### Acceptance Criteria

1. FOR ALL `Chord` inputs, WHEN `rewriteChord` is called on a right-hand
   chord, THE RewriteEngine SHALL preserve the highest-pitched note in the
   rewritten chord, unless that single note alone exceeds the
   `justReachableLimit`.
2. FOR ALL `Chord` inputs, WHEN `rewriteChord` is called on a left-hand
   chord, THE RewriteEngine SHALL preserve the lowest-pitched note in the
   rewritten chord, unless that single note alone exceeds the
   `justReachableLimit`.
3. THE properties in criteria 1 and 2 SHALL be verified with property-based
   tests using randomly generated pitches and span values.

---

### Requirement 15: Engine correctness — pitch-class conservation

**User Story:** As a pianist, I want the rewrite to keep all the harmonically
important notes, so that the chord's character is not lost.

#### Acceptance Criteria

1. FOR ALL `Chord` inputs, WHEN `rewriteChord` applies moves that are not
   `omit`, THE RewriteEngine SHALL produce a rewritten chord (plus any
   handed-off notes in the other hand) whose set of pitch classes is identical
   to the original chord's pitch classes.
2. WHEN `rewriteChord` applies an `omit` move, THE RewriteEngine SHALL NOT
   omit a note whose pitch class is the third of the chord (3 or 4 semitones
   above the root).
3. WHEN `rewriteChord` applies an `omit` move, THE RewriteEngine SHALL NOT
   omit a note whose pitch class is the seventh of the chord (10 or 11
   semitones above the root).
4. THE properties in criteria 1–3 SHALL be verified with property-based tests.

---

### Requirement 16: Engine correctness — no-op on fitting scores

**User Story:** As a developer, I want the rewrite engine to leave unchanged
any chord that already fits, so that re-running the engine does not degrade a
playable score.

#### Acceptance Criteria

1. FOR ALL `Chord` inputs whose physical width does not exceed the
   `justReachableLimit`, WHEN `rewriteChord` is called, THE RewriteEngine
   SHALL return a `RewrittenChord` whose `moves` array is empty.
2. FOR ALL `Moment[]` inputs in which every chord already fits, WHEN
   `rewriteScore` is called, THE RewriteEngine SHALL return a `RewriteResult`
   in which every `RewrittenMoment` has empty `moves` arrays for both hands.
3. THE properties in criteria 1 and 2 SHALL be verified with property-based
   tests.

---

### Requirement 17: Engine correctness — monotonicity

**User Story:** As a developer, I want the rewrite engine to never produce
more changes for a larger hand than for a smaller hand, so that the engine
behaves consistently.

#### Acceptance Criteria

1. FOR ALL pairs of span values (spanSmall ≤ spanLarge) and identical
   `Chord` inputs, THE RewriteEngine SHALL NOT produce more `omit` moves for
   spanLarge than for spanSmall.
2. FOR ALL pairs of span values (spanSmall ≤ spanLarge), if a chord fits
   within the `justReachableLimit` for spanSmall, THE RewriteEngine SHALL
   also determine that chord fits within the `justReachableLimit` for
   spanLarge.
3. THE properties in criteria 1 and 2 SHALL be verified with property-based
   tests across the full span range.

---

### Requirement 18: Engine correctness — idempotence

**User Story:** As a developer, I want rewriting twice to give the same result
as rewriting once, so that re-running the engine on an already-rewritten score
is safe.

#### Acceptance Criteria

1. FOR ALL `Chord` inputs, WHEN `rewriteChord` is called once and the result
   fits within the `justReachableLimit`, THEN calling `rewriteChord` again on
   the rewritten chord SHALL produce a `RewrittenChord` with the identical
   pitch set and an empty `moves` array.
2. THE property in criterion 1 SHALL be verified with a property-based test.

---

### Requirement 19: Engine correctness — duration invariance

**User Story:** As a developer, I want rewrite moves to preserve note
durations and bar lengths, so that the rewritten score plays back correctly.

#### Acceptance Criteria

1. FOR ALL `Chord` inputs and all `RewriteMove` types except `omit`, THE
   RewriteEngine SHALL preserve the `durationBeats` of every note that
   survives the rewrite (including notes that are handed off to the other
   hand).
2. THE App SHALL ensure that the total `durationBeats` of all notes in each
   bar is unchanged between the original and rewritten `Moment[]`.
3. THE property in criterion 1 SHALL be verified with a property-based test
   that assigns distinct durations to each note in randomly generated chords.

---

### Requirement 20: Accessibility

**User Story:** As a pianist who uses assistive technology or who has colour
vision deficiency, I want the app to be fully usable, so that the analysis and
export steps are available to me regardless of how I perceive the screen.

#### Acceptance Criteria

1. THE App SHALL meet WCAG 2.1 Level AA contrast requirements for all text and
   interactive elements.
2. THE App SHALL provide a text equivalent for every visual state, including
   the colour-coded reach overlays, the SkeletonHand strain indicators, and
   the stitch annotations.
3. THE App SHALL be fully operable using a keyboard alone; every interactive
   control SHALL be reachable via Tab and activatable via Enter or Space.
4. WHERE the user's operating system reports `prefers-reduced-motion`, THE App
   SHALL suppress or substitute all animations, including the SkeletonHand
   animation and the playback cursor.
5. THE App SHALL not rely on colour as the sole means of conveying reach
   status; shape, label, or pattern SHALL supplement colour for the
   unreachable and strain indicators.

---

### Requirement 21: Performance

**User Story:** As a pianist, I want the App to respond quickly so that the
analysis and rewrite feel immediate.

#### Acceptance Criteria

1. WHEN a score of up to 100 bars is loaded, THE App SHALL complete parsing
   and reach assessment and render the score within 3 seconds on a mid-range
   laptop with a modern browser.
2. WHEN the user activates the "Stitch" button on a score of up to 100 bars,
   THE App SHALL complete the full rewrite and re-render within 1 second.
3. WHILE playback is active, THE App SHALL maintain audio continuity with no
   perceptible gap between successive chords.

---

### Requirement 22: Privacy

**User Story:** As a pianist, I want my score and hand measurements to stay on
my device, so that personal or copyrighted material is not disclosed.

#### Acceptance Criteria

1. THE App SHALL process all uploaded file content (MusicXML, MIDI) exclusively
   within the browser using the File and Web Audio APIs; THE App SHALL NOT
   transmit file contents to any network endpoint.
2. THE App SHALL NOT transmit the user's hand-span value or keyboard-size
   selection to any network endpoint.
3. THE App SHALL NOT load any third-party analytics, tracking, or advertising
   script that receives user interaction data or file metadata.
