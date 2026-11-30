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
  - _Requirements: 2.1, 2.2, 2.3_

- [ ] 3. Add shared types to `src/engine/types.ts`
  - Add `ChordOverlay`, `UserProfile`, and `ScoreFile` types exactly as
    specified in the design's Data Models section. These are pure data shapes
    with no React or browser dependency.
  - Confirm that `StitchAnnotation` and `ProblemBar` will be defined locally
    in their component files (they are UI-layer types and do not go here).
  - Run `tsc --noEmit` to confirm no type errors are introduced.
  - _Requirements: 3.4, 7.1, 9.3_

- [ ] 4. Extend property-based tests in `src/engine/rewriter.test.ts`
  - [ ] 4.1 Verify Properties 1–9 are all present and passing at the required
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

- [ ]* 4.2 Write property test for the `samePitchClasses` helper used in
    Property 4.
    - **Property 4: Pitch-class conservation (helper coverage)**
    - **Validates: Requirements 15.1**

- [ ] 5. Extend property-based tests in `src/reach/reachModel.test.ts`
  - [ ] 5.1 Confirm existing monotonicity and `assessChord` properties are
    present and passing; add `arbKeyboard` coverage if any are keyboard-agnostic.
    - Monotonicity property: `justReachableCm` is monotone in span across all
      three `KeyboardSize` values — _Requirements: 17.2_
    - Single-note property: a single note is always `comfortable` — no requirement
      number, but defends the degenerate-chord guard used in Properties 1–3.
  - [ ]* 5.2 Write property test: `computeHandReach` returns `comfortableCm ≤
    justReachableCm` for all spans in [10, 30] and all keyboard sizes.
    - **Property 7: Monotonicity (reach model)**
    - **Validates: Requirements 17.2, 17.3**

- [ ] 6. Implement `src/score/musicXmlParser.ts`
  - Export `parseMusicXml(xml: string): ParseResult` where `ParseResult =
    { moments: Moment[]; singleStaffWarning: boolean }`.
  - Use OSMD instantiated into an off-screen `div` (not attached to `document`)
    to walk note data.
  - Two-staff documents: staff 1 → `right`, staff 2 → `left`.
  - One-staff documents: pitch ≥ MIDI 60 → `right`, pitch < 60 → `left`;
    set `singleStaffWarning = true`.
  - Group simultaneous notes (same bar + beatOffset) into one `Chord` per
    hand per `Moment`.
  - On malformed XML or OSMD error, throw `ParseError` (a subclass of `Error`)
    with a descriptive message naming the problem.
  - Every note in the source document appears exactly once as a `Note` in a
    `Chord`.
  - Create `src/score/musicXmlParser.test.ts` with example tests covering the
    two-staff case, single-staff split, and error path.
  - _Requirements: 5.2, 5.4, 5.5, 5.6, 12.1_

- [ ]* 6.1 Write property test for MusicXML round-trip fidelity.
    - **Property 10: MusicXML round-trip fidelity**
    - **Validates: Requirements 12.2, 12.3**
    - Minimum 200 runs in `src/score/exporter.test.ts` (depends on Task 8).
    - Comment: `// Feature: score-xray, Property 10: MusicXML round-trip fidelity`

- [ ] 7. Implement `src/score/midiParser.ts`
  - Export `parseMidi(buffer: ArrayBuffer): Moment[]`.
  - Use `@tonejs/midi` (`Midi` class). Track 0 → `right`, track 1 → `left`.
    If only one track, split at MIDI 60 as in the XML parser.
  - Notes starting within ±1 tick are grouped into one `Chord`. Duration:
    `note.durationTicks / ppq` beats.
  - Bar boundaries from time-signature events; default to 4/4 when absent.
  - On parse failure, throw `ParseError` with a descriptive message.
  - Create `src/score/midiParser.test.ts` with example tests (two-track,
    single-track split, 4/4 default quantisation).
  - _Requirements: 5.1, 5.3, 5.6, 5.7_

- [ ]* 7.1 Write property test for MIDI round-trip fidelity.
    - **Property 11: MIDI round-trip fidelity**
    - **Validates: Requirements 12.4**
    - Minimum 200 runs in `src/score/exporter.test.ts` (depends on Task 8).
    - Comment: `// Feature: score-xray, Property 11: MIDI round-trip fidelity`

- [ ] 8. Implement `src/score/exporter.ts`
  - Export `exportMusicXml(result: RewriteResult, originalXml: string): string`.
    - Parse `originalXml` with browser `DOMParser`.
    - For each `RewrittenMoment`, locate corresponding `<note>` elements by
      bar and beat offset. Apply each `RewriteMove` to mutate the DOM:
      `hand-off` moves the `<note>` to the other staff; `drop-double` / `omit`
      remove the `<note>`; `octave-shift` updates `<pitch>` children; `roll`
      adds `<arpeggiate>` to the chord parent.
    - Serialise with `XMLSerializer` and return the string.
  - Export `exportMidi(result: RewriteResult): ArrayBuffer`.
    - Construct a new `Midi` from scratch; emit `rewritten.right` notes to
      track 0 and `rewritten.left` notes to track 1; use `durationBeats`
      unchanged. Return `toArray()` as `ArrayBuffer`.
  - No network calls; all serialisation uses `Blob` and `URL` APIs.
  - Create `src/score/exporter.test.ts` with example tests (round-trip note
    count for MusicXML; correct pitch and duration for MIDI).
  - _Requirements: 11.2, 11.3, 11.4, 12.2, 12.3, 12.4_

- [ ] 9. Implement `src/audio/player.ts`
  - Export `createPlayer(): PlayerAPI` where `PlayerAPI` matches the interface
    in the design: `setScore`, `play`, `stop`, `isReady`.
  - Lazy-load piano samples from `/samples/audio/` as `AudioBuffer` objects
    on first `play()`. Cache in `Map<MidiPitch, AudioBuffer>`.
  - Schedule notes with `AudioContext.createBufferSource()` and
    `source.start(audioCtx.currentTime + offsetSecs)`.
  - Fire the `onBeat` callback via `setTimeout` timed to `audioCtx.currentTime`.
  - If `AudioContext` stays suspended after `resume()`, throw
    `AudioContextSuspendedError` (a subclass of `Error`).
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
