# Requirements Document

## Introduction

The score-xray feature is the complete user-facing flow for OsteoChord. It
covers every step a pianist takes from measuring their hand to saving a
rewritten score they can play without uncomfortable stretches: hand-span
entry, score loading, X-ray marking of chords that are too wide or a stretch,
one-button rewriting (stitching), playback of the original and stitched
versions, and MusicXML / MIDI export and printing.

The feature builds on the pure-TypeScript modules in `src/reach/` and
`src/engine/` and connects them to a React UI on one screen, a MusicXML reader
of its own (OpenSheetMusicDisplay only draws the score), and a Tone.js player
with the Salamander Grand Piano samples.

The App ships five built-in excerpts in `public/samples/`, each transcribed by
Kiro from a Mutopia Project LilyPond source and checked note for note against
Mutopia's MIDI of the same source. It opens the Brahms Waltz in A-flat major,
Op. 39 No. 15, at a span of 20.1 cm, the average span of the women in the
paper.

All numeric span thresholds are taken exclusively from:
Boyle, Boyle & Booker, "Pianist hand spans: gender and ethnic differences and
implications for piano playing", Proceedings of the 12th Australasian Piano
Pedagogy Conference, Melbourne, 2015
(hereafter "the paper"), as recorded in `docs/research/hand-span.md`.

---

## Glossary

- **App**: The OsteoChord static web application running in the browser.
- **HandSpanInput**: The React component `src/components/HandInput.tsx` that
  collects the user's 1-5 span in centimetres and their chosen keyboard size.
- **KeyboardSize**: One of `conventional` (16.5 cm octave), `DS6.0` (15.2 cm),
  or `DS5.5` (14.1 cm), as defined in the paper.
- **ScoreLoader**: The code in `src/views/useScoreLoader.ts` and
  `src/score/loadScore.ts` that fetches built-in excerpts, reads opened files,
  parses them, and produces a `Moment[]` array.
- **MusicXmlParser**: The module `src/score/musicXmlParser.ts`, with the shared
  reader in `src/score/musicXmlModel.ts`, that reads a MusicXML document with
  `DOMParser` and converts it into the engine's `Moment[]` structure. OSMD is
  used only to draw the score, in `ScoreViewer`.
- **MidiParser**: The module `src/score/midiParser.ts` that converts a MIDI
  file into `Moment[]` with `@tonejs/midi`.
- **Moment**: A simultaneous snapshot of left- and right-hand chords at one
  beat offset in one bar, as defined in `src/engine/types.ts`.
- **HeldNote**: A note the same hand struck earlier and still holds with its
  fingers when a new chord is struck (`heldWithFingers` in
  `src/engine/timing.ts`).
- **ReachStatus**: One of `comfortable`, `strain`, or `unreachable`, as
  computed by `assessChord` in `src/reach/reachModel.ts`. A chord is
  `unreachable` ("too wide") when the user's span is more than
  `EDGE_OF_REACH_CM` (0.25 cm) short of `justReachableSpanCm`; a chord at most
  0.25 cm short, or not short but below `comfortableSpanCm`, is `strain`
  ("a stretch").
- **XrayView**: The React view `src/views/XrayView.tsx` that lays out the one
  screen: hand and score choice, the score with reach marks, the skeleton
  hand, the problem list and the change list.
- **SkeletonHand**: The SVG component that draws a hand skeleton over a piano
  keyboard diagram.
- **StitchOverlay**: The React component that draws a stitch mark on the score
  for each rewritten chord.
- **RewriteEngine**: The functions `rewriteChord` and `rewriteScore` exported
  from `src/engine/rewriter.ts`.
