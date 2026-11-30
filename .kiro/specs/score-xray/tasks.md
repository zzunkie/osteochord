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
  - Added in run 08b: `chopin-op28-no15.xml` ("Raindrop"), bars 1–12, from
    `docs/sources/chopin-op28-no15/sec1.ly` (Mutopia ID 471, public domain,
    typeset by Magnus Lewis-Smith from the Peters edition). D-flat major, 5
    flats, 4/4. Left-hand notes the source writes on the upper staff are on
    staff 1. It has grace notes (bars 4 and 11) and a 7-in-2 run (bar 4); the
    sample check matches grace notes to the MIDI notes played just before
    their main note and allows one tick for the run.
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

- [x] 10. Implement `src/components/HandInput.tsx`
  - Changed for the one-screen layout: props are
    `{ onChange: (profile: UserProfile) => void; initialProfile?: UserProfile }`.
    There is no submit step: every valid change calls `onChange`, so the
    X-ray updates as the person types (Requirement 7.7). Default 18.0 cm,
    conventional keyboard (`DEFAULT_PROFILE`).
  - Numeric `<input>` for span in cm, `step="0.1"`, range 10.0–30.0. Outside the
    range (or empty, or not a number) an inline message appears
    (`role="alert"`, `aria-invalid`) and `onChange` is not called. The rule is
    the pure `validateSpan(text)`.
  - Radio group for keyboard size: `Conventional (6.5 in)`, `DS6.0 (6.0 in)`,
    `DS5.5 (5.5 in)`, each with a text description of octave width.
  - Measurement guide: a one-line "how to measure" and a small drawing of a
    flat hand with the thumb-tip to little-finger-tip span marked (labelled
    SVG). The earlier "ruler at 1:1 scale" was dropped: CSS centimetres are
    not physical centimetres on most screens.
  - The octave, ninth and tenth spans for the chosen keyboard
    (`intervalSpansCm` in `reachModel.ts`; 17.0 / 19.3 / 21.6 cm on the
    conventional keyboard) are shown with the Boyle, Boyle & Booker 2015
    citation beside them.
  - Does not call `computeHandReach`.
  - `src/components/HandInput.test.tsx`: default value, valid change, error
    message, keyboard change with the last valid span, keyboard descriptions,
    citation, labelled drawing.
  - _Requirements: 3.1, 3.2, 3.3, 3.5, 3.6, 3.7, 20.1, 20.3_

- [x]* 10.1 Write property test for input validation range.
    - **Property 12: Input validation covers all out-of-range spans**
    - **Validates: Requirements 3.1, 3.5**
    - 300 runs in `src/components/HandInput.test.tsx` through the rendered
      input, plus 300 runs that every in-range value is accepted.
    - Comment: `// Feature: score-xray, Property 12: Input validation covers all out-of-range spans`

- [x] 11. Implement `src/components/ScoreViewer.tsx`
  - Props: `{ xmlString, moments, timing, barOrder, singleStaff, overlays,
    selectedId, playingIds, stitches, spelling, onSelect, onRenderError }`.
    `overlays` is `AssessedChord[]` (a `ChordOverlay` with `id`,
    `shortfallCm` and `rolled`, from `src/engine/xray.ts`).
  - One OSMD instance per mount, imported on demand. OSMD gets a parsed
    `Document`, never a string (OSMD fetches strings that look like URLs).
    Notation is drawn in the off-white of the dark theme; title and credits are
    off (the app shows them).
  - Instead of coloured `<div>`s over the canvas, the viewer colours the
    noteheads themselves: after rendering it walks `GraphicSheet.MeasureList`
    (measure i = `barOrder[i]`, staff 1 = right hand; one-staff scores split at
    middle C), matches each staff entry to a chord id by bar, beat and hand
    (grace notes, rests and tie continuations skipped) and paints the
    notehead paths red (`#ff4b4b`) or amber (`#ffb224`).
  - Over the notation: a mark under each problem chord (solid for too wide,
    dashed for a stretch, so colour is not the only cue) with an
    `aria-label`/`title` such as "too wide, bar 3, right hand"; a ring round
    the selected chord; a glow on the chord that is playing (instead of a
    cursor line); the stitch marks (task 14).
  - Clicking a chord selects it. The score is one tab stop: arrow keys move
    from chord to chord (left/right in the same hand, up/down between hands),
    Home/End go to the first/last chord. The selected chord scrolls into view.
  - The score is drawn again when the width changes (ResizeObserver), so
    systems wrap to the space there is.
  - For a MIDI file (no notation) it draws a piano roll with the same marks.
  - Render failures call `onRenderError`.
  - `src/components/ScoreViewer.test.tsx` (OSMD mocked): marks and labels,
    notehead colouring, render error, piano roll, arrow keys.
  - _Requirements: 6.1, 6.2, 6.4, 6.5, 7.2, 7.3, 7.4, 7.5, 20.2, 20.5_

