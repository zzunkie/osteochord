# Implementation Plan: score-xray

## Overview

Wire the existing pure-TypeScript reach model and rewrite engine to a full
React UI: hand-span entry, score loading (built-in excerpts and file upload),
visual X-ray overlays, single-button chord rewriting, side-by-side playback
comparison, and MusicXML / MIDI export.

The plan follows the module-dependency order set by the architecture (pure TS
→ score I/O → React components → views → integration) so each step compiles
and is testable in isolation before the next layer depends on it. Tasks 25
onward record the work done after task 24.

---

## Tasks

- [x] 1. Add `.gitignore` for `node_modules` and build output
  - Create `.gitignore` at the repository root.
  - Entries must include `node_modules/`, `dist/`, and `.DS_Store` at minimum.
  - _Requirements: 1.1_

- [x] 2. Transcribe the five sample MusicXML excerpts in `public/samples/`
  - Kiro transcribed each excerpt from the Mutopia Project LilyPond source in
    `docs/sources/`. Pitches, durations, rests, ties, voices and staff changes
    follow the source. Slurs, articulations, dynamics and markup are not
    transcribed. The list the app shows is `src/views/samples.ts`.
  - `brahms-op39-no15.xml`: Brahms, Waltz in A-flat major, Op. 39 No. 15,
    bars 1–16 (Mutopia ID 794, public domain, edition R. Joseffy). A-flat
    major, 4 flats, 3/4, two staves, no cross-staff notes. Added in run 12; it
    is the sample the app opens first (task 20).
  - `chopin-op28-no15.xml` ("Raindrop"): bars 1–12, from
    `docs/sources/chopin-op28-no15/sec1.ly` (Mutopia ID 471, public domain,
    typeset by Magnus Lewis-Smith from the Peters edition). D-flat major, 5
    flats, 4/4. The left-hand notes the source writes on the upper staff
    (`\csrh`) are printed on staff 1 in left-hand voices. It has grace notes
    (bars 4 and 11) and a 7-in-2 run (bar 4); the sample check matches grace
    notes to the MIDI notes played just before their main note and allows one
    tick for the run.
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
    source moves to the lower staff with `\m` and `\u` are on staff 2 and stay
    in the upper voice, so they count as right hand (task 25).
  - Each file carries work title, composer, source edition, Mutopia ID and
    rights in its header.
  - Check: `src/score/samples.test.ts` compares each sample with Mutopia's
    MIDI of the same LilyPond source (`docs/sources/*.mid`), staff by staff.
    It asserts two staves, the measure count, no negative time, every voice
    filling each measure, and that the notes in the first measures (1–16,
    1–12, 1–13, 1–13 and 0–16) match the MIDI by onset in quarter notes and
    MIDI pitch. All five pass. The parsing and comparison code is in
    `src/score/sampleCheck.ts`.
  - The comparison uses sets, not multisets. The reference MIDI writes one note
    when a pitch already sounds on the same track. Brahms doubles pitches
    between its voices (F#4 in both voices of measure 1), so counting
    duplicates would fail correct XML.
  - Hook `.kiro/hooks/sample-check-on-save.json` runs
    `npx vitest run src/score/samples.test.ts` whenever a file in
    `public/samples/` is saved. It is a command hook, so saves do not call the
    model.
  - Dev dependencies added for the test: `@xmldom/xmldom` (MusicXML parsing in
    Node) and `@types/node` (`node:fs` in the test, needed by `tsc -b`).
  - Every file is well-formed XML (an `&` in a credit is written `&amp;`), and
    `musicXmlParser.test.ts` parses all five with jsdom's strict `DOMParser`.
    The files are not checked against the MusicXML 3.1 schema; the MIDI check
    verifies content, not schema order.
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
  - Done: the numbers follow the design (the steering file lists the same
    invariants as seven). Properties 1–4 and 7–9 also run on whole random
    scores through `rewriteScore` and `resolveMoments`, so hand-offs are
    covered. Property 5 checks every omit against the notes of the chord it
    left, not only a minor triad. Property 8 also asserts that the second pass
    makes no moves. Each count above is the default of `runs(n)` (task 32);
    `npm run test:long` runs them at 30,000 runs each, and the result is in
    `docs/review/long-property-run.md`.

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
    OSMD is used only to draw the score, in `ScoreViewer`.
  - Handles what the samples contain: several voices per staff with
    `<backup>` / `<forward>`, chords, ties (a tied chain is one note at its
    first onset with the total duration), a pickup measure (its length is what
    its voices fill), and grace notes (skipped, ignored for reach).
  - `Moment.bar` is the printed measure number (Brahms Op. 118 pickup = 0,
    Rachmaninoff pickup = 1). When the numbers are not distinct whole numbers,
    measures are numbered 1, 2, 3.
  - Two-staff documents: each note belongs to the hand of its voice's home
    staff (staff 1 → `right`, staff 2 → `left`), so a cross-staff note keeps
    its hand (task 25). One-staff documents: pitch ≥ MIDI 60 → `right`,
    pitch < 60 → `left`; set `singleStaffWarning = true`.
  - Group simultaneous notes (same bar + beatOffset) into one `Chord` per
    hand per `Moment`.
  - Throw `ParseError` (a subclass of `Error`) with a message naming the
    problem for: text that is not XML, XML that is not MusicXML, a timewise
    score, more than one part, more than two staves, no notes, a backup past
    the start of a bar, an unreadable pitch.
  - Every sounded note in the source document appears exactly once as a
    `Note` in a `Chord`.
  - `src/score/musicXmlParser.test.ts` covers the two-staff case, single-staff
    split, the error path, each feature above on small scores, and the five
    samples: measure counts, moments per hand, the same (onset, pitch) notes
    as `sampleCheck.ts`, and each sample's notes going to the hands the
    LilyPond source gives them.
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
    The same time signature written twice at one tick counts once. Tempo is
    the first tempo event, 120 when the file has none.
  - On parse failure, throw `ParseError` with a descriptive message.
  - `src/score/midiParser.test.ts` has example tests (two-track, single-track
    split, 4/4 default quantisation, time-signature changes, errors) and
    compares the reference MIDI of each sample with the MusicXML parse.
  - _Requirements: 5.1, 5.3, 5.4, 5.6_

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
    - `hand-off`: move the note to the other hand's staff in a voice number
      of its own, so it reads back in the other hand. In a one-staff score the
      note stays where it is.
    - `drop-double` / `omit`: remove the `<note>`. If it led a chord, the next
      chord note takes over. If it is alone at its place in a voice, it
      becomes a rest of the same length so the voice keeps its timing.
    - `octave-shift`: update `<octave>`.
    - `roll`: add `<arpeggiate/>` inside `<notations>` of each note left in the
      chord (MusicXML puts it there, not on a chord parent).
    - `release-held`: see task 30.
    - Throw `ExportError` when the rewrite does not belong to the score.
  - Export `exportMidi(result: RewriteResult, timing?: ScoreTiming): ArrayBuffer`.
    - Construct a new `Midi`; emit the resolved right-hand notes (handed-off
      notes included) to track 0 and left-hand notes to track 1, named "Right
      hand" and "Left hand"; use `durationBeats` unchanged. Write the tempo
      and one time-signature event per change of bar length, so a pickup bar
      survives. Without `timing`, bars are 4/4. Rolls and early lowest notes
      are written as played (task 31).
    - A MIDI track cannot hold one pitch twice at once. Two copies that start
      together become one note (the longer); a copy struck again while it
      still sounds ends where the new one begins.
  - The view turns the result into a download with `Blob` and
    `URL.createObjectURL`.
  - Create `src/score/exporter.test.ts` with example tests for each move,
    the samples at several spans, and MIDI pitch, duration, tracks and bars.
  - _Requirements: 11.2, 11.3, 12.2, 12.3, 12.4_

- [x] 9. Implement `src/audio/player.ts`
  - Export `createPlayer(options?): PlayerAPI` where `PlayerAPI` is an
    interface with `setScore(moments, timing?)`, `play(onBeat?): Promise<void>`,
    `stop()` and `isReady`. Views and tests depend on the interface;
    `src/audio/fakePlayer.ts` has `createFakePlayer()` for tests.
  - Play with Tone.js and the Salamander Grand Piano samples (Alexander Holm,
    CC BY 3.0; credit in `docs/sources/README.md`). The 30 MP3 files are in
    `public/samples/audio/salamander/` and are fetched from there by
    `Tone.Sampler` on the first `play()` (under the site's base path, task 27).
    Tone.js is imported on demand.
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
  - Props are
    `{ onChange: (profile: UserProfile) => void; initialProfile?: UserProfile }`.
    There is no submit step: every valid change calls `onChange`, so the
    X-ray updates as the person types (Requirement 7.7). Default 20.1 cm, the
    average span of women in Boyle, Boyle & Booker 2015, on a conventional
    keyboard (`DEFAULT_PROFILE`).
  - Presets beside the span: "Average woman, 20.1 cm" and "Average man,
    22.6 cm", citing the study.
  - Numeric `<input>` for span in cm, `step="0.1"`, range 10.0–30.0. Outside the
    range (or empty, or not a number) an inline message appears
    (`role="alert"`, `aria-invalid`) and `onChange` is not called. The rule is
    the pure `validateSpan(text)`.
  - Radio group for keyboard size: `Conventional (6.5 in)`, `DS6.0 (6.0 in)`,
    `DS5.5 (5.5 in)`, each with a text description of octave width.
  - Measurement guide: a one-line "how to measure" and a small drawing of a
    flat hand with the thumb-tip to little-finger-tip span marked (labelled
    SVG). There is no 1:1 ruler, since CSS centimetres are not physical
    centimetres on most screens.
  - The octave, ninth and tenth spans for the chosen keyboard
    (`intervalSpansCm` in `reachModel.ts`; 17.0 / 19.3 / 21.6 cm on the
    conventional keyboard) are shown with the Boyle, Boyle & Booker 2015
    citation beside them.
  - Does not call `computeHandReach`.
  - `src/components/HandInput.test.tsx`: default value, presets and citation,
    valid change, error message, keyboard change with the last valid span,
    keyboard descriptions, labelled drawing.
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
  - The viewer colours the noteheads themselves: after rendering it walks
    `GraphicSheet.MeasureList` (measure i = `barOrder[i]`), matches each
    staff entry to a chord id by bar, beat and the hand of its voice (grace
    notes, rests and tie continuations skipped; one-staff scores split at
    middle C) and paints the notehead paths red (`#ff4b4b`) or amber
    (`#ffb224`).
  - Over the notation: a mark under each problem chord (solid for too wide,
    dashed for a stretch, so colour is not the only cue) with an
    `aria-label`/`title` such as "too wide, bar 3, right hand"; a ring round
    the selected chord; a glow on the chord that is playing (instead of a
    cursor line); the stitch marks (task 14).
  - Clicking a chord selects it. The score is one tab stop: arrow keys move
    from chord to chord (left/right in the same hand, up/down between hands),
    Home/End go to the first/last chord. The selected chord scrolls into view
    (task 37).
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
    e.g. "Left hand, bar 5, beat 3: A♭2, E♭3, C4. This chord is too wide.
    Your span of 20.1 cm is 2.7 cm short."
  - Tests: `handPose.test.ts` (fingering, key positions, reach limit, gap,
    cracks, rolled, finite coordinates for any input, blending) and
    `SkeletonHand.test.tsx`.
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 20.4_

- [x] 13. Implement `src/components/ProblemList.tsx`
  - `ProblemBar` is local: `{ bar, hand, worstStatus, chordId, chordCount,
    shortfallCm }`; `problemBars(chords)` groups by bar and hand. A chord that
    the rewrite rolls is not a problem.
  - Each `<li>` holds a button: "Bar 3, left hand / too wide, 1.3 cm short,
    while A♭3 is still held, 4 chords" or "a stretch, reachable with strain".
    Choosing it selects the worst chord of the bar, which moves the hand
    there.
  - Empty state: "No problem chords. This score fits your span."
  - Status is in words; the coloured dot is decorative.
  - `src/components/ProblemList.test.tsx`: grouping, populated and empty list,
    held notes, selection.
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
  - Undo is in `src/components/ChangeList.tsx` (the list of changes on the
    right): each change shows where it is, a short label, one sentence per
    move and an "Undo" button; an undone change stays in the list with
    "Stitch again".
  - Reasons: `src/engine/describe.ts` turns each move into a sentence for the
    app ("The left hand takes E4, since it is free here and can reach it.")
    and a short label for the score ("L.H. takes E4", "roll", "omit A♭2"),
    with note names spelled for the key. The engine's `reason` strings are
    unchanged.
  - `src/components/StitchOverlay.test.tsx`: marks appear, undone marks are
    hidden, click selects, change list undo and redo callbacks.
  - _Requirements: 9.3, 9.4, 9.5, 9.6_

- [x] 15. Checkpoint — engine and components
  - All tests pass with `npm run test:run`.

Tasks 16–20 build the one screen: hand and score choice on the left, the
score and the skeleton hand in the middle, problems and changes on the right.

- [x] 16. Implement `src/views/XrayView.tsx` (the one screen)
  - Left: `HandInput` and `ScorePicker`. Centre: score title with an "Open
    MusicXML or MIDI" button, the toolbar (Stitch or the Original/Stitched
    switch, playback, and the save controls once the stitched version
    exists), a status line, a key, `ScoreViewer`, and the skeleton hand
    below. Right: the problem list and the change list.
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
    marks, and the status line reads e.g. "6 chords rewritten, melody and
    bass kept." — _Requirements: 9.1, 9.2, 9.3_
  - Undo and "Stitch again" per change; the chord's colour and the hand go
    back to the original state — _Requirements: 9.5, 9.6, 9.7_
  - Overlays and lists update as the span or keyboard changes; the score is
    kept — _Requirements: 7.7, 7.8_
  - The hand shows the selected chord in the version on screen; a Right
    hand / Left hand toggle switches to the other hand at the same moment.
  - _Requirements: 7.1–7.8, 8.2, 8.5, 9.1–9.8_

- [x] 17. Score loading: `src/components/ScorePicker.tsx`,
  `src/views/useScoreLoader.ts`, `src/score/loadScore.ts`
  - Five built-in pieces (title, composer, bars), the Brahms waltz first, and
    "Open MusicXML or MIDI". Samples are fetched by path from
    `public/samples/` under the site's base path (task 27).
  - Files are read with the File API; `.xml`, `.musicxml`, `.mxl`, `.mid` and
    `.midi` are accepted. `.mxl` is supported: `fflate` unpacks it and the
    score named in `META-INF/container.xml` is read (else the first MusicXML
    file in the zip) — _Requirements: 5.1_
  - Fetch failures and parse failures show an inline message that names the
    file; pressing the piece again retries; the current score stays —
    _Requirements: 4.3, 5.6_
  - One-staff scores show the middle-C notice; MIDI files show a notice that
    the hands come from the tracks — _Requirements: 5.4, 5.5_
  - Playback (`src/views/usePlayback.ts`): Play original, Play stitched, Play
    both (original, then stitched, without a click between), Stop. The
    playing chord glows in the score, the hand follows its own hand's chords,
    and "Playing the original version: bar 3, beat 2" is shown. A suspended
    audio context shows "Your browser has kept sound off. Press play again to
    allow it." — _Requirements: 6.3, 6.4, 10.1–10.6_
  - Tests: `src/score/loadScore.test.ts`.

- [x] 18. Export: `src/components/ExportControls.tsx`
  - Download MusicXML (`exportMusicXml`, `application/xml`) and Download MIDI
    (`exportMidi` with the score's timing, `audio/midi`), plus Print, in a
    group labelled "Save the stitched score".
  - The group appears in the score toolbar once the stitched version exists,
    and not before (task 34) — _Requirements: 11.1, 11.6_
  - A score opened from MIDI can only be saved as MIDI: Download MusicXML is
    `aria-disabled` with the title "A MIDI file can only be saved as MIDI".
  - File names: `{name}-stitched.musicxml` and `{name}-stitched.mid`, where
    `name` is the file name without its extension — _Requirements: 11.5_
  - The MusicXML direction above each changed chord is the short label
    ("roll", "L.H. takes E4", "G♯4 octave up"); the full reason stays in the
    app.
  - Files are made with `Blob` and `URL.createObjectURL` —
    _Requirements: 11.2, 11.3_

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
  - On first load the Brahms waltz (Op. 39 No. 15, bars 1–16,
    `DEFAULT_SAMPLE` in `src/views/samples.ts`) opens at 20.1 cm, the average
    span of women in the study, on a conventional keyboard, and the chord
    that misses by most (else the first stretch) is selected.
  - "Sources" dialog in the header: Boyle, Boyle & Booker 2015; the Mutopia
    sources and licenses (Rachmaninoff CC BY-SA 4.0, Chopin and Brahms public
    domain); "Piano sounds: Salamander Grand Piano by Alexander Holm, CC BY
    3.0."
  - Tests: `src/views/appState.test.ts`, `src/App.test.tsx` (default load of
    the Brahms waltz at 20.1 cm, span presets, Stitch, summary, undo, export
    enabled).
  - _Requirements: 9.7, 20.3_

- [x] 21. Checkpoint — views and integration
  - All tests pass with `npm run test:run`; `npm run build` succeeds.

- [x] 22. Integration test: load each sample excerpt, assess reach, verify overlay counts
  - In `src/score/sampleReach.test.ts`, load each of the five `public/samples/`
    files via `parseMusicXml` and call `assessScore` (the app's own
    assessment, held notes included, task 29) on every chord, on a
    conventional keyboard. Spans are the study's averages (20.1 cm women,
    22.6 cm men; Boyle et al. 2015) and 17.0 and 18.0 cm. A chord is named
    bar, beat and hand. Facts asserted, all read from the files:
    - Brahms Op. 39 No. 15 (bars 1–16), the default sample, at 20.1 cm: six
      left-hand tenths too wide, on beat 3 of bars 5, 6, 7, 13, 14 and 15,
      and none a stretch. Bars 5, 6, 13 and 14 are A-flat 2, E-flat 3, C4
      (2.65 cm short); bars 7 and 15 are G2, F3, B3 (1.50 cm short). At
      18.0 cm the same six are too wide and eight chords are a stretch. At
      22.6 cm none is too wide and the six are a stretch (A-flat 2 to C4 is
      0.15 cm short, inside the 0.25 cm edge of reach) — _Requirements: 7.1_
    - Chopin Op. 28 No. 15 ("Raindrop", bars 1–12): the left-hand notes
      printed on the upper staff in bars 3, 4, 7 and 8 are read as left hand.
      The left-hand tenth in bar 9, beat 4 (D-flat 3, C-flat 4, F4) is too
      wide at 17.0, 18.0 and 20.1 cm (2.65 cm short at 20.1 cm) and a stretch
      at 22.6 cm. In bars 3 and 7 the left hand holds B-flat 4 while it plays
      A-flat 3 eighths: eight chords too wide at 17.0 and 18.0 cm, a stretch
      at 20.1 cm.
    - Chopin Op. 28 No. 20: three ninths (bars 2, 6, 10) too wide at 18.0 cm, a
      stretch at 20.1 cm.
    - Rachmaninoff Op. 3 No. 2 (bars 1–13): no chord is too wide by itself;
      every chord that is too wide has a note the hand still holds (C♯1 held
      from bar 2 under the chord at bar 3, beat 1.5, for example). Too wide /
      a stretch: 91 / 59 at 17.0 and 18.0 cm, 89 / 2 at 20.1 cm, 79 / 10 at
      22.6 cm.
    - Brahms Op. 118 No. 2: right hand bars 2 and 10 (F-sharp 4 to A5) are
      too wide at 20.1 cm, 0.35 cm short, and a stretch at 22.6 cm. The right
      hand holds D5 while it plays below it in bars 1, 5, 9 and 13: too wide
      at 20.1 and 22.6 cm.
    - At each span, `problemBars` lists exactly the bars (by hand and status)
      with a chord that is a stretch or too wide — _Requirements: 7.6_
  - `singleStaffWarning` is false for all five files (each has two staves) —
    _Requirements: 5.4_
  - `src/App.test.tsx` checks the same default on screen: the Brahms waltz
    at 20.1 cm says "6 chords are too wide for your 20.1 cm span.", the
    heading reads "Too wide (6)", the hand shows the left hand at bar 5,
    beat 3 (A♭2, E♭3, C4), and Stitch rewrites the six chords ("6 chords
    rewritten, melody and bass kept.", six Undo buttons). With the "Average
    man, 22.6 cm" preset it says "Every chord is within reach of your
    22.6 cm span. 6 chords are a stretch."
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

### Work after task 24

- [x] 25. Hands by voice, not by printed staff (run 12)
  - `src/score/musicXmlModel.ts`: each voice has a home staff, the staff where
    it has most of its notes and rests (on a tie, the staff where it starts).
    Every note belongs to the hand of that staff, so a cross-staff note keeps
    its hand; the printed `<staff>` is kept for drawing and export. A voice
    number that sounds on both staves at overlapping times in a bar is read
    per staff.
  - `src/score/exporter.ts`: a handed-off note moves to a new voice number on
    the other hand's staff, so it reads back in that hand.
  - `ScoreViewer` colours notes by the hand of their voice.
  - MIDI stays split by track; the app shows a notice when a MIDI file is
    opened. The MIDI reader counts a time signature written twice at one tick
    once (the waltz's reference MIDI does this).
  - Tests: `src/score/musicXmlParser.test.ts` (a left-hand note on the upper
    staff does not join the right-hand chord; rests decide the home staff; a
    voice number used on both staves; each sample's hands match its LilyPond
    source), `src/score/exporter.test.ts` (hand-off into a voice of its own),
    `src/score/midiParser.test.ts` (time signature once), `src/App.test.tsx`
    (the MIDI notice). `src/score/samples.test.ts` still passes staff by
    staff.
  - _Requirements: 5.4, 12.2_

- [x] 26. Teacher rules from the voicing reviews (runs 12 and 13)
  - The `voicing-reviewer` agent (`.kiro/agents/voicing-reviewer.json`)
    judged every change in `docs/review/change-report.md` (`npm run report`,
    `scripts/change-report.ts`) against the LilyPond sources; its reviews are
    `docs/review/voicing-review*.md`. The engine changes it led to, in
    `src/engine/rewriter.ts`:
    - An octave shift never lands on a key either hand strikes again while
      the shifted note is held, or on one already sounding.
    - A short chord that nothing else fits takes its lowest note just before
      the beat with the pedal and plays the rest on the beat (a `roll` move
      with `bassFirst`), when the chord without its lowest note fits. A full
      roll is used otherwise. The hand caption for it is `earlyNoteCaption`
      in `src/engine/describe.ts`.
    - Drop doubled octave counts a copy in the other hand's chord at that
      moment, so a third or seventh may be dropped while another copy still
      sounds (waltz bars 7 and 15: B3 is dropped because the right hand plays
      B4). The other hand's copy counts only if that hand's chord already
      fits or the copy is its melody or bass note. A third or seventh with
      no other copy is never left out.
  - Tests: `src/engine/teacherRules.test.ts` (each rule as a regression test
    on the sample bar it came from, plus properties over random scores),
    `src/engine/xray.test.ts` (the early-note caption).
  - _Requirements: 9.9, 9.10, 15.2, 15.3_

- [x] 27. Static site on GitHub Pages (run 13)
  - The app builds with `npm run build` (Vite) to static files in `dist/`.
  - `vite.config.ts` uses the base path `/osteochord/` for the build and
    `vite preview`; the dev server and the tests use `/`.
  - Samples (`sampleUrl` in `src/views/samples.ts`), piano sounds
    (`salamanderBaseUrl` in `src/audio/player.ts`) and the favicon
    (`%BASE_URL%` in `index.html`) are requested through
    `import.meta.env.BASE_URL`.
  - `.github/workflows/pages.yml` runs `npm ci`, `npm run test:run` and
    `npm run build`, then deploys to GitHub Pages on push to `main` (and on
    manual dispatch).
  - Tests: `src/views/samples.test.ts` (`sampleUrl` under `/` and
    `/osteochord/`), `src/audio/player.test.ts` (`salamanderBaseUrl`). The
    workflow runs on GitHub, not in the test suite.
  - _Requirements: 22.1, 22.2, 22.3_

- [x] 28. Comfortable limit, edge of reach and rounding (run 16)
  - `src/reach/reachModel.ts`: the comfortable limit is the user's span,
    compared with `comfortableSpanCm(chord)`; it is no longer capped at
    19.3 cm. A 24 or 30 cm hand now plays the ninth C4–D5 comfortably.
  - `EDGE_OF_REACH_CM = 0.25`: a chord at most 0.25 cm beyond the span is
    "strain", not "too wide", because the paper reports spans to 0.1 inch.
    The comment in `reachModel.ts` and a note in
    `docs/research/hand-span.md` give the source.
  - `formatCm` rounds half up to one decimal (2.65 shows as 2.7). The score
    labels, the problem list, the hand caption and the change report all use
    it.
  - Tests: `src/reach/reachModel.test.ts` (C4–D5 needs 21.66 cm; the edge at
    exactly 0.25 cm; properties: a larger span is never less comfortable, and
    every chord has a span at which it is comfortable),
    `src/reach/formatCm.test.ts` (no source file of the app or the report
    script uses `toFixed(1)`), `src/engine/teacherRules.test.ts` (Brahms
    Op. 118 bar 2 at 20.3 cm is at the edge of reach, so no move).
  - _Requirements: 24.1, 24.2, 24.3_

- [x] 29. Held notes in the reach check (run 16)
  - `heldWithFingers` in `src/engine/timing.ts` lists, for each moment, the
    notes each hand struck earlier and still holds. `assessScore` in
    `src/engine/xray.ts` and the rewriter check a chord together with them.
  - The problem list, the hand caption and the change report name the held
    note ("while A♭3 is still held"; `heldNoteText` in
    `src/engine/describe.ts`).
  - Tests: `src/engine/heldNotes.test.ts` (`heldWithFingers`; `assessScore`
    with held notes: a left hand holding C3 and striking D4 at 18 cm is too
    wide and names C3), `src/components/ProblemList.test.tsx` (the held note
    in the list), `src/score/sampleReach.test.ts` (held notes in the
    samples), `src/App.test.tsx` (Raindrop bar 3 at 18 cm: "while A♭3 is
    still held").
  - _Requirements: 23.1, 23.2, 7.6_

- [x] 30. Release a held note to the pedal (run 16)
  - A `release-held` move in `src/engine/rewriter.ts`, tried after hand-off
    and before the other moves: when held notes keep the chord out of reach
    and releasing the fewest of them alone makes it fit, the finger lets go
    as the new chord is struck and the pedal keeps the note sounding
    ("Release C3 on beat 2 and hold it with the pedal."). It is never used
    for a note handed over from the other hand. When the struck notes fit by
    themselves, the release is tried again after the narrowing moves.
  - The released note keeps its full length in the sounding score (playback
    and MIDI) and is written shorter in the written one. MusicXML export
    writes it shortened to where the finger lets go, with a hidden rest for
    the rest of its length and pedal down and up marks, also for tied notes
    and notes that share a chord. Undoing the chord puts the held note back.
  - Shown in the change list and the hand caption (`moveReason`,
    `moveLabel` in `src/engine/describe.ts`).
  - Fixed on the way: when one hand has two voices on the same pitch, the
    early lowest note is the last copy of its pitch, and only the first copy
    of a duplicated pitch can be shifted or left out, so the engine and the
    exporter name the same note (a Property 10 failure, seed 820605307).
  - Tests: `src/engine/heldNotes.test.ts` (release examples and properties: a
    chord still too wide is one no move can cure; a release fits and would
    not fit with the note held again; released notes keep their length;
    no-op and monotonicity with held notes),
    `src/score/exporterHeldAndRoll.test.ts` (MusicXML shortened note, hidden
    rest, pedal marks, ties; MIDI keeps the full length),
    `src/audio/player.test.ts` (schedule keeps the note sounding),
    `src/App.test.tsx` (the release in the change list and the hand caption).
  - _Requirements: 23.3, 23.4, 9.4, 9.5, 9.9, 9.10_

- [x] 31. Playback and MIDI follow the rewrite (run 16)
  - `src/engine/performance.ts` (`performedNotes`) turns a rewrite into the
    notes as played: a rolled chord plays bottom to top about 40 ms per note
    and ends where it was written to end; the early lowest note plays a
    sixteenth before the beat, never before the same hand's previous chord or
    the start of the score.
  - `src/audio/player.ts` and `exportMidi` in `src/score/exporter.ts` both
    use it; `src/views/usePlayback.ts` gives the player the rewrite when the
    stitched version plays.
  - Tests: `src/engine/performance.test.ts` (examples and properties over
    random scores), `src/score/exporterHeldAndRoll.test.ts` (MIDI roll order
    and early note), `src/audio/player.test.ts` (schedule),
    `src/views/usePlayback.test.tsx` (the stitched version plays the roll,
    the original plays as written).
  - _Requirements: 25.1, 25.2, 11.3_

- [x] 32. Property run counts (run 16)
  - `runs(n)` in `src/testRuns.ts` gives each property its run count; the
    environment variable `FC_RUNS` overrides it.
  - `npm run test:long` (`FC_RUNS=30000 vitest run --testTimeout=3600000
    src/engine src/reach`) runs the engine and reach properties at 30,000
    runs each. The latest recorded run (2026-12-01, 54 properties, all pass) is in
    `docs/review/long-property-run.md`.
  - The chord-count monotonicity property runs on scores where no hand holds
    a note into its own next chord; with held notes, a property checks that
    a larger span never leaves more chords too wide. The long-run file
    describes the counterexample that led to this.
  - Checked: every `fc.assert` in `src/engine/rewriter.test.ts` and
    `src/reach/reachModel.test.ts` uses `numRuns: runs(...)`.
  - _Requirements: 26.1, 26.2, 17.1_

- [x] 33. Right panel heading and one summary (run 17)
  - `problemsHeading` in `src/views/XrayView.tsx`: "Problem bars" before
    Stitch; after it, "Still a stretch" with the list when chords remain too
    wide or a stretch, or "Every chord fits" with "After stitching, every
    chord fits your 20.1 cm span without a stretch." when none remain.
  - The rewrite summary appears once, in the status line under the toolbar;
    the change list no longer repeats it.
  - Tests: `src/App.test.tsx` (the summary is on screen once; "Every chord
    fits" for the waltz at 20.1 cm; "Still a stretch" for Raindrop at 18 cm).
  - _Requirements: 27.1, 27.2_

- [x] 34. Save controls in the score toolbar (run 17)
  - `ExportControls` moved from the right panel into the toolbar in
    `src/views/XrayView.tsx`, shown as soon as the stitched version exists:
    Download MusicXML, Download MIDI, Print.
  - Tests: `src/App.test.tsx` (the "Save the stitched score" group is in the
    toolbar after Stitch, with the three buttons).
  - _Requirements: 27.3, 11.1, 11.6_

- [x] 35. Open a file next to the score title (run 17)
  - `src/components/OpenFileButton.tsx`, shared by `ScorePicker` and the
    score title in `XrayView`.
  - Tests: `src/App.test.tsx` (two "Open MusicXML or MIDI" buttons, one by
    the title, each with a file input).
  - _Requirements: 27.4, 5.1_

- [x] 36. Span and keyboard line at the top (run 17)
  - On screens 1100 px wide or less (`src/styles.css`), a line under the top
    bar shows "20.1 cm, conventional keyboard · Change" (`keyboardName` in
    `src/components/HandInput.tsx`). Change scrolls to the hand settings and
    puts the cursor in the span field.
  - Tests: `src/components/HandInput.test.tsx` (`keyboardName`),
    `src/App.test.tsx` (the line follows the keyboard; Change focuses the
    span field).
  - _Requirements: 27.5_

- [x] 37. Score scrolling (run 17)
  - [x] 37.1 Selecting a chord in the score, the problem list or the change
    list scrolls it into view inside the score area, with room for its
    stitch mark (`scrollTargetFor` in `src/components/ScoreViewer.tsx`). On
    a phone or tablet, choosing from a list first scrolls the page back to
    the score (`showScore` in `XrayView.tsx`). The score scrolls inside its
    area, so every system can be reached.
    - Tests: `src/components/ScoreViewer.test.tsx` (`scrollTargetFor`: a
      chord in sight stays, a chord in the third system is brought into
      sight, scrolled distance counted, a tall chord shows its top).
  - [x] 37.2 The strip "More of the score below ↓" under the notation shows
    when part of the score is out of sight and scrolls down when pressed. It
    sits under the notation, not over it.
    - Tests: `src/components/ScoreViewer.test.tsx` ("more of the score
      below": shown while part is out of sight, scrolls by 80 % of the
      visible height when pressed, gone once the end is in sight).
  - _Requirements: 27.6_

- [x] 38. Note names with ♭ and ♯ (run 17)
  - `noteName` in `src/engine/describe.ts` writes A♭2, F♯3 everywhere the
    interface shows a note name. The change report file keeps ASCII (Ab2,
    F#3) through `asciiAccidentals` in `scripts/change-report.ts`.
  - Tests: `src/engine/xray.test.ts` (`noteName`, `asciiAccidentals`),
    `src/App.test.tsx` (the hand caption "A♭2, E♭3, C4"),
    `src/components/ProblemList.test.tsx`.
  - _Requirements: 27.7_

- [x] 39. Bring the docs in line with the app (run 17)
  - The score-xray spec (requirements, design, tasks), the steering files,
    `README.md` and `kiro-runs/README.md` (one line per run) describe the
    app as it is now.
  - No code requirement.

- [x] 40. Retake the screenshots (run 17)
  - With the Playwright MCP browser: `docs/screenshots/desktop.png`
    (1440x900), `tablet.png` (1024x768), `phone.png` (390x844) and
    `after-stitch.png` (1440x900, after Stitch with the first change
    selected).
  - Each was looked at for text that overlaps, is cut off or is hidden. On the
    phone the hand's caption was below the first screen, so the phone layout
    got a shorter score area and hand panel and one row of playback buttons.
  - _Requirements: 27.1–27.7_

- [x] 41. Make the two teacher rules permanent (run 19)
  - The voicing-reviewer's prompt (`.kiro/agents/voicing-reviewer.json`), the
    engine steering file (`.kiro/steering/music-engine.md`, "Teacher rules")
    and Requirement 28 state both rules: a melody note is never let go to the
    pedal, and a lowest note is never taken early while the same hand's
    previous chord still sounds.
  - _Requirements: 28.4_

- [x] 42. Never release the right hand's melody; hand the notes under it to the left hand (run 19)
  - `releaseHeld` and `dropThenRelease` skip the right hand's held melody
    (`heldMelody`, `releasableNow` in `src/engine/rewriter.ts`).
  - New fallback `handOffUnderHeld`: the struck notes under the held melody go
    to the left hand, from the lowest up, when it starts nothing then; it lets
    go of its own held notes for the pedal (`release-held` with `hand`).
  - `writtenMoments`, `assessRewrite`, `summarizeRewrite` (melody kept when
    the right hand still holds a higher note), the MusicXML export (pedal mark
    where the right-hand chord was struck, even when it handed all its notes
    off), the change report and the move sentences follow the releasing hand.
  - `oppositeKeeps` counts the other hand's chord as kept only when it fits
    with the notes that hand holds (a drop-double property failure showed both
    hands dropping their copy).
  - Brahms Op. 118 No. 2 bars 1, 5, 9, 13: the left hand plays D4 A3 F#3 (the
    `\m` notes on the bass staff) and D5 stays under the finger.
  - _Requirements: 9.10, 23.3, 28.1, 28.2_

- [x] 43. No lowest note early onto the previous chord (run 19)
  - `bassFirst` is used only when every note the hand played before has
    stopped a sixteenth (`EARLY_BASS_BEATS`, now in `timing.ts`) before the
    beat (`soundsUntil` in the context); otherwise the chord is rolled.
  - Round 8 rejected the resulting five-note roll in Chopin Op. 28 No. 20 bar 2
    beat 3; an octave shift may now land on a key the same hand strikes again
    while the note is held, when that later note lasts to where the shifted
    note would end (Db3 -> Db4, with the melody's Db4 on beat 3.75).
  - _Requirements: 9.10, 28.3_

- [x] 44. Properties for the rules, and the two that had to be narrowed (run 19)
  - New properties in `src/engine/teacherRules.test.ts`: no released
    right-hand note is the right hand's highest note at that moment; a lowest
    note is taken early only when nothing of that hand sounds in the sixteenth
    before the beat. Examples for the Brahms and Chopin passages.
  - Property 2 (score form) and the held-notes monotonicity property no
    longer hold as stated; design.md and `docs/review/long-property-run.md`
    give the counterexamples and the narrower properties now tested
    (Requirements 14.4, 17.4).
  - `npm run test:long` passes at 30,000 runs.
  - _Requirements: 14.4, 17.4, 26.2, 28.5_

- [x] 45. Review rounds 8 and 9 with the full prompt (run 19)
  - Round 8 rejected 2 rows (the Chopin bar 2 beat 3 roll at 15.0 and 18.0 cm),
    round 9 none. Saved as `docs/review/voicing-review-round-8.md`,
    `-round-9.md` and `voicing-review.md`; round 7, the previous
    `voicing-review.md`, is kept as `voicing-review-round-7.md`.
  - _Requirements: 28.4_

- [x] 46. Holdout measurement with the changed engine (run 19)
  - Same 20 pieces and spans, nothing tuned to them. The run-18 files are kept
    as `docs/review/holdout-report-run18.md` and `holdout-review-run18.md`.
  - The change report lists the chords still too wide after the rewrite
    (left as written), which the melody rule now produces in the holdout.
  - _Requirements: 28.1–28.3_

- [x] 47. Fix the two faults the run-19 holdout measurement found (run 20)
  - Octave shift and omit under a held melody: the ceiling for a shifted note
    is the right hand's held melody (`heldMelody`), not the highest struck
    note, so an inner note may go up past the struck top note as far as the
    held melody. The struck top note is still the chord's own melody for the
    rest (never shifted, never omitted), so the Brahms Op. 118 No. 2 inner
    voice still goes to the left hand.
  - Hand off from under a held melody: `handOffUnderHeld` takes the notes the
    right hand cannot reach, then lets go of the fewest notes the left hand
    holds that it struck itself (lowest first among sets of the same size),
    and none when the notes it takes fit beside everything it holds.
  - Tests from small examples in `src/engine/teacherRules.test.ts` (an inner
    note moved past the struck top note under a held D5; the left hand letting
    go of none, one, or two notes, and the lower of two equal choices). Three
    properties were updated, not dropped: the octave-shift ceiling includes
    the held melody, a hand-off may go to a hand that keeps notes it holds when
    the notes fit together, and the release property now checks that the
    other hand's kept notes and the notes it takes fit and that holding any
    released note again would not.
  - `npm run test:long` passes at 30,000 runs
    (`docs/review/long-property-run.md`).
  - _Requirements: 9.9, 28.2, 28.5_

- [x] 48. Review round 10 on the five samples (run 20)
  - The change report is unchanged by the two fixes. Round 10 rejected none;
    saved as `docs/review/voicing-review-round-10.md` and `voicing-review.md`
    (round 9 is kept as `voicing-review-round-9.md`). The reviewer's prompt
    describes the two changed moves.
  - _Requirements: 28.4_

- [x] 49. Holdout measurement again (run 20)
  - Same 20 pieces and spans, nothing tuned to them. The run-19 files are kept
    as `docs/review/holdout-report-run19.md` and `holdout-review-run19.md`;
    the report starts with a note on the two faults fixed before it.
  - _Requirements: 28.1–28.3_

- [x] 50. Show a hand-off in the hand panel (run 22)
  - Fault: with "Bar 1, right hand, beat 2 · L.H. takes A3" selected (Brahms
    Op. 118 No. 2, 18.0 cm, stitched), the panel said "Right hand, bar 1: no
    notes here in this version." over an empty keyboard, did not show the moved
    note, and Left hand jumped to the first chord of the score ("bar 0").
  - The selection is a bar and a beat. `src/engine/handView.ts`
    (`shownVersion`, `handAtMoment`, `defaultHand`, `handCaption`) says what any
    hand strikes, holds, gives and takes there; `appState` keeps `shownHand`
    (`show-hand`; `select` takes an optional `hand`); `XrayView` shows the hand
    that takes the notes first, the Right hand / Left hand buttons keep the bar
    and beat, and the score marks the chord of the hand shown.
  - `describe.ts`: `handOffCaption`, `barName`, `barNameCapital`, `isPickupBar`;
    the change list, problem list, score marks, stitch marks, playing line,
    export and parse errors write "pickup" for the pickup bar.
  - Tests: `src/engine/handView.test.ts`, `src/views/handOffView.test.ts` (every
    hand-off in the five samples at 15.0, 18.0, 20.1 and 22.6 cm),
    `src/views/handPanel.test.tsx` (the steps above on screen, every hand-off
    row of the change list, the pickup), and reducer tests in
    `appState.test.ts`. Every earlier test and property is unchanged.
  - Checked in the Playwright MCP browser at 1440x900 after each step; saved
    `docs/screenshots/hand-off.png` and retook `after-stitch.png`.
  - _Requirements: 8.2, 8.7–8.10, 27.8_

---

## Notes

- Tasks marked `*` are optional sub-tasks and can be skipped for a faster MVP,
  but each maps to a formal property that the design requires.
- Each task references specific requirement IDs for traceability.
- Property-based tests use **fast-check**; run them with `npm run test:run`
  (single-pass, no watch mode). `npm run test:long` runs the engine and reach
  properties at 30,000 runs each (task 32).
- Tasks 6.1 and 7.1 depend on Task 8 (exporter) being complete before the
  round-trip tests can run; they are listed after Task 8 in the dependency graph.
- The `StitchAnnotation` type is local to `StitchOverlay.tsx`; `ProblemBar`
  is local to `ProblemList.tsx`. Neither goes in `src/engine/types.ts`.
- The app is a static site (Requirement 22); every task targets code that
  runs in the browser or in Node tests.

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
    { "id": 12, "tasks": ["24"] },
    { "id": 13, "tasks": ["25", "26", "27"] },
    { "id": 14, "tasks": ["28", "29"] },
    { "id": 15, "tasks": ["30", "32"] },
    { "id": 16, "tasks": ["31"] },
    { "id": 17, "tasks": ["33", "34", "35", "36", "37.1", "37.2", "38"] },
    { "id": 18, "tasks": ["39"] },
    { "id": 19, "tasks": ["40"] },
    { "id": 20, "tasks": ["41", "42", "43"] },
    { "id": 21, "tasks": ["44", "45"] },
    { "id": 22, "tasks": ["46"] },
    { "id": 23, "tasks": ["50"] }
  ]
}
```