- **RewriteMove**: One atomic change the RewriteEngine makes to a chord, with
  one of the kinds in `src/engine/types.ts`: `hand-off`, `release-held`,
  `drop-double`, `roll` (with an optional `bassFirst` pitch for "lowest note
  early"), `octave-shift`, or `omit`.
- **Player**: The module `src/audio/player.ts` that plays a score with Tone.js
  and the Salamander Grand Piano samples.
- **Exporter**: The module `src/score/exporter.ts` that writes a rewritten
  score as MusicXML (by patching the original document) and as MIDI.
- **ProblemBar**: A bar and hand that contain at least one chord whose
  `ReachStatus` is `strain` or `unreachable`; a bar with both kinds gives one
  item of each.
- **JustReachableLimit**: The widest chord the user can cover with strain. It
  is the user's raw 1-5 span, compared with `justReachableSpanCm` of the chord.
  Computed by `computeHandReach` in `src/reach/reachModel.ts`.
- **ComfortableLimit**: The user's 1-5 span as well, compared with
  `comfortableSpanCm` of the chord.
- **SampleExcerpt**: One of the five built-in MusicXML files in
  `public/samples/`, each transcribed by Kiro from a Mutopia Project LilyPond
  source in `docs/sources/` and checked note for note against Mutopia's MIDI
  of the same source.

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

1. THE App SHALL ship five MusicXML files in `public/samples/`, listed in
   `src/views/samples.ts` in this order:
   - `brahms-op39-no15.xml`: Brahms, Waltz in A-flat major, Op. 39 No. 15,
     bars 1–16 (Mutopia 794, public domain). This is the default sample.
   - `chopin-op28-no15.xml`: Chopin, Prelude in D-flat major, Op. 28 No. 15
     ("Raindrop"), bars 1–12 (Mutopia 471, public domain).
   - `rachmaninoff-op3-no2.xml`: Rachmaninoff, Prelude in C-sharp minor,
     Op. 3 No. 2, bars 1–13 with the pickup (Mutopia 2033, CC BY-SA 4.0).
   - `chopin-op28-no20.xml`: Chopin, Prelude in C minor, Op. 28 No. 20, the
     whole prelude, 13 bars (Mutopia 472, public domain).
   - `brahms-op118-no2.xml`: Brahms, Intermezzo in A major, Op. 118 No. 2,
     pickup and bars 1–16 (Mutopia 535, public domain).
2. THE App SHALL make each SampleExcerpt available at its `public/samples/`
   path as a static file.
3. THE App SHALL display the title, composer and bars of each SampleExcerpt in
   the score-selection UI, and SHALL credit the Mutopia sources and their
   licenses in the Sources dialog.
4. THE App's test suite SHALL check each SampleExcerpt note for note against
   Mutopia's MIDI of the same LilyPond source (`src/score/samples.test.ts`,
   using `src/score/sampleCheck.ts`).

---

### Requirement 3: Hand-span entry

**User Story:** As a pianist, I want to enter my thumb-to-little-finger span
in centimetres with a measurement guide, and optionally choose a reduced-size
keyboard, so that the App can personalise reach limits to my hand.

#### Acceptance Criteria

1. THE HandSpanInput SHALL accept a numeric span value in the range 10.0–30.0 cm
   (inclusive), corresponding to the range found in the paper (16.3–27.4 cm)
   with a margin on each side, and SHALL round it to one decimal.
2. THE HandSpanInput SHALL display a drawing and a sentence that show the user
   how to measure the 1-5 span (tip of thumb to tip of little finger, hand
   spread flat on a table).
3. THE HandSpanInput SHALL offer a keyboard-size selector with three options:
   `Conventional (6.5 in)`, `DS6.0 (6.0 in)`, and `DS5.5 (5.5 in)`.
4. WHEN the user types a valid span or changes the keyboard size, THE App
   SHALL call `computeHandReach` from `src/reach/reachModel.ts` with those
   inputs and use the resulting `HandReach` for both hands.
5. IF the user types a span outside the range 10.0–30.0 cm, or text that is
   not a number, THEN THE HandSpanInput SHALL display an inline validation
   message and THE App SHALL keep using the last valid span.
6. THE HandSpanInput SHALL display the source citation (Boyle, Boyle &
   Booker 2015) alongside any threshold number shown to the user.
7. THE HandSpanInput SHALL provide a text description of each keyboard-size
   option so the selection is understandable without prior knowledge of the
   DS-keyboard product names.
8. THE HandSpanInput SHALL offer two presets, "Average woman, 20.1 cm" and
   "Average man, 22.6 cm", with the study cited beside them, and THE App
   SHALL start at 20.1 cm on a conventional keyboard.

---

### Requirement 4: Score loading — built-in excerpts

**User Story:** As a pianist, I want to open one of the five built-in sample
excerpts with one click, so that I can explore the feature without opening a
file of my own.

#### Acceptance Criteria

1. WHEN the user selects a SampleExcerpt, THE ScoreLoader SHALL fetch the
   corresponding MusicXML file from `samples/` under
   `import.meta.env.BASE_URL`.
2. WHEN a SampleExcerpt is fetched successfully, THE ScoreLoader SHALL pass
   the MusicXML text to MusicXmlParser and produce a `Moment[]` array.
3. IF the fetch of a SampleExcerpt fails, THEN THE ScoreLoader SHALL display
   an error message that names the file and tells the user to press the piece
   again to retry or to choose another one.
4. WHEN the App starts, THE ScoreLoader SHALL open the Brahms Waltz Op. 39
   No. 15 and THE App SHALL select the chord that misses by most (else the
   first stretch, else the first chord).

---

### Requirement 5: Score loading — opening a file

**User Story:** As a pianist, I want to open my own MusicXML or MIDI file,
so that the App can analyse a piece I actually want to play.

#### Acceptance Criteria

1. THE ScoreLoader SHALL accept MusicXML files with the extensions `.xml`,
   `.musicxml` and `.mxl`, and MIDI files with the extension `.mid` or
   `.midi`.
2. WHEN a MusicXML file is opened, THE MusicXmlParser SHALL parse it into
   a `Moment[]` array with one `Chord` per simultaneous note group per hand.
3. WHEN a MIDI file is opened, THE MidiParser SHALL parse it into a
   `Moment[]` array using the same `Chord`, `Note`, and `Moment` types defined
   in `src/engine/types.ts`.
