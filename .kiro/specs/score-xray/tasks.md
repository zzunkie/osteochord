# Implementation Plan: score-xray

## Overview

Wire the existing pure-TypeScript reach model and rewrite engine to a full
React UI: hand-span entry, score loading (built-in excerpts and file upload),
visual X-ray overlays, single-button chord rewriting, side-by-side playback
comparison, and MusicXML / MIDI export. All processing stays in the browser.

The plan follows the module-dependency order set by the architecture (pure TS
→ score I/O → React components → views → integration) so each step compiles
and is testable in isolation before the next layer depends on it.

---

## Tasks

- [x] 1. Add `.gitignore` for `node_modules` and build output
  - Create `.gitignore` at the repository root.
  - Entries must include `node_modules/`, `dist/`, and `.DS_Store` at minimum.
  - _Requirements: 1.1_

- [x] 2. Author three sample MusicXML excerpts in `public/samples/`
  - Transcribed from the Mutopia LilyPond sources in `docs/sources/*.ly`, not
    from memory. The first version of this task described the music from memory
    and was wrong, so this entry replaces it. Pitches, durations, rests, ties,
    voices and staff changes follow the source. Slurs, articulations, dynamics
    and markup are not transcribed.
  - `rachmaninoff-op3-no2.xml`: measures 1–13 (Mutopia ID 2033, CC BY-SA 4.0).
    Measure 1 is the implicit two-beat pickup. C-sharp minor, 4 sharps, 4/4,
    two staves. From measure 3 each hand splits into two voices.
  - `chopin-op28-no20.xml`: measures 1–13, the whole prelude (Mutopia ID 472,
    public domain). C minor, 3 flats, 4/4, two staves. The right hand's second
    and third voices sit in staff 1.
  - `brahms-op118-no2.xml`: measure 0 is the implicit one-beat pickup, then
    measures 1–16 (Mutopia ID 535, public domain). A major, 3 sharps, 3/4, two
    staves. The source writes the upper staff under `\transpose c c'`, so the
    file uses the sounding pitch, one octave above the written names. Notes the
    source moves to the lower staff with `\m` and `\u` are on staff 2.
  - Each file carries work title, composer, source edition, Mutopia ID and
    rights in its header.
  - Check: `src/score/samples.test.ts` runs each sample against the reference
    MIDI in `docs/sources/*.mid`. Mutopia rendered those MIDI files from the
    same LilyPond sources. The test asserts two staves, the measure count, no
    negative time, every voice filling each measure, and that the notes in the
    first measures (1–13, 1–13, 0–16) match the MIDI by onset in quarter notes
    and MIDI pitch. All three pass. The parsing and comparison code is in
    `src/score/sampleCheck.ts`.
  - The comparison uses sets, not multisets. The reference MIDI writes one note
    when a pitch already sounds on the same track. Brahms doubles pitches
    between its voices (F#4 in both voices of measure 1), so counting
    duplicates would fail correct XML.
  - Hook `.kiro/hooks/sample-check-on-save.json` runs the sample test whenever a
    file in `public/samples/` is saved. It is a command hook, so saves do not
    call the model.
  - Dev dependencies added for the test: `@xmldom/xmldom` (MusicXML parsing in
    Node) and `@types/node` (`node:fs` in the test, needed by `tsc -b`).
  - Not done: the files were not loaded in OSMD and were not checked against
    the MusicXML 3.1 schema. The MIDI check verifies content, not schema order.
  - Fixed in the data-layer session: `rachmaninoff-op3-no2.xml` had a bare `&`
    in `<source>` ("Bosworth & Co."), so it was not well-formed XML. The
    test-only reader (xmldom) accepted it; a browser's `DOMParser` and OSMD
    would not. It is now `&amp;`. All three files pass `xmllint --noout`, and
    `musicXmlParser.test.ts` parses them with jsdom's strict `DOMParser`.
  - _Requirements: 2.1, 2.2, 2.3_

- [x] 3. Add shared types to `src/engine/types.ts`
  - Add `ChordOverlay`, `UserProfile`, and `ScoreFile` types exactly as
    specified in the design's Data Models section. These are pure data shapes
    with no React or browser dependency.
  - Confirm that `StitchAnnotation` and `ProblemBar` will be defined locally
    in their component files (they are UI-layer types and do not go here).
  - Run `tsc --noEmit` to confirm no type errors are introduced.
  - Also added `BarTiming` and `ScoreTiming` (bar lengths in quarter notes and
    the tempo). A `Moment[]` cannot say how long a bar is, and playback and
    MIDI export need that. `src/engine/timing.ts` holds the helpers
    (`barStartBeats`, `absoluteBeats`). `src/engine/resolve.ts` adds
    `resolveMoments(result)`, which puts a handed-off note into the receiving
    hand: `RewrittenChord.rewritten` holds only the notes that stay.
  - _Requirements: 3.4, 7.1, 9.3_

- [x] 4. Extend property-based tests in `src/engine/rewriter.test.ts`
  - [x] 4.1 Verify Properties 1–9 are all present and passing at the required
    minimum run counts; add any missing test cases.
    - Property 1 (reach): 500 runs — _Requirements: 13.1, 13.2_
    - Property 2 (melody): 500 runs — _Requirements: 14.1, 14.3_
    - Property 3 (bass): 500 runs — _Requirements: 14.2, 14.3_
    - Property 4 (pitch-class conservation): 500 runs — _Requirements: 15.1, 15.4_
    - Property 5 (third/seventh protection): 300 runs — _Requirements: 15.2, 15.3, 15.4_
    - Property 6 (no-op on fitting scores): 300 runs — _Requirements: 16.1, 16.2, 16.3_
    - Property 7 (monotonicity): 300 runs — _Requirements: 17.1, 17.2, 17.3_
    - Property 8 (idempotence): 500 runs — _Requirements: 18.1, 18.2_
    - Property 9 (duration invariance): 500 runs — _Requirements: 19.1, 19.3_
  - Each test must carry the comment:
    `// Feature: score-xray, Property N: <property title>`
  - Run `npm run test:run` and confirm all pass.
  - Done: the numbers now follow the design (the steering file lists the same
    invariants as seven). Properties 1–4 and 7–9 also run on whole random
    scores through `rewriteScore` and `resolveMoments`, so hand-offs are
    covered. Property 5 checks every omit against the notes of the chord it
    left, not only a minor triad. Property 8 also asserts that the second pass
    makes no moves. All pass at 30,000 runs each.

- [x]* 4.2 Write property test for the `samePitchClasses` helper used in
    Property 4.
    - **Property 4: Pitch-class conservation (helper coverage)**
    - **Validates: Requirements 15.1**

- [x] 5. Extend property-based tests in `src/reach/reachModel.test.ts`
  - [x] 5.1 Confirm existing monotonicity and `assessChord` properties are
    present and passing; add `arbKeyboard` coverage if any are keyboard-agnostic.
    - Monotonicity property: `justReachableCm` is monotone in span across all
      three `KeyboardSize` values — _Requirements: 17.2_
    - Single-note property: a single note is always `comfortable` — no requirement
      number, but defends the degenerate-chord guard used in Properties 1–3.
  - [x]* 5.2 Write property test: `computeHandReach` returns `comfortableCm ≤
    justReachableCm` for all spans in [10, 30] and all keyboard sizes.
    - **Property 7: Monotonicity (reach model)**
    - **Validates: Requirements 17.2, 17.3**

- [x] 6. Implement `src/score/musicXmlParser.ts`
  - Export `parseMusicXml(xml: string): ParseResult` where `ParseResult =
    { moments: Moment[]; singleStaffWarning: boolean; timing: ScoreTiming }`.
  - Read the XML directly with the DOM (`DOMParser`), not through OSMD. The
    exporter has to find the same `<note>` elements again, and OSMD cannot be
    loaded in Node tests. The shared reader is `src/score/musicXmlModel.ts`.
    OSMD stays the renderer in `ScoreViewer`.
  - Handles what the three samples contain: several voices per staff with
    `<backup>` / `<forward>`, chords, ties (a tied chain is one note at its
    first onset with the total duration), a pickup measure (its length is what
    its voices fill), and grace notes (skipped, ignored for reach).
  - `Moment.bar` is the printed measure number (Brahms pickup = 0, Rachmaninoff
    pickup = 1). When the numbers are not distinct whole numbers, measures are
    numbered 1, 2, 3.
  - Two-staff documents: staff 1 → `right`, staff 2 → `left`. One-staff
    documents: pitch ≥ MIDI 60 → `right`, pitch < 60 → `left`; set
    `singleStaffWarning = true`.
  - Group simultaneous notes (same bar + beatOffset) into one `Chord` per
    hand per `Moment`.
  - Throw `ParseError` (a subclass of `Error`) with a message naming the
    problem for: text that is not XML, XML that is not MusicXML, a timewise
    score, more than one part, more than two staves, no notes, a backup past
    the start of a bar, an unreadable pitch.
  - Every sounded note in the source document appears exactly once as a
    `Note` in a `Chord`.
  - `src/score/musicXmlParser.test.ts` covers the two-staff case, single-staff
    split, the error path, each feature above on small scores, and the three
    samples: measure counts, moments per hand, the same (onset, pitch) notes
    as `sampleCheck.ts`, and each hand matching the matching staff of the
    reference MIDI.
  - Tests that use `DOMParser` run in jsdom (`// @vitest-environment jsdom` in
    the file); `jsdom` is a dev dependency.
  - _Requirements: 5.2, 5.4, 5.5, 5.6, 12.1_

- [x]* 6.1 Write property test for MusicXML round-trip fidelity.
    - **Property 10: MusicXML round-trip fidelity**
    - **Validates: Requirements 12.2, 12.3**
    - Minimum 200 runs in `src/score/exporter.test.ts` (depends on Task 8).
    - Comment: `// Feature: score-xray, Property 10: MusicXML round-trip fidelity`

- [x] 7. Implement `src/score/midiParser.ts`
  - Export `parseMidi(buffer: ArrayBuffer): Moment[]`, and
    `parseMidiScore(buffer): ParseResult` which also returns the bar lengths,
    tempo and single-staff warning. `parseMidi` returns its `moments`.
  - Use `@tonejs/midi` (`Midi` class). Track 0 → `right`, track 1 → `left`.
    Tracks without notes (a tempo track) and percussion tracks are not counted.
    With one track, or more than two, split at MIDI 60 as in the XML parser and
    set the warning. Tracks named "Right hand" / "Left hand" (what
    `exportMidi` writes) decide the hands by name.
  - Notes starting within ±1 tick are grouped into one `Chord`. Duration:
    `note.durationTicks / ppq` beats.
  - Bar boundaries from time-signature events; default to 4/4 when absent.
    Tempo is the first tempo event, 120 when the file has none.
  - On parse failure, throw `ParseError` with a descriptive message.
  - `src/score/midiParser.test.ts` has example tests (two-track, single-track
    split, 4/4 default quantisation, time-signature changes, errors) and
    compares the reference MIDI of each sample with the MusicXML parse.
  - _Requirements: 5.1, 5.3, 5.6, 5.7_

- [x]* 7.1 Write property test for MIDI round-trip fidelity.
    - **Property 11: MIDI round-trip fidelity**
    - **Validates: Requirements 12.4**
    - Minimum 200 runs in `src/score/exporter.test.ts` (depends on Task 8).
    - Comment: `// Feature: score-xray, Property 11: MIDI round-trip fidelity`

- [x] 8. Implement `src/score/exporter.ts`
  - Export `exportMusicXml(result: RewriteResult, originalXml: string): string`.
    - Patch the original document: parse `originalXml` with `DOMParser`, change
      only the notes the rewrite touched, add one short `<words>` direction
      with the reasons before each rewritten chord, and serialise with
      `XMLSerializer`. Clefs, key and time signatures, slurs, dynamics and
      untouched bars survive. A rewrite with no moves returns `originalXml`
      unchanged.
    - Locate notes with the same reader the parser uses (`musicXmlModel.ts`),
      by bar, beat offset and hand. A tied note is edited along its whole tie.
    - `hand-off`: change the note's `<staff>` (a cross-staff note). In a
      one-staff score the note stays where it is.
    - `drop-double` / `omit`: remove the `<note>`. If it led a chord, the next
      chord note takes over. If it is alone at its place in a voice, it
      becomes a rest of the same length so the voice keeps its timing.
    - `octave-shift`: update `<octave>`.
    - `roll`: add `<arpeggiate/>` inside `<notations>` of each note left in the
      chord (MusicXML puts it there, not on a chord parent).
    - Throw `ExportError` when the rewrite does not belong to the score.
  - Export `exportMidi(result: RewriteResult, timing?: ScoreTiming): ArrayBuffer`.
    - Construct a new `Midi`; emit the resolved right-hand notes (handed-off
      notes included) to track 0 and left-hand notes to track 1, named "Right
      hand" and "Left hand"; use `durationBeats` unchanged. Write the tempo
      and one time-signature event per change of bar length, so a pickup bar
      survives. Without `timing`, bars are 4/4.
    - A MIDI track cannot hold one pitch twice at once. Two copies that start
      together become one note (the longer); a copy struck again while it
      still sounds ends where the new one begins.
  - No network calls; all serialisation uses `Blob` and `URL` APIs (in the
    view).
  - Create `src/score/exporter.test.ts` with example tests for each move,
    the three samples at several spans, and MIDI pitch, duration, tracks and
    bars.
  - _Requirements: 11.2, 11.3, 11.4, 12.2, 12.3, 12.4_

- [x] 9. Implement `src/audio/player.ts`
  - Export `createPlayer(options?): PlayerAPI` where `PlayerAPI` is an
    interface with `setScore(moments, timing?)`, `play(onBeat?): Promise<void>`,
    `stop()` and `isReady`. Views and tests depend on the interface;
    `src/audio/fakePlayer.ts` has `createFakePlayer()` for tests.
  - Play with Tone.js and the Salamander Grand Piano samples (Alexander Holm,
    CC BY 3.0; credit in `docs/sources/README.md`). The 30 MP3 files are in
    `public/samples/audio/salamander/` and are fetched from there by
    `Tone.Sampler` on the first `play()`. Tone.js is imported on demand.
  - Schedule notes on Tone's Transport with `Part`s, so `stop()` can cancel
    notes that have not sounded. Fire `onBeat(bar, beatOffset)` through
    `Tone.Draw` at the time each moment sounds.
  - `schedulePlayback(moments, timing)` is pure and holds the timing maths.
  - If the `AudioContext` is still suspended after `start()`, reject with
    `AudioContextSuspendedError` (a subclass of `Error`).
  - `src/audio/player.test.ts` tests the schedule, the sample list against the
    files in `public/`, and the fake. The Tone.js player itself was checked
    once in headless Chrome (samples load, beats fire at the right times,
    `stop()` cancels), not in the test suite.
  - _Requirements: 6.3, 10.1, 10.6, 21.3_

- [ ] 10. Implement `src/components/HandInput.tsx`
  - Accept props `{ onSubmit: (profile: UserProfile) => void; initialProfile?: UserProfile }`.
  - Numeric `<input>` for span in cm, `step="0.1"`, range 10.0–30.0. Display
    an inline validation message and block submission when the value is outside
    this range.
  - Radio group for keyboard size: `Conventional (6.5 in)`, `DS6.0 (6.0 in)`,
    `DS5.5 (5.5 in)`, each with a text description of octave width.
  - Measurement guide: a ruler SVG at 1:1 scale labelled in cm illustrating
    the thumb-tip to little-finger-tip measurement.
  - Boyle, Boyle & Booker 2015 citation alongside every threshold number
    shown to the user.
  - On valid submission, call `onSubmit({ span15Cm, keyboard })`. Do not call
    `computeHandReach` here — that is the view's responsibility.
  - Meets WCAG 2.1 AA: all labels associated with inputs; keyboard-operable.
  - Create `src/components/HandInput.test.tsx` with example tests for the
    validation message and the submit callback.
  - _Requirements: 3.1, 3.2, 3.3, 3.5, 3.6, 3.7, 20.1, 20.3_

- [ ]* 10.1 Write property test for input validation range.
    - **Property 12: Input validation covers all out-of-range spans**
    - **Validates: Requirements 3.1, 3.5**
    - Minimum 300 runs in `src/components/HandInput.test.tsx`.
    - Comment: `// Feature: score-xray, Property 12: Input validation covers all out-of-range spans`

- [ ] 11. Implement `src/components/ScoreViewer.tsx`
  - Accept props `{ xmlString, overlays, playbackPosition, onRenderError }` as
    specified in the design.
  - Create one OSMD instance per mount. `useEffect` calls `osmd.load(xmlString)`
    then `osmd.render()` when `xmlString` changes.
  - Position overlay `<div>` elements absolutely over the OSMD canvas using
    `osmd.GraphicSheet` coordinates. Colour: `unreachable` → `#e53e3e`,
    `strain` → `#d69e2e`. Each overlay carries an `aria-label` text
    description (e.g. "unreachable chord, bar 3").
  - Advance a vertical cursor line on each `onBeat` callback.
  - Catch OSMD render failures and call `onRenderError` with the error.
  - Create `src/components/ScoreViewer.test.tsx` with example tests for
    overlay rendering given a known `ChordOverlay[]` and for ARIA label
    presence.
  - _Requirements: 6.1, 6.2, 6.4, 6.5, 7.2, 7.3, 7.4, 7.5, 20.2, 20.5_

- [ ] 12. Implement `src/components/SkeletonHand.tsx`
  - Accept props `{ chord, reach, keyboard, reducedMotion }` as specified in
    the design.
  - SVG component: keyboard diagram (white and black key rectangles scaled to
    `KeyboardSize`) plus a layered hand skeleton (metacarpals + phalanges for
    all five fingers) with named joints.
  - Compute finger positions from chord pitches using `flatSpanCm` from
    `src/reach/geometry.ts`.
  - Strain states: `strain` → amber (`#d69e2e`) stroke; `unreachable` → red
    (`#e53e3e`) stroke with a subtle distortion transform on stretch segments;
    neither → neutral (`#e2e8f0`).
  - When `reducedMotion` is true, or when
    `window.matchMedia('(prefers-reduced-motion: reduce)').matches`, render a
    static frame with no CSS transitions or keyframe animations.
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 20.4_

- [ ] 13. Implement `src/components/ProblemList.tsx`
  - Accept props `{ problems: ProblemBar[] }` where `ProblemBar` is defined
    locally as `{ bar: number; hand: Hand; worstStatus: 'strain' | 'unreachable' }`.
  - Render a `<ul>` list; each `<li>` reads: "Bar {n} — {hand} hand —
    {status label}".
  - Empty state: "No problem chords — this score fits your span."
  - Text-only indicators — no colour-only marks.
  - Create `src/components/ProblemList.test.tsx` with example tests for
    populated and empty states.
  - _Requirements: 7.6, 20.2, 20.5_

- [ ]* 13.1 Write property test for problem list completeness.
    - **Property 13: Problem list completeness**
    - **Validates: Requirements 7.6**
    - Minimum 300 runs in `src/components/ProblemList.test.tsx`.
    - Comment: `// Feature: score-xray, Property 13: Problem list completeness`

- [ ] 14. Implement `src/components/StitchOverlay.tsx`
  - Define `StitchAnnotation` locally:
    `{ id: string; bar: number; beatOffset: number; hand: Hand; moves: RewriteMove[]; undone: boolean }`.
  - Accept props `{ annotations: StitchAnnotation[]; onUndo: (id: string) => void }`.
  - For each annotation with `undone === false`, render a stitch marker (SVG
    thread icon) positioned over the chord plus a tooltip/popover listing each
    move's `reason` text and an "Undo" button.
  - The "Undo" button calls `onUndo(id)`.
  - Create `src/components/StitchOverlay.test.tsx` with example tests: annotations
    appear, undo callback fires, undone annotations are hidden.
  - _Requirements: 9.3, 9.4, 9.5, 9.6_

- [ ] 15. Checkpoint — engine and components
  - Ensure all tests pass with `npm run test:run`, ask the user if questions arise.

- [ ] 16. Implement `src/views/XrayView.tsx`
  - Mounted when both `userProfile` and `moments` are present in `AppState`.
  - On mount and when `userProfile` changes: call `assessChord` for every chord
    in `moments`; derive `ChordOverlay[]` and `ProblemBar[]` without re-parsing
    the score.
  - Render `ScoreViewer` (with overlays and playback position), `SkeletonHand`
    (driven by cursor), `ProblemList`, and the "Stitch" button.
  - "Stitch" button disabled and labelled "No rewrites needed" when no chord
    has `ReachStatus` `unreachable` — _Requirements: 9.8_
  - Stitch button handler: calls `rewriteScore(moments, rightReach, leftReach,
    keyboard)` and stores `RewriteResult` in `AppState` — _Requirements: 9.1, 9.2_
  - When `rewriteResult` is present, render `StitchOverlay` — _Requirements: 9.3_
  - Undo handler: adds chord ID to `undoneChords` in `AppState`; re-derives
    the stitched `Moment[]` skipping undone IDs — _Requirements: 9.5, 9.6, 9.7_
  - Overlays and `ProblemList` update immediately when span or keyboard
    changes; score is not discarded — _Requirements: 7.7, 7.8_
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 9.1, 9.2, 9.3,
    9.5, 9.6, 9.7, 9.8_

- [ ] 17. Implement `src/views/ScoreView.tsx`
  - Score-selection panel: three built-in excerpt cards (title + composer,
    per requirements 2.3) plus a file-upload `<input>` accepting `.xml`,
    `.mxl`, `.mid`, `.midi`.
  - Built-in card click: fetch `public/samples/{filename}` by relative URL and
    pass the text to `parseMusicXml`; store `moments` in `AppState` —
    _Requirements: 4.1, 4.2, 4.4_
  - File upload: read the file entirely in-browser with the File API; dispatch
    to `parseMusicXml` or `parseMidi` based on extension; store `moments` —
    _Requirements: 5.1, 5.7_
  - On fetch failure: inline error naming the file; offer retry or choose
    another excerpt — _Requirements: 4.3_
  - On parse failure: catch `ParseError`; display descriptive inline message;
    do not navigate away — _Requirements: 5.6_
  - Display one-time notice when `singleStaffWarning` is true — _Requirements: 5.5_
  - Render `ScoreViewer` (no overlays) when score is loaded — _Requirements: 6.1_
  - Playback controls (play/stop) drive the Player; on `AudioContextSuspendedError`
    show "tap to enable audio" prompt — _Requirements: 6.3, 10.6_
  - `ScoreLoader` must not transmit file contents to any network endpoint —
    _Requirements: 4.4, 5.7, 22.1_

- [ ] 18. Implement `src/views/ExportView.tsx`
  - Enabled only when `rewriteResult` is present in `AppState`.
  - MusicXML download button: call `exportMusicXml(rewriteResult,
    scoreFile.xmlString!)`, wrap in a `Blob` with MIME `application/xml`,
    trigger download via `URL.createObjectURL` — _Requirements: 11.2_
  - MIDI download button: call `exportMidi(rewriteResult)`, wrap in a `Blob`
    with MIME `audio/midi`, trigger download — _Requirements: 11.3_
  - Both buttons disabled with tooltip "Run Stitch first" when `rewriteResult`
    is null — _Requirements: 11.6_
  - Filenames: `{scoreFile.name}.xml` and `{scoreFile.name}.mid` —
    _Requirements: 11.5_
  - No network calls; all serialisation uses `Blob` and `URL` APIs —
    _Requirements: 11.4, 22.1_
  - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_

- [ ] 19. Implement `src/views/MeasureView.tsx`
  - Render `HandInput`. On submit, call `computeHandReach(span15Cm, keyboard)`
    from `src/reach/reachModel.ts` and update `AppState` via context. Navigate
    to `ScoreView` on success.
  - _Requirements: 3.4_

- [ ] 20. Wire `src/App.tsx` — global `AppState` context and view routing
  - Define and provide `AppState` via React context:
    `{ userProfile, scoreFile, moments, rewriteResult, undoneChords }`.
  - Render a step bar: Measure → Score → X-ray → Export. Each step becomes
    active only when its prerequisites are met (X-ray tab requires both
    `userProfile` and `moments`; Export tab requires `rewriteResult`).
  - Navigation is a `currentView: ViewName` string in state — no external
    router.
  - Retain the original `Moment[]` in `AppState` throughout the session so
    individual stitch undos do not require re-parsing — _Requirements: 9.7_
  - No third-party analytics, tracking, or advertising scripts —
    _Requirements: 22.3_
  - _Requirements: 9.7, 20.3, 22.3_

- [ ] 21. Checkpoint — views and integration
  - Ensure all tests pass with `npm run test:run`, ask the user if questions arise.

- [ ] 22. Integration test: load each sample excerpt, assess reach, verify overlay counts
  - In `src/score/musicXmlParser.test.ts` (or a new integration test file),
    load each of the three `public/samples/` files via `parseMusicXml`.
  - For a 17 cm span on a conventional keyboard, call `assessChord` on every
    chord in the resulting `Moment[]` and assert:
    - At least one chord in Rachmaninoff Op. 3 No. 2 has `ReachStatus`
      `unreachable` (the documented tenth in bar 1) — _Requirements: 7.1_
    - The `ProblemBar` list (derived from overlays) contains exactly the bars
      with strain or unreachable chords and no comfortable-only bars —
      _Requirements: 7.6_
  - Confirm `singleStaffWarning` is false for all three files (each has two
    staves) — _Requirements: 5.4_
  - _Requirements: 5.4, 7.1, 7.6_

- [ ]* 22.1 Write property test: for any `Moment[]` with known reach statuses,
    the derived `ProblemBar[]` contains exactly the bars that have at least one
    strain or unreachable chord.
    - **Property 13: Problem list completeness (integration)**
    - **Validates: Requirements 7.6**

- [ ] 23. Integration test: load → rewrite → export → re-parse → verify invariants
  - Load `chopin-op28-no20.xml` via `parseMusicXml`. Run `rewriteScore` for
    a 16 cm span, conventional keyboard.
  - Assert Property 1: every chord in the `RewriteResult` fits within
    `justReachableCm` for that span — _Requirements: 13.1_
  - Export the result to MusicXML via `exportMusicXml`. Re-parse the exported
    string with `parseMusicXml`. Assert:
    - Same number of `Moment` entries — _Requirements: 12.2_
    - Every note present in the rewritten `Moment[]` appears in the re-parsed
      `Moment[]` with the same pitch, hand, bar, and beatOffset — _Requirements: 12.2_
  - Export the result to MIDI via `exportMidi`. Re-parse the buffer with
    `parseMidi`. Assert every note has the same pitch, within 1 tick of
    duration — _Requirements: 12.4_
  - _Requirements: 12.2, 12.3, 12.4, 13.1_

- [ ] 24. Final checkpoint — all tests pass
  - Run `npm run test:run` and confirm the full suite passes. Ask the user if
    questions arise.

---

## Notes

- Tasks marked `*` are optional sub-tasks and can be skipped for a faster MVP,
  but each maps to a formal property that the design requires.
- Each task references specific requirement IDs for traceability.
- Property-based tests use **fast-check**; run them with `npm run test:run`
  (single-pass, no watch mode).
- Tasks 6.1 and 7.1 depend on Task 8 (exporter) being complete before the
  round-trip tests can run; they are listed after Task 8 in the dependency graph.
- The `StitchAnnotation` type is local to `StitchOverlay.tsx`; `ProblemBar`
  is local to `ProblemList.tsx`. Neither goes in `src/engine/types.ts`.
- No server-side code exists in this project; every task targets browser-only
  or Node-testable code.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "3"] },
    { "id": 2, "tasks": ["4.1", "5.1"] },
    { "id": 3, "tasks": ["4.2", "5.2"] },
    { "id": 4, "tasks": ["6.1", "7.1"] },
    { "id": 5, "tasks": ["8", "9"] },
    { "id": 6, "tasks": ["10.1", "11", "12", "13.1", "14"] },
    { "id": 7, "tasks": ["15"] },
    { "id": 8, "tasks": ["16", "17", "18", "19"] },
    { "id": 9, "tasks": ["20"] },
    { "id": 10, "tasks": ["21"] },
    { "id": 11, "tasks": ["22.1", "23"] },
    { "id": 12, "tasks": ["24"] }
  ]
}
```
