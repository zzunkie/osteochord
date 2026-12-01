# Kiro run 10-voicing-reviewer-agent: result

Prompt: `10-voicing-reviewer-agent.prompt.md`  
Model: claude-opus-5.5  
Time: 2026-11-30 12:47 KST to 2026-11-30 13:31 KST  
Credits used: 62.0

This is the final message of the run, copied unchanged from the `runFinished` event of its stream-json log.

---

While that runs, let me look at the source textures and the full report myself.
Meanwhile, the LilyPond textures for the Brahms and Rachmaninoff passages:
Round 1 review saved. Now I'll rewrite the engine's rewriter around the causes the reviewer found. Let me check the other tests that depend on rewriter behavior first.
The reviewer is right about Raindrop. In bars 3–4 the C4, Gb4 and Db4 notes on the upper staff belong to the left-hand voice (`\csrh`). Let me see how the sample encodes them.
The layout test assumed every sample gets a roll at 14 cm. Rolls now only go on sustained chords, so I'll make that check conditional on the rewrite actually rolling something.
Now regression tests for each round-1 rejection cause, in a new engine test file:
Now update the hand-off property to the refined rule: the receiving hand is free at that moment, and while it holds the handed note it can still reach everything it plays.
A gap the property found: after a hand-off, later moves forgot the handed note still sounds in the other hand (so harmony and crossing checks missed it). Fixing:
All 363 tests pass three times in a row. Regenerate the report and run the reviewer for round 2.
While round 2 runs, I'll check the full suite for flakiness with more fast-check runs.
Switch the script's DOMParser to `@xmldom/xmldom` (already a dev dependency and typed), and remove the unused import:
I ran two review rounds and stopped there. The reviewer went from rejecting 267 of 271 changes to 23, but it still rejects some. Of those 23, 22 come from how the Raindrop sample assigns notes to hands, which is outside `src/engine/`. The last one has no answer the engine's rules allow. A third round would have reviewed the same report, so I didn't run it. All 363 tests pass and `tsc -b` is clean. Nothing is committed.

**What was built**
- **Report script:** `npm run report` runs `scripts/change-report.ts` and writes `docs/review/change-report.md`. For each change it lists bar and beat, hand, original and rewritten notes, the moves and their reasons. I added two columns: what the other hand starts at that moment and what it is still holding. The reviewer needs those to judge hand-offs.
- **Reviewer agent:** created with `kiro-cli agent create` in `.kiro/agents/voicing-reviewer.json`. It can only read files and run `npm run report`; writing files and every other shell command are denied. I checked both limits with a test run: the report command ran and no file was created.
- **Reviews:** round 1 is in `docs/review/voicing-review-round-1.md` and the current one (round 2) is in `docs/review/voicing-review.md`.

**What round 1 rejected, and the engine fixes** (`src/engine/rewriter.ts`)
- **Useless rolls (most of the 267):** the engine rolled almost every chord, then left out a note anyway. Now it only rolls chords where every note lasts at least a half note, and a roll is the last move. Brahms bars 2 and 10 keep their printed roll with both notes.
- **"Drop doubled octave" never used:** dropped octave copies were labelled "omit". They are now recorded as drop-double, and only when another copy of the note is still sounding.
- **Hand-offs to a busy hand:** a note now goes to the other hand only if that hand starts nothing and holds nothing at that moment. That hand must also still reach what it plays while it holds the note. This uses what each hand is still holding, so `rewriteScore` takes an optional `timing` argument.
- **Wrong third or seventh:** the engine worked out the chord from one hand's notes alone. It now uses both hands plus held notes, so the Ab3 in Chopin No. 20 bar 3 (third of F minor) and the Db in bar 2 (seventh of E♭7) are kept.
- **Bad octave shifts:** a shifted note now stays below the melody (or above the bass) and doesn't cross the other hand.

**Tests**
- I added `src/engine/teacherRules.test.ts`: one regression test per rejected case, using the chords from the samples. It also has property-based tests for each rule above.
- The property tests found two more bugs, which I fixed. A handed-off note was forgotten by the later checks. A note could be dropped as a "double" when the other copy was also removed.
- I changed two tests in `src/score/exporter.test.ts` because the behaviour they relied on changed:
  - One fixture handed a note to a left hand that was playing at that moment. Its left hand now rests.
  - The arpeggio-layout check now only expects a roll when the rewrite actually rolls something.

**What is still rejected**
- **Raindrop bars 3, 4, 7 and 8 (22 rows):** in the LilyPond source, C4, G♭4 and the D♭4 chords are left-hand notes written on the upper staff (`\csrh`). The sample keeps them on staff 1, and the hand comes from the staff, so the engine treats them as right-hand chords. Fixing this means reading the voice in `src/score/` or changing the sample, both outside this run's scope.
- **Chopin No. 20 bar 3 beat 3, at 15 cm (1 row):** the chord is Ab3 C4 G4. Ab3 to G4 needs 15.85 cm, so the chord can't be reached as written. Every move that would make it fit drops the melody or the third, or crosses a hand, which the rules forbid. So the engine falls back to a roll, and the reviewer rejects rolling a chord in a march.

**Before merging:** `XrayView.tsx` calls `rewriteScore` without `timing`. Without it, every bar counts as 4/4, so in 3/4 pieces like the Brahms the engine misplaces held notes after the first bar. The UI run should pass `parsed.timing` as the fifth argument.