4. WHEN the opened MusicXML file has two or more staves, THE MusicXmlParser
   SHALL assign each note to the hand of its voice's home staff (staff 1
   right, staff 2 left), where the home staff is the staff on which the voice
   has most of its notes and rests, so that a note printed on the other staff
   (a cross-staff note) keeps its hand. A voice number used on both staves at
   the same time SHALL be read per staff. WHEN a MIDI file with two note
   tracks is opened, THE MidiParser SHALL read the first track with notes as
   the right hand and the second as the left, except that in a file written
   by OsteoChord the track names decide the hands, and THE App SHALL display
   a notice that the hands come from the tracks.
5. WHEN the opened MusicXML file has exactly one staff, or a MIDI file has one
   note track or more than two, THE ScoreLoader SHALL split notes at middle C
   (MIDI pitch 60): notes at or above C4 go to the right hand, notes below C4
   go to the left hand, and THE App SHALL display a notice informing the user
   of this split.
6. IF the opened file cannot be parsed (malformed XML, unsupported MIDI
   format, empty file, or a damaged `.mxl`), THEN THE ScoreLoader SHALL display
   a descriptive error message that states which file was rejected and what
   the problem is, and THE App SHALL keep the current score on screen.
7. THE ScoreLoader SHALL read an opened file with the File API, and SHALL
   unpack a `.mxl` file with `fflate`, reading the score named in
   `META-INF/container.xml` (else the first MusicXML file outside
   `META-INF/`).
8. THE App SHALL offer an "Open MusicXML or MIDI" control both in the score
   list and next to the score title (see Requirement 27.4).

---

### Requirement 6: Score rendering

**User Story:** As a pianist, I want to see the score rendered on screen after
loading, so that I can read the notation while the App analyses it.

#### Acceptance Criteria

1. WHEN a MusicXML score is loaded, THE App SHALL draw it with
   OpenSheetMusicDisplay (OSMD) inside the `ScoreViewer` component; WHEN a
   MIDI file is loaded, THE ScoreViewer SHALL draw a piano roll with the same
   marks and labels.
2. THE ScoreViewer SHALL display bar numbers, clefs, key signatures, and time
   signatures as rendered by OSMD.
3. THE App SHALL provide playback buttons that play the score using THE
   Player and the Salamander Grand Piano samples shipped in
   `public/samples/audio/salamander/`.
4. WHILE playback is active, THE App SHALL highlight the chords being played
   in the score.
5. IF OSMD fails to render a score, THEN THE App SHALL display an error
   message and tell the user to choose another piece or open a different file.

---

### Requirement 7: X-ray view — chord reach marks and problem list

**User Story:** As a pianist, I want chords that are too wide or a stretch
marked on the score, so that I can immediately see which parts of the piece I
cannot play comfortably.

#### Acceptance Criteria

1. WHEN the hand-span data and score are both loaded, THE XrayView SHALL call
   `assessScore` from `src/engine/xray.ts` on the `Moment[]` array, which
   assesses every chord together with its HeldNotes (Requirement 23.1) with
   `assessChord`, and store a `ReachStatus` for each chord.
2. THE XrayView SHALL mark every chord with `ReachStatus` `unreachable` with a
   red indicator on the rendered score.
3. THE XrayView SHALL mark every chord with `ReachStatus` `strain` with an
   amber indicator on the rendered score.
4. THE XrayView SHALL leave every chord with `ReachStatus` `comfortable` with
   no additional indicator.
5. WHEN a chord is marked too wide or a stretch, THE XrayView SHALL provide a
   text label (not only colour) on or near that chord so the marking is
   perceivable without colour vision.