- [x] 12. Implement `src/components/SkeletonHand.tsx`
  - Props: `{ pitches, hand, reach, keyboard, status, rolled, shortfallCm,
    caption, reducedMotion? }`. Status and shortfall come from the reach model
    through the view; the component only draws.
  - SVG, seen from above: 88 keys at the real key positions of
    `keyCenterPositionCm` for the chosen keyboard; a hand with eight carpals,
    radius and ulna, five metacarpals and the phalanges of each finger with
    joint spaces, over a faint soft-tissue outline. The view pans to the chord
    at a fixed cm-to-pixel scale.
  - The bone layout is the pure `src/components/handPose.ts`: fingertips on
    the key centres, fingering by chord width (`assignFingers`), a left hand
    mirrored. The little finger keeps the melody (right hand) or the bass
    (left hand), so the thumb is what falls short.
  - A tendon line between thumb and little finger is slack at rest and pulls
    taut as the stretch nears `maxCenterToCenterCm(reach)`; amber at strain.
  - Too wide: the thumb stops at the limit, the missed keys turn red, hairline
    cracks appear on the bones at the widest gap between fingers, and a dashed
    gap is labelled "1.4 cm short" (`shortfallCm` in `reachModel.ts`).
  - A rolled chord shows the hand relaxed with a roll sign; a stitched chord
    that fits shows no cracks.
  - Animates between chords (240 ms); with `reducedMotion` or
    `prefers-reduced-motion: reduce` it jumps to each pose with no animation.
  - The text equivalent is the `<figcaption>` (also the SVG's `aria-label`),
    e.g. "Right hand, bar 2, beat 3: Db3, Eb3, G3, C4, Eb4. This chord is too
    wide. Your span of 18.0 cm is 1.3 cm short."
  - Tests: `handPose.test.ts` (fingering, key positions, reach limit, gap,
    cracks, rolled, finite coordinates for any input, blending) and
    `SkeletonHand.test.tsx`.
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 20.4_

- [x] 13. Implement `src/components/ProblemList.tsx`
  - `ProblemBar` is local: `{ bar, hand, worstStatus, chordId, chordCount,
    shortfallCm }`; `problemBars(chords)` groups by bar and hand. A chord that
    the rewrite rolls is not a problem.
  - Each `<li>` holds a button: "Bar 3, right hand / too wide, 1.4 cm short,
    2 chords" or "a stretch, reachable with strain". Choosing it selects the
    worst chord of the bar, which moves the hand there.
  - Empty state: "No problem chords. This score fits your span."
  - Status is in words; the coloured dot is decorative.
  - `src/components/ProblemList.test.tsx`: grouping, populated and empty list,
    selection.
  - _Requirements: 7.6, 20.2, 20.5_

- [x]* 13.1 Write property test for problem list completeness.
    - **Property 13: Problem list completeness**
    - **Validates: Requirements 7.6**
    - 300 runs on `problemBars` and 300 on the rendered list in
      `src/components/ProblemList.test.tsx`.
    - Comment: `// Feature: score-xray, Property 13: Problem list completeness`

- [x] 14. Implement `src/components/StitchOverlay.tsx`
  - `StitchAnnotation` is local:
    `{ id, bar, beatOffset, hand, moves: RewriteMove[], undone }`.
  - Props: `{ annotations, boxes, spelling, selectedId, onSelect }`. For each
    annotation not undone, a stitch glyph above the chord (below it for the
    left hand), with an `aria-label` and the reasons on hover.
  - Undo moved to `src/components/ChangeList.tsx` (the list of changes on the
    right, as the one-screen layout asks): each change shows where it is, a
    short label, one sentence per move and an "Undo" button; an undone change
    stays in the list with "Stitch again".
  - Reasons: `src/engine/describe.ts` turns each move into a sentence for the
    app ("The left hand takes E4, since it is free here and can reach it.")
    and a short label for the score ("L.H. takes E4", "roll", "omit Ab2"),
    with note names spelled for the key. The engine's `reason` strings are
    unchanged.
  - `src/components/StitchOverlay.test.tsx`: marks appear, undone marks are
    hidden, click selects, change list undo and redo callbacks.
  - _Requirements: 9.3, 9.4, 9.5, 9.6_

- [x] 15. Checkpoint — engine and components
  - All tests pass with `npm run test:run`.

The one-screen layout replaces the four views and the step bar the first
version of tasks 16–20 described (Measure → Score → X-ray → Export). The
tasks below say what was built instead.

- [x] 16. Implement `src/views/XrayView.tsx` (the one screen)
  - Left: `HandInput` and `ScorePicker`. Centre: score title, Stitch,
    version toggle, playback, a status line, a key, `ScoreViewer`, and the
    skeleton hand below. Right: problem list, change list, export.
  - Derives everything from `AppState` with `useMemo`, without re-parsing:
    `assessScore` on the original, `rewriteScore` once Stitch has been
    pressed (again whenever the span or keyboard changes), `withUndone` for
    undone changes, `resolveMoments` and `assessRewrite` for the stitched
    version, `summarizeRewrite` for the summary. These are pure functions in
    `src/engine/xray.ts`.
  - Stitch is disabled and reads "No rewrites needed" when no chord is
    unreachable — _Requirements: 9.8_
  - After Stitch the score shows the stitched version (the original MusicXML
    patched by `exportMusicXml(..., { directions: false })`), with stitch
    marks, and the summary reads e.g. "9 chords rewritten, melody and bass
    kept." — _Requirements: 9.1, 9.2, 9.3_
  - Undo and "Stitch again" per change; the chord's colour and the hand go
    back to the original state — _Requirements: 9.5, 9.6, 9.7_
  - Overlays and lists update as the span or keyboard changes; the score is
    kept — _Requirements: 7.7, 7.8_
  - The hand shows the selected chord in the version on screen; a Right
    hand / Left hand toggle switches to the other hand at the same moment.
  - _Requirements: 7.1–7.8, 8.2, 8.5, 9.1–9.8_

- [x] 17. Score loading: `src/components/ScorePicker.tsx`,
  `src/views/useScoreLoader.ts`, `src/score/loadScore.ts`
  - Four built-in pieces (title, composer, bars), Raindrop first, and "Open
    MusicXML or MIDI". Samples are fetched by path from `public/samples/`.
  - Files are read with the File API; `.xml`, `.musicxml`, `.mxl`, `.mid` and
    `.midi` are accepted. `.mxl` is supported: `fflate` unpacks it and the
    score named in `META-INF/container.xml` is read (else the first MusicXML
    file in the zip) — _Requirements: 5.1, 5.7_
  - Fetch failures and parse failures show an inline message that names the
    file; pressing the piece again retries; the current score stays —
    _Requirements: 4.3, 5.6_
  - One-staff scores show the middle-C notice — _Requirements: 5.5_
  - Playback (`src/views/usePlayback.ts`): Play original, Play stitched, Play
    both (original, then stitched, without a click between), Stop. The
    playing chord glows in the score, the hand follows its own hand's chords,
    and "Playing the original version: bar 3, beat 2" is shown. A suspended
    audio context shows "Your browser has kept sound off. Press play again to
    allow it." — _Requirements: 6.3, 6.4, 10.1–10.6_
  - Nothing is sent anywhere — _Requirements: 4.4, 5.7, 22.1_
  - Tests: `src/score/loadScore.test.ts`.

- [x] 18. Export: `src/components/ExportControls.tsx`
  - Download MusicXML (`exportMusicXml`, `application/xml`) and Download MIDI
    (`exportMidi` with the score's timing, `audio/midi`), plus Print.
  - Before Stitch both downloads are `aria-disabled` with the title "Run
    Stitch first" and a line saying so — _Requirements: 11.6_
  - A score opened from MIDI can only be saved as MIDI.
  - File names: `{name}-stitched.musicxml` and `{name}-stitched.mid`, where
    `name` is the file name without its extension — _Requirements: 11.5_
  - The MusicXML direction above each changed chord is the short label
    ("roll", "L.H. takes E4", "G#4 octave up"); the full reason stays in the
    app.
  - Files are made with `Blob` and `URL.createObjectURL` —
    _Requirements: 11.2, 11.3, 11.4, 22.1_

- [x] 19. Measure step folded into the left panel
  - There is no `MeasureView`: `HandInput` sits in the left panel and the view
    calls `computeHandReach` for both hands from the current profile —
    _Requirements: 3.4_

- [x] 20. Wire `src/App.tsx`
  - `AppState` is a reducer in `src/views/appState.ts`: `{ profile, score,
    loading, loadError, renderError, stitched, undone, view, selectedId }`.
    `score` holds the parsed original moments for the whole session, so undos
    never re-parse — _Requirements: 9.7_
  - With one view there is no context and no routing; `App` passes state and
    dispatch to `XrayView`.
  - On first load the Raindrop prelude (Chopin Op. 28 No. 15, bars 1–12)
    opens at 20.1 cm, the average span of women in the study, on a
    conventional keyboard, and the chord that misses by most (else the first
    stretch) is selected. Presets beside the span: "Average woman, 20.1 cm"
    and "Average man, 22.6 cm", citing Boyle, Boyle & Booker 2015. (Run 08
    opened Rachmaninoff at 18.0 cm, where no chord is too wide; changed in
    run 08b.)
  - "Sources" dialog in the header: Boyle, Boyle & Booker 2015; the Mutopia
    sources and licenses (Rachmaninoff CC BY-SA 4.0, Chopin and Brahms public
    domain); "Piano sounds: Salamander Grand Piano by Alexander Holm, CC BY
    3.0."
  - No analytics, tracking or advertising scripts — _Requirements: 22.3_
  - Tests: `src/views/appState.test.ts`, `src/App.test.tsx` (default load at
    20.1 cm with only a same-site fetch; span change, Stitch, summary, undo,
    export enabled).
  - _Requirements: 9.7, 20.3, 22.3_

- [x] 21. Checkpoint — views and integration
  - All tests pass with `npm run test:run`; `npm run build` succeeds.

- [x] 22. Integration test: load each sample excerpt, assess reach, verify overlay counts
  - In `src/score/sampleReach.test.ts`, load each of the four `public/samples/`
    files via `parseMusicXml` and call `assessScore` (the app's own
    assessment) on every chord, on a conventional keyboard. Spans are the
    study's averages (20.1 cm women, 22.6 cm men; Boyle et al. 2015) and the
    17.0 and 18.0 cm of the earlier default. Facts asserted, all read from the
    files:
    - Chopin Op. 28 No. 15 ("Raindrop", bars 1–12), the default sample, at
      20.1 cm: eight chords too wide and none a stretch. Right hand bar 3
      beats 1 and 4, bar 4 beats 1 and 4, bar 7 beats 1 and 4, bar 8 beat 1;
      left hand bar 9 beat 4 (D-flat 3, C-flat 4, F4). The widest, C4–A-flat
      4–F5 in bars 4 and 8, is 3.8 cm short. At 22.6 cm five are still too
      wide and three are a stretch — _Requirements: 7.1_
    - Chopin Op. 28 No. 20: three ninths (bars 2, 6, 10) too wide at 18.0 cm, a
      stretch at 20.1 cm.
    - Rachmaninoff Op. 3 No. 2 (bars 1–13) has no chord wider than an octave:
      nothing too wide at 17.0 cm, 142 chords a stretch at 17.0 and 18.0 cm,
      every chord comfortable at 20.1 cm.
    - Brahms Op. 118 No. 2: right hand bars 2 and 10 (F-sharp 4 to A5, 20.45 cm
      needed) are 0.35 cm short at 20.1 cm and reachable at 22.6 cm.
    - At each span, `problemBars` lists exactly the bars (by hand and status)
      with a chord that is a stretch or too wide — _Requirements: 7.6_
  - `singleStaffWarning` is false for all four files (each has two staves) —
    _Requirements: 5.4_
  - `src/App.test.tsx` checks the same default on screen: Raindrop at 20.1 cm
    says "8 chords are too wide for your 20.1 cm span.", chooses bar 4 beat 1
    (3.8 cm short), and Stitch rewrites the eight chords with melody and bass
    kept.
  - _Requirements: 5.4, 7.1, 7.6_

- [x]* 22.1 Write property test: for any `Moment[]` with known reach statuses,
    the derived `ProblemBar[]` contains exactly the bars that have at least one
    strain or unreachable chord.
    - **Property 13: Problem list completeness (integration)**
    - **Validates: Requirements 7.6**
    - Done in `src/score/problemBarsProperty.test.ts`: generated `Moment[]`
      go through `assessScore` and `problemBars`, and the listed bars are
      compared with bars worked out directly from `assessChord`.

- [x] 23. Integration test: load → rewrite → export → re-parse → verify invariants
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
  - Done in `src/score/roundTrip.test.ts`, for all five samples at 18.0,
    20.1 and 22.6 cm, and Chopin Op. 28 No. 20 also at 16 cm. A rolled chord
    is the one exception to Property 1: it is played as an arpeggio, not held.
    The MIDI check allows for MIDI holding one pitch once per hand at a time.

- [x] 24. Final checkpoint — all tests pass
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
