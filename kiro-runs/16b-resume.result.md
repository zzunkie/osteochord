# Kiro run 16b-resume: result

Prompt: `16b-resume.prompt.md`  
Model: claude-sonnet-5.5  
Time: 2026-12-01 09:09 KST to 2026-12-01 09:19 KST  
Credits used: 134.9

This is the final message of the run, copied unchanged from the `runFinished` event of its stream-json log.

---

Good: the early note is the last copy. Make that test concrete (with the 44 added).
All five items are done, and the Property 10 failure is fixed. The full suite passes (598 tests, three runs in a row), and `npm run build` succeeds. Nothing is committed, and I removed `.scratch/`.

## The Property 10 failure
When one hand has two voices playing the same pitch with different lengths, the engine and the exporter disagreed about which copy a move named. A move names a pitch and acts on its first copy. The "lowest note early" move took the first copy of the lowest pitch as the early note. A later drop of the other copy then named the same pitch, and the exporter replayed it on the wrong note.

I fixed it in `src/engine/rewriter.ts`. The early note is now the last copy of its pitch. In the octave-shift and omit search, only the first copy of a duplicated pitch can be moved or left out. I added two regression tests, including seed 820605307.

## What changed
1. **Comfortable limit.** The comfortable limit is now the user's span, compared with `comfortableSpanCm`. A 24 or 30 cm hand now plays the ninth C4–D5 comfortably. I added the two properties you asked for.
2. **Precision.**
   - A chord at most 0.25 cm short is "strain", with the comment and source in `reachModel.ts` and a "Precision of the figures" note in `hand-span.md`.
   - `formatCm` rounds half up, so 2.65 shows as 2.7, and the UI and report now use it. A test fails if any source file or the report script uses `toFixed(1)` again.
3. **Held notes.**
   - A chord is now checked together with the notes its hand still holds. The assessment, problem list, hand caption and report name the held note.
   - The new `release-held` move comes after hand-off and before the others. It also gets one more chance after the other moves have narrowed the chord.
   - The note is not shortened in the sounding score. It is shortened in the written one, so playback and MIDI keep it sounding through the pedal. In MusicXML it becomes a shortened note with a hidden rest for the rest of its length and pedal start and stop marks, including tied and shared-chord notes.
   - Your example, a left hand holding C3 and striking D4 on beat 2 at 18 cm, now gives "Release C3 on beat 2 and hold it with the pedal."
   - Undoing a chord puts the held note back.
4. **Playback and MIDI.** A rolled chord plays bottom to top at 40 ms per note. The early lowest note plays a sixteenth before the beat, never before the hand's previous chord. Both playback and MIDI export use the new `src/engine/performance.ts`, with schedule and MIDI tests.
5. **Run counts.**
   - `src/testRuns.ts` reads `FC_RUNS`, and `npm run test:long` runs the engine and reach tests at 30,000 runs.
   - I ran it once on 2026-12-01 at 09:17 KST. All 52 properties passed (1,560,000 runs, 169 of 169 tests, 37.8 s). It's saved in `docs/review/long-property-run.md`, and `tasks.md` now points there.

## Report counts (too wide / a stretch / rewritten)

| Sample | 18.0 cm | 20.1 cm | 22.6 cm |
|---|---|---|---|
| Brahms Op. 118 No. 2 | 10 / 24 / 8 | 10 / 0 / 8 | 8 / 2 / 4 |
| Brahms Op. 39 No. 15 | 6 / 8 / 6 | 6 / 0 / 6 | 0 / 6 / 0 |
| Chopin Op. 28 No. 15 | 9 / 4 / 5 | 1 / 8 / 1 | 0 / 1 / 0 |
| Chopin Op. 28 No. 20 | 3 / 83 / 3 | 0 / 3 / 0 | 0 / 0 / 0 |
| Rachmaninoff Op. 3 No. 2 | 91 / 59 / 42 | 89 / 2 / 41 | 79 / 10 / 32 |

After the rewrite, no chord is left too wide at any of these spans.

Moves used, summed over the samples:

| Span | drop doubled octave | roll | octave shift | release to pedal | lowest note early |
|---|---|---|---|---|---|
| 18.0 cm | 7 | 2 | 2 | 71 | 1 |
| 20.1 cm | 7 | 2 | 0 | 66 | 0 |
| 22.6 cm | 0 | 0 | 0 | 54 | 0 |

Hand-off and omit were not used.

## Left to know
- **Rachmaninoff numbers jumped.** Almost every problem chord there is a held bass note struck under later chords (C#1 held for six beats, for example). These now count as too wide, and the pedal release fixes them. Most chords in the other samples are the same kind: 20 of 34 at 18 cm in Brahms Op. 118 and 12 of 13 in Raindrop.
- **Monotonicity is restricted.** A smaller span can change an early chord more and so spare a later one, so the chord-count property now runs only on scores where no hand holds a note into its own next chord. The 3,000-run search found the counterexample, and it is written up in the long-run file. For scores with held notes, a new property checks that a larger span never leaves more chords too wide, and it passed at 30,000.
- **MIDI keeps the released note at full length.** It does not write pedal events.
- **Several released notes share one pedal.** MusicXML writes one pedal start per chord and one stop at the latest end of the released notes.
- **Not run in a browser.** I could not run a browser, so I don't know whether OSMD draws the pedal marks.
- **`test:long` does not cover other folders.** It covers only the engine and reach folders, and the property tests in other folders keep their committed counts.
- **`FC_RUNS=…` is POSIX shell syntax.** The `test:long` script uses it, so it won't run unchanged on Windows.