6. THE XrayView SHALL display a problem list of every ProblemBar in score
   order, giving the bar number, the hand, whether its chords are too wide
   (with the largest shortfall in cm) or a stretch, the number of chords when
   more than one, and the HeldNote when one widens the chord ("while A♭3 is
   still held"). Choosing an item SHALL select its chord. A chord the rewrite
   rolls SHALL NOT be listed as a problem.
7. THE XrayView SHALL update all reach marks and the problem list immediately
   whenever the user changes their span value or keyboard-size selection.
8. WHILE the span or keyboard selection is being changed, THE App SHALL keep
   the loaded score and SHALL NOT require the user to reload the file.

---

### Requirement 8: X-ray view — skeleton hand

**User Story:** As a pianist, I want to see a skeleton hand playing over a
piano keyboard diagram, so that I can visually understand the reach problem.

#### Acceptance Criteria

1. THE SkeletonHand SHALL render an anatomically plausible SVG hand skeleton
   positioned over a piano keyboard diagram, with Right hand / Left hand
   controls.
2. WHILE a chord is selected or playback is active, THE SkeletonHand SHALL
   move to the notes of the current chord of the shown hand, including any
   HeldNotes it still covers. THE selection names a bar and a beat, not a
   chord that has to exist: THE SkeletonHand SHALL show a hand at that beat
   whether or not the hand strikes a note there (see criteria 8-10).
3. WHEN the SkeletonHand spans a chord whose `ReachStatus` is `unreachable`,
   THE SkeletonHand SHALL display a strain indicator on the bones.
4. WHEN the SkeletonHand spans a chord whose `ReachStatus` is `strain`, THE
   SkeletonHand SHALL display a lesser strain indicator distinguishable from
   the unreachable state.
5. WHEN the SkeletonHand shows the stitched version, THE SkeletonHand SHALL
   show each chord with the status of its rewritten notes, and SHALL show a
   rolled chord as played from the bottom up without a strain indicator.
6. WHERE the user has enabled the reduced-motion accessibility preference, THE
   SkeletonHand SHALL move straight to each chord position in place of
   frame-by-frame animation.
7. THE SkeletonHand SHALL show a caption naming the hand, bar, beat and notes,
   and saying whether the chord fits, is a stretch, or is too wide (with the
   shortfall in cm); the caption SHALL name a HeldNote that widens the chord,
   and SHALL say when a chord is rolled, has its lowest note taken early, or
   releases a held note to the pedal.
8. WHEN the selected chord hands notes to the other hand (a `hand-off` in the
   stitched version, not undone), THE SkeletonHand SHALL first show the hand
   that takes them, on the notes it strikes there and every note it still
   holds, and THE caption SHALL say which hand takes which notes and why ("The
   left hand takes A3, so the right hand can keep holding D5, the melody."). In
   the original version, and after the change is undone, it SHALL show the
   chord's own hand as written. This holds for every hand-off in the five
   samples at 15.0, 18.0, 20.1 and 22.6 cm, and for the change list row,
   problem list item or score mark that selects the chord.
9. WHEN the shown hand strikes no note at the selected beat but still holds
   one with a finger (the right hand holding D5 while the left hand takes the
   notes under it), THE SkeletonHand SHALL draw the hand over the held notes and
   THE caption SHALL name them ("no new notes, still holding F♯4, D5") and,
   for a hand-off, who takes the other notes. THE caption SHALL say "no notes
   here in this version" only when the hand neither strikes nor holds a note
   at that beat.
10. WHEN the user presses Right hand or Left hand, THE App SHALL show that hand
    at the same bar and beat as the selection, whether or not it has a chord
    there, and SHALL keep the selected change marked in the change list;
    choosing a chord again from a list or the score SHALL show the hand that
    chord implies (criterion 8). WHILE playback is active, THE hand SHALL follow
    the hand that is shown.

---

### Requirement 9: Stitch — one-button rewrite

**User Story:** As a pianist, I want to press one button to rewrite all
problem chords, so that I get a playable version of the score without manually
editing notation.

#### Acceptance Criteria

1. WHEN the user activates the "Stitch" button, THE App SHALL call
   `rewriteScore` from `src/engine/rewriter.ts` with the current `Moment[]`
   array, the computed `HandReach` for each hand, the selected `KeyboardSize`
   and the score's bar timing.
2. WHEN `rewriteScore` returns a `RewriteResult`, THE App SHALL show the
   stitched version of the score and replace the Stitch button with an
   Original / Stitched switch.
3. THE StitchOverlay SHALL draw a stitch mark on each chord that has at least
   one `RewriteMove` in its `moves` array.
4. THE StitchOverlay and the change list SHALL display a one-line
   human-readable reason for each `RewriteMove`, written by
   `src/engine/describe.ts`.
5. THE App SHALL list each changed chord in the change list with an Undo
   control that restores that individual chord to its pre-rewrite state, and
   a "Stitch again" control that reapplies it.
6. WHEN an individual change is undone, THE App SHALL remove its stitch mark
   and restore the chord's `ReachStatus` indicator to its pre-rewrite value.
7. THE App SHALL retain the original `Moment[]` array in memory throughout
   the session so that undone changes do not require re-parsing the file.
8. WHEN no chord has `ReachStatus` `unreachable`, THE App SHALL disable the
   Stitch button and label it "No rewrites needed".
9. THE RewriteEngine SHALL rewrite only chords beyond the JustReachableLimit
   (HeldNotes included), applying moves in this order and stopping as soon as
   the chord fits:
   1. Hand off: move a note to the other hand when that hand is free at that
      moment (it starts no note and holds none) and can reach it.
   2. Release a held note to the pedal (Requirement 23.3).
   3. Drop doubled octave: remove a copy of a note only when another copy
      still sounds at that moment (in this hand or in the other hand's chord
      starting there) and dropping it narrows the chord.
   4. Roll: arpeggiate a sustained chord (every note at least a half note,
      `ROLL_MIN_BEATS` = 2) whose struck notes are too wide on their own. The
      rolled chord keeps all its notes and the rewrite ends.
   5. and 6. Octave shift, then omit: one search over shifting notes by an
      octave and leaving notes out, preferring the fewest pitch classes lost,
      then the fewest notes left out, then the fewest notes shifted. The
      melody (highest right-hand note) and the bass (lowest left-hand note)
      never move, a shifted note stays below the melody (when the right hand
      holds a note above everything it strikes, that held note is the melody,
      and an inner note may go up past the highest struck note as far as it),
      the third and seventh of the harmony at that moment are never
      omitted, no shift takes a note past the other hand, and no shift lands
      on a key struck again while the note is held unless the same hand
      strikes it again with a note lasting to where the shifted note would
      end. A removed note
      whose pitch class still sounds is recorded as `drop-double`.
10. WHEN none of the moves in criterion 9 makes the chord fit, THE
    RewriteEngine SHALL: if the struck notes fit by themselves (only HeldNotes
    are in the way), try the release again after the narrowing moves, then,
    when only a release of the right hand's held melody would help, hand the
    struck notes under it to the left hand (Requirement 28.2), and otherwise
    leave the chord; else take the lowest note early (a `roll` with
    `bassFirst`) when the chord without its lowest note fits and the same
    hand's previous notes have stopped (Requirement 28.3); else roll the
    chord, keeping every note.

---

### Requirement 10: Playback comparison

**User Story:** As a pianist, I want to hear the original and rewritten
versions back to back, so that I can confirm the rewrite preserves the
character of the piece.

#### Acceptance Criteria

1. THE App SHALL provide playback controls labelled "Play original", "Play
   stitched" and "Stop", which play or stop the respective version using THE
   Player; "Play stitched" SHALL be available once a stitched version exists.
2. WHEN the original is playing, THE SkeletonHand SHALL follow the original
   chords, including strain indicators where applicable.
3. WHEN the stitched version is playing, THE SkeletonHand SHALL follow the
   rewritten chords as described in Requirement 8.5.
4. THE App SHALL provide a "Play both" control that plays the original version
   to completion and then plays the stitched version without user interaction
   between them.
5. WHILE playback is active, THE App SHALL display which version is playing
   with the current bar number and beat ("Playing the original version: bar
   3, beat 2").
6. IF THE Player cannot start the Web Audio context because the browser
   requires a user gesture, THEN THE App SHALL display "Your browser has kept
   sound off. Press play again to allow it."

---

### Requirement 11: Export

**User Story:** As a pianist, I want to download the rewritten score as
MusicXML and MIDI, or print it, so that I can open it in MuseScore or take it
to a lesson.

#### Acceptance Criteria

1. WHEN a stitched version is available, THE App SHALL show a "Save the
   stitched score" group in the score toolbar with Download MusicXML, Download
   MIDI and Print controls.
2. WHEN the user activates Download MusicXML, THE Exporter SHALL patch the
   original MusicXML document so that only the notes a rewrite touched change,
   add a short words direction above each changed chord ("roll", "L.H. takes
   E4"), and trigger a browser file download. A score opened from MIDI SHALL
   be saved as MIDI only.
3. WHEN the user activates Download MIDI, THE Exporter SHALL write the
   stitched score as a standard MIDI file with named right- and left-hand
   tracks, playing rolls and early notes as performed (Requirement 25), and
   trigger a browser file download.
4. THE Exporter SHALL return the document as a string or an `ArrayBuffer`,
   and THE App SHALL download it with `Blob` and `URL.createObjectURL`.
5. THE App SHALL name the downloaded files `{name}-stitched.musicxml` and
   `{name}-stitched.mid`, where `name` is the loaded file name without its
   extension.
6. THE App SHALL show the download and print controls only once a stitched
   version exists.

---

### Requirement 12: Parser round-trip fidelity

**User Story:** As a developer, I want the MusicXML parser and exporter to
preserve note content round-trip, so that an exported score is musically
equivalent to the parsed input.

#### Acceptance Criteria

1. THE MusicXmlParser SHALL parse a valid MusicXML document into a `Moment[]`
   array such that every sounding note in the source document is represented
   exactly once as a `Note` in a `Chord`.
2. FOR ALL rewritten scores, re-parsing the MusicXML produced by THE Exporter
   SHALL give the rewritten moments as written (same pitches, durations, bar
   positions, and hand assignments) and the same bar timing as the original.
3. FOR ALL generated MusicXML scores, parsing SHALL give back the moments the
   score was generated from (round-trip property).
4. THE MidiParser SHALL parse a valid MIDI file such that re-parsing the
   exported MIDI produces an equivalent `Moment[]` (same pitches and durations
   within one tick of quantisation tolerance).

---

### Requirement 13: Engine correctness — reach after rewriting

**User Story:** As a pianist, I want every rewritten chord to be within my
reach, so that the stitched score is actually playable.

#### Acceptance Criteria

1. FOR ALL `Moment[]` inputs and hand-span values, WHEN `rewriteScore` is
   called, every chord of the resulting score, with handed-off notes in the
   hand that receives them, SHALL have a `ReachStatus` other than
   `unreachable` for the hand that plays it, except: a chord whose two
   outermost notes alone exceed the JustReachableLimit; a chord the rewrite
   rolls (including lowest note early), which is played across rather than
   held; and a chord kept out of reach only by HeldNotes that no move can
   release.
2. THE property in criterion 1 SHALL be verified with a property-based test
   covering randomly generated `Moment[]` inputs and span values across the
   range 14.0–28.0 cm and all three `KeyboardSize` values, and on the whole
   samples in `src/score/roundTrip.test.ts`.

---

### Requirement 14: Engine correctness — melody and bass preservation

**User Story:** As a pianist, I want the rewrite to keep the top melody note
and the bass note, so that the musical line is preserved.

#### Acceptance Criteria

1. FOR ALL `Chord` inputs, WHEN `rewriteChord` is called on a right-hand
   chord, THE RewriteEngine SHALL preserve the highest-pitched note in the
   rewritten chord, unless that single interval alone exceeds the
   JustReachableLimit.
2. FOR ALL `Chord` inputs, WHEN `rewriteChord` is called on a left-hand
   chord, THE RewriteEngine SHALL preserve the lowest-pitched note in the
   rewritten chord, unless that single interval alone exceeds the
   JustReachableLimit.
3. THE properties in criteria 1 and 2 SHALL be verified with property-based
   tests using randomly generated pitches and span values.
4. FOR ALL `Moment[]` inputs, after `rewriteScore`, the highest note the right
   hand strikes at each moment SHALL still be played by the right hand, unless
   the right hand still holds a higher note with its fingers at that moment
   (its melody, which Requirement 28.1 keeps under the finger). This replaces
   the score-level form "the highest right-hand note at each moment is still
   played by the right hand", which Requirement 28.2 makes false (design.md,
   Property 2, has the counterexample).

---

### Requirement 15: Engine correctness — pitch-class conservation

**User Story:** As a pianist, I want the rewrite to keep all the harmonically
important notes, so that the chord's character is not lost.

#### Acceptance Criteria

1. FOR ALL inputs, the set of pitch classes sounding at each moment (both
   hands, handed-off notes and released notes included) SHALL be unchanged by
   the rewrite, except for notes recorded as `omit`. A note removed by
   `drop-double` SHALL still sound in another copy.
2. WHEN THE RewriteEngine omits a note, it SHALL NOT omit a note whose pitch
   class is the third of the harmony at that moment (3 or 4 semitones above
   the root), counting both hands and HeldNotes.
3. WHEN THE RewriteEngine omits a note, it SHALL NOT omit a note whose pitch
   class is the seventh of the harmony at that moment (10 or 11 semitones
   above the root), counting both hands and HeldNotes.
4. THE properties in criteria 1–3 SHALL be verified with property-based tests.

---

### Requirement 16: Engine correctness — no-op on fitting scores

**User Story:** As a developer, I want the rewrite engine to leave unchanged
any chord that already fits, so that re-running the engine does not degrade a
playable score.

#### Acceptance Criteria

1. FOR ALL `Chord` inputs whose `ReachStatus`, HeldNotes included, is not
   `unreachable`, WHEN `rewriteChord` is called, THE RewriteEngine SHALL
   return a `RewrittenChord` whose `moves` array is empty.
2. FOR ALL `Moment[]` inputs in which every chord already fits, WHEN
   `rewriteScore` is called, THE RewriteEngine SHALL return a `RewriteResult`
   in which every `RewrittenMoment` has empty `moves` arrays for both hands.
3. THE properties in criteria 1 and 2 SHALL be verified with property-based
   tests, with and without HeldNotes.

---

### Requirement 17: Engine correctness — monotonicity

**User Story:** As a developer, I want the rewrite engine to never produce
more changes for a larger hand than for a smaller hand, so that the engine
behaves consistently.

#### Acceptance Criteria

1. FOR ALL pairs of span values (spanSmall ≤ spanLarge) and identical inputs,
   THE RewriteEngine SHALL NOT produce more `omit` moves for spanLarge than
   for spanSmall, and on scores where no hand holds a note into its own next
   chord SHALL NOT rewrite more chords for spanLarge than for spanSmall.
2. FOR ALL pairs of span values (spanSmall ≤ spanLarge), if a chord fits
   within the JustReachableLimit for spanSmall, it SHALL also fit within the
   JustReachableLimit for spanLarge.
3. THE properties in criteria 1 and 2 SHALL be verified with property-based
   tests across the full span range, and with HeldNotes in
   `src/engine/heldNotes.test.ts`.
4. FOR ALL scores with HeldNotes and pairs of span values (spanSmall ≤
   spanLarge), the rewrite at spanLarge SHALL NOT leave more chords too wide
   than the rewrite at spanSmall, not counting rolled chords and right-hand
   chords whose struck notes fit by themselves under a held melody
   (Requirement 28.1 leaves those as written when the left hand cannot take
   the notes; design.md, Property 7, has the counterexample).

---

### Requirement 18: Engine correctness — idempotence

**User Story:** As a developer, I want rewriting twice to give the same result
as rewriting once, so that re-running the engine on an already-rewritten score
is safe.

#### Acceptance Criteria

1. FOR ALL `Chord` inputs, WHEN `rewriteChord` is called once and the result
   fits within the JustReachableLimit, THEN calling `rewriteChord` again on
   the rewritten chord SHALL produce a `RewrittenChord` with the identical
   pitch set and an empty `moves` array.
2. THE property in criterion 1 SHALL be verified with a property-based test.

---

### Requirement 19: Engine correctness — duration invariance

**User Story:** As a developer, I want rewrite moves to preserve note
durations and bar lengths, so that the rewritten score plays back correctly.

#### Acceptance Criteria

1. FOR ALL `Chord` inputs and all `RewriteMove` kinds, THE RewriteEngine
   SHALL preserve the `durationBeats` of every note that survives the rewrite
   (including notes handed off to the other hand). A note released to the
   pedal SHALL keep its full length in the sounding score; only the written
   MusicXML shortens it (Requirement 23.4).
2. THE App SHALL ensure that the length of every bar is unchanged between the
   original and rewritten score.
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
   the reach marks on the score, the SkeletonHand (its caption), the stitch
   marks, and the status line.
3. THE App SHALL be fully operable using a keyboard alone; every interactive
   control SHALL be reachable via Tab and activatable via Enter or Space, and
   in the score the arrow keys SHALL move from chord to chord (left and right)
   and switch hands (up and down).
4. WHERE the user's operating system reports `prefers-reduced-motion`, THE App
   SHALL replace animation and smooth scrolling with immediate changes,
   including the SkeletonHand movement and scrolling the score to a chord.
5. THE App SHALL not rely on colour as the sole means of conveying reach
   status; shape, label, or pattern SHALL supplement colour for the
   too-wide and stretch indicators.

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

### Requirement 22: Static site

**User Story:** As a maintainer, I want the App to build to static files and
deploy to GitHub Pages, so that it runs from any static host.

#### Acceptance Criteria

1. THE App SHALL build with `npm run build` (TypeScript check, then Vite) to
   static files in `dist/` that run from a static host.
2. THE production build and its preview SHALL use the base path `/osteochord/`
   for GitHub Pages, and the dev server and tests SHALL use `/`. WHEN a commit
   is pushed to `main`, the workflow `.github/workflows/pages.yml` SHALL run
   the tests, build the App and deploy `dist/` to GitHub Pages.
3. THE App SHALL request its assets, including the sample scores and the piano
   sounds, through paths under `import.meta.env.BASE_URL`.

---

### Requirement 23: Held notes

**User Story:** As a pianist, I want a chord checked together with the notes my
hand is still holding, so that the App sees the stretch my fingers really make.

#### Acceptance Criteria

1. WHEN THE App assesses or rewrites a chord, it SHALL check the chord together
   with the HeldNotes of the same hand at that moment (`heldWithFingers` in
   `src/engine/timing.ts`, used by `assessScore` and the RewriteEngine).
2. WHEN a HeldNote widens a chord that is too wide or a stretch, THE problem
   list, the SkeletonHand caption and the change report
   (`docs/review/change-report.md`) SHALL name the held note ("while A♭3 is
   still held").
3. WHEN HeldNotes keep a chord out of reach after any hand-off, and releasing
   the fewest of them alone makes the chord fit, THE RewriteEngine SHALL
   release them as the new chord is struck and let the sustain pedal keep them
   sounding (a `release-held` move, "Release C3 on beat 2 and hold it with the
   pedal."). This move SHALL come after hand-off and before the other moves,
   SHALL NOT release a note the hand received from the other hand, and SHALL
   NOT release the right hand's melody (Requirement 28.1). WHEN
   the held notes are also what keeps a doubled note from narrowing the chord,
   THE RewriteEngine SHALL drop the doubled notes as if the held notes were
   already gone and then release the fewest held notes that makes the chord
   fit. A note the score marks staccato SHALL count as held for half its
   written length only.
4. WHEN a note is released to the pedal, THE Player and the MIDI export SHALL
   keep it sounding for its full length, and THE MusicXML export SHALL write it
   shortened to where the finger lets go, with a hidden rest and pedal down
   and up marks. WHEN the change is undone, THE App SHALL restore the held
   note as it was written.

---

### Requirement 24: Reach precision

**User Story:** As a pianist, I want reach limits that follow the paper's
figures and their precision, so that a chord is not called too wide by less
than the paper can measure.

#### Acceptance Criteria

1. THE reach model SHALL take the ComfortableLimit as the user's span compared
   with `comfortableSpanCm`, with no cap at 19.3 cm, so that a larger span is
   never less comfortable for the same chord.
2. WHEN the user's span is short of `justReachableSpanCm` of a chord by at
   most 0.25 cm (`EDGE_OF_REACH_CM`, the paper's precision of 0.1 inch), THE
   reach model SHALL give the chord the status `strain`, not `unreachable`.
3. THE App SHALL round every centimetre value shown on screen or written to
   the change report half up to one decimal with `formatCm`.

---

### Requirement 25: Playback and MIDI follow the rewrite

**User Story:** As a pianist, I want playback and the MIDI file to play the
stitched chords the way I would play them, so that I hear the real result.

#### Acceptance Criteria

1. WHEN a chord is rolled, THE Player and the MIDI export SHALL play its notes
   from the bottom up, about 40 ms per note, ending where the chord is
   written to end.
2. WHEN a chord has its lowest note taken early, THE Player and the MIDI
   export SHALL play that note a sixteenth before the beat, but never before
   the same hand's previous chord or the start of the score, and play the rest
   of the chord together on the beat.

---

### Requirement 26: Property run counts

**User Story:** As a developer, I want to run the engine and reach properties
at a much larger count with one command, so that rare failures can be found.

#### Acceptance Criteria

1. Every property test in `src/engine/` and `src/reach/` SHALL take its run
   count from `runs(n)` in `src/testRuns.ts`, and WHEN the environment
   variable `FC_RUNS` is a positive whole number, it SHALL replace every such
   count.
2. WHEN `npm run test:long` is run, it SHALL run the properties in
   `src/engine/` and `src/reach/` at 30,000 runs each, and the result of a
   recorded run SHALL be kept in `docs/review/long-property-run.md`.

---

### Requirement 27: Screen layout

**User Story:** As a pianist, I want the screen to show each result once and
in the place I look for it, so that I can work through a piece without
searching.

#### Acceptance Criteria

1. WHEN the stitched version is shown, THE right panel's first heading SHALL
   be "Still a stretch" with the list of chords that remain too wide or a
   stretch, or "Every chord fits" with the sentence "After stitching, every
   chord fits your {span} cm span without a stretch." when none remain.
   Before Stitch it SHALL be "Problem bars".
2. THE App SHALL show the rewrite summary ("6 chords rewritten, melody and
   bass kept.") once, in the status line under the score toolbar.
3. WHEN the stitched version appears, THE App SHALL show the download and
   print controls in the score toolbar.
4. THE App SHALL show an "Open MusicXML or MIDI" control next to the score
   title as well as in the score list.
5. WHERE the window is 1100 px wide or less, THE App SHALL show a line under
   the top bar with the span and keyboard ("20.1 cm, conventional keyboard")
   and a Change control that scrolls to the hand settings and puts the cursor
   in the span field.
6. THE score area SHALL scroll so that every system of the score can be
   reached; WHILE part of the score is out of sight below, THE App SHALL show
   a "More of the score below ↓" strip that scrolls down when pressed; WHEN
   the user selects a chord in the score, the problem list or the change list,
   THE App SHALL scroll it into view inside the score area with room for its
   stitch mark, above the keyboard panel, and on a phone or tablet choosing
   from a list SHALL first bring the score back into view.
7. THE App SHALL write note names on screen with the flat and sharp signs
   (A♭2, F♯3), and THE change report file SHALL write them in ASCII (Ab2, F#3).
8. WHEREVER the screen or an error message names the pickup bar (the bar
   numbered 0, or a first bar shorter than the one after it), THE App SHALL
   write "pickup" (or "Pickup" at the start of a line), never "bar 0".

---

### Requirement 28: Teacher rules for the pedal and early notes

**User Story:** As a pianist, I want the stitched score never to hang the tune
on the pedal or to smudge a chord with the next one's bass, so that the
changes are ones my teacher would write into my copy.

#### Acceptance Criteria

1. THE RewriteEngine SHALL NOT let go of the right hand's melody to the pedal:
   no `release-held` move SHALL name a right-hand note that is the highest
   note the right hand sounds with its fingers at that moment (struck there or
   still held from earlier).
2. WHEN the right hand holds its melody, strikes notes below it that fit by
   themselves, and only a release of the melody would bring the chord within
   reach, THE RewriteEngine SHALL hand the struck notes, from the lowest up and
   as few as needed, to the left hand (a `hand-off` with `underHeld`, "The
   left hand takes A3, so the right hand can keep holding D5, the melody."),
   provided the left hand starts no note at that moment, can reach the notes
   together with the notes it keeps holding, and still reach what it plays
   while it holds them. WHEN the left hand holds notes it struck itself that
   are in the way, it SHALL let go of as few of them as it needs for the pedal,
   the lowest first, as it takes the notes (a `release-held` with
   `hand: 'left'`, recorded on the right-hand chord, so undoing that chord
   undoes both), and of none when the notes it takes fit beside everything it
   holds. Otherwise the chord SHALL be left as written.
3. THE RewriteEngine SHALL take a lowest note early (a `roll` with
   `bassFirst`) only when every note the same hand played before has stopped
   sounding a sixteenth (`EARLY_BASS_BEATS`) before the beat; otherwise the
   chord SHALL be rolled on the beat, keeping every note.
4. THE voicing-reviewer's prompt (`.kiro/agents/voicing-reviewer.json`) and the
   engine steering file (`.kiro/steering/music-engine.md`) SHALL state both
   rules, and THE reviewer SHALL reject a change that breaks either.
5. THE rules in criteria 1-3 SHALL be verified with property-based tests over
   random scores (`src/engine/teacherRules.test.ts`) and with the Brahms
   Op. 118 No. 2 and Chopin Op. 28 No. 20 passages the review rejected as
   examples.
