# Long property run

The engine and reach properties are committed with 100 to 500 runs each, so that the suite stays fast. `tasks.md` said they had passed 30,000 runs each, but nothing in the repository ran them at that count. This file records the first run that did.

## How to run it

```
npm run test:long
```

This is `FC_RUNS=30000 vitest run --testTimeout=3600000 src/engine src/reach`. Every property in those two folders takes its run count from `runs(n)` in `src/testRuns.ts`. `n` is the committed count. When the environment variable `FC_RUNS` is a positive whole number, it replaces every `n`. Without it, the counts are the ones in the test files.

## The run

| | |
|---|---|
| Command | `npm run test:long` |
| Date | 2026-12-01, 09:17 KST (started 09:17:39, took 37.8 s; 100 s of test time across workers) |
| Runs per property | 30,000 |
| Properties run at that count | 52 (`fc.assert` calls with `numRuns: runs(...)`) |
| Property runs in total | 1,560,000 |
| Test files | 9 passed of 9 |
| Tests | 169 passed of 169 (the other tests in the same files are example tests and run once) |
| Result | **Pass** |

Properties per file:

| File | Properties | Tests in file |
|---|---|---|
| `src/engine/rewriter.test.ts` | 23 | 31 |
| `src/engine/teacherRules.test.ts` | 5 | 28 |
| `src/engine/heldNotes.test.ts` | 5 | 31 |
| `src/engine/performance.test.ts` | 4 | 17 |
| `src/engine/xray.test.ts` | 2 | 14 |
| `src/reach/reachModel.test.ts` | 13 | 39 |
| `src/engine/resolve.test.ts`, `src/engine/timing.test.ts`, `src/reach/formatCm.test.ts` | 0 | 9 |

## What the long runs found on the way

A run at 3,000 runs, before this one, failed Property 7 (monotonicity) on a score where the left hand holds a note into its own next chord:

- At a 14 cm span the first chord `[C#3, C3, F1]` is brought within reach by handing off both upper notes to the free right hand, so nothing is held at the next chord. One chord is changed.
- At a 25.95 cm span only C#3 is handed off, since the chord then fits. C3 stays in the left hand, is still held when the next chord is struck, and is released there. Two chords are changed.

A greedy rewrite that takes the smallest change at each chord cannot rule this out once a hand holds notes into its next chord, because the choice at one chord decides what is held at the next. The monotonicity property in `rewriter.test.ts` therefore runs on scores where no hand holds a note into its own next chord, which is the case the property was written for. For scores with held notes, `heldNotes.test.ts` checks the quantity that matters to the player: a larger span never leaves more chords too wide after the rewrite. That property passed at 30,000 runs.

Properties in other folders (`src/score`, `src/components`, `src/audio`, `src/views`) still run at their committed counts. `test:long` does not cover them.

## Second run, after the review-round changes

| | |
|---|---|
| Command | `npm run test:long` |
| Date | 2026-12-01, 11:20 KST (took 38.8 s) |
| Runs per property | 30,000 (the same 52 properties, 1,560,000 runs) |
| Test files | 10 passed of 10 (`src/engine/staccato.test.ts` is new and has examples only) |
| Tests | 177 passed of 177 |
| Result | **Pass** |

The engine had changed since the first run: a staccato note counts as held for half its length, and a doubled note that a held note was hiding is dropped before the held note is released (`dropThenRelease`). A first attempt at keeping the right hand's melody out of the pedal (and handing the notes under it to the left hand) was dropped because it made Properties 2 and 7 fail on scores with a held top note; the melody is still released to the pedal where a held top note is in the way (see `docs/review/voicing-review-round-7-first-prompt.md`).


## Third run, after the teacher rules (run 19)

| | |
|---|---|
| Command | `npm run test:long` |
| Date | 2026-12-01, 21:59 KST (took 44.6 s; 132 s of test time across workers) |
| Runs per property | 30,000 |
| Properties run at that count | 54 (`fc.assert` calls with `numRuns: runs(...)`): the 52 before, and two new ones in `teacherRules.test.ts` |
| Property runs in total | 1,620,000 |
| Test files | 10 passed of 10 |
| Tests | 191 passed of 191 |
| Result | **Pass** |

The engine now follows the two teacher rules (Requirement 28): no `release-held` move lets go of the right hand's melody, and a lowest note is taken early only when nothing of that hand sounds in the sixteenth before the beat. When only the melody's release would help, the left hand takes the notes struck under it (`handOffUnderHeld`). The two new properties check the rules on random scores.

Two properties could not hold as stated any more. They were narrowed, not dropped, and each counterexample is also an example test:

- **Property 2, melody preservation, score form** (`rewriter.test.ts`). It said: the highest note the right hand strikes at each moment is still played by the right hand. Counterexample (Brahms Op. 118 No. 2, bar 1, 18.0 cm): the right hand holds F#4 D5 from beat 1 and strikes A3 on beat 2; A3-D5 is an eleventh. Before, the engine let go of D5 to the pedal; now the left hand, free, plays A3, and the right hand strikes nothing on beat 2. What holds and is tested: the highest note the right hand strikes is still played by the right hand, unless the right hand still holds a higher note with its fingers there (in the rewrite as written). That higher note is the melody, and it stays under the finger. The fast-check run found the same pattern on a random score: R.H. C3 half note and C#4 sixteenth on beat 2.5 (C3 shifted up to C4), C3 sixteenth on beat 3.5, at 14 cm.
- **Held-notes monotonicity** (`heldNotes.test.ts`). It said: a larger span never leaves more chords too wide than a smaller span, not counting rolled chords. Counterexample (14.0 and 17.9 cm): R.H. G3 half note on beat 1; G3 eighth and G#5 half note on beat 1.5; G#4 and G3 eighths on beat 2. On beat 2, at 14.0 cm, G3-G#4 is too wide by itself and the chord is rolled, which the count leaves out. At 17.9 cm the struck notes fit, but the hand still holds G3 and the melody G#5, nothing may let go of G#5, and the left hand gets nothing to take because the held G3 is just as low: the chord is left too wide. What holds and is tested: the same count, also leaving out right-hand chords whose struck notes fit by themselves under a held melody. A first try that left out only chords that would fit without the melody failed at 20,000 runs (a held inner note shifted above the old top note, so two held notes were in the way), which is why the exclusion is the wider one.

The release-minimality property in `heldNotes.test.ts` now also covers the other hand's release: when the left hand lets go of its notes to take one from under the melody, it holds nothing with its fingers afterwards and the notes it takes fit.

`src/engine/teacherRules.test.ts` has the drop-double property that found one more case on the way: both hands dropped their copy of F#, because a right-hand chord that fits by itself was taken as certain to stay, though the held melody kept it out of reach. `oppositeKeeps` now counts the other hand's chord as kept only when it fits together with the notes that hand holds.

The note at the end of the second run, that the melody is still released to the pedal, no longer applies.

## Fourth run, after the two holdout fixes (run 20)

| | |
|---|---|
| Command | `npm run test:long` |
| Date | 2026-12-01, 22:37 KST (took 45.2 s; 136 s of test time across workers) |
| Runs per property | 30,000 |
| Properties run at that count | 54 (the same as in the third run; none added, three adjusted) |
| Property runs in total | 1,620,000 |
| Test files | 10 passed of 10 |
| Tests | 201 passed of 201 (ten new example tests in `teacherRules.test.ts`) |
| Result | **Pass** |

The engine changed in two places (the fixes for the two faults the run-19 holdout measurement found):

- The octave-shift and omit search takes the right hand's held melody as the ceiling for a shifted note, so an inner note may go up past the highest struck note, as far as the held melody.
- The hand-off from under a held melody lets the left hand go of as few of its held notes as it needs, the lowest first, and none when the notes it takes fit beside what it holds.

Three properties were adjusted so that they state what the moves now do. None was dropped, and the first run of each at the new engine was a failure that showed the old statement no longer fit:

- **Octave shift stays inside the hand** (`teacherRules.test.ts`). The ceiling is the highest of the chord's own notes and the notes the right hand holds with its fingers there, not only the chord's own highest note. Counterexample (19.05 cm): R.H. C5 held for four beats, then A3 and B3 struck on beat 1.5 with the left hand on E1; A3 goes up to A4, above B3 and below C5.
- **A note is handed off only to a hand that is free then** (`teacherRules.test.ts`). A hand-off from under a held melody may go to a hand that keeps a note it holds, when the notes it takes fit together with it (and with what it plays while it holds them). Counterexample: R.H. G5 held for four beats, L.H. Bb2 held, R.H. D4 struck on beat 2; the left hand takes D4 and keeps Bb2, which a tenth reaches at 22.5 cm. Before, it let go of Bb2.
- **Release minimality** (`heldNotes.test.ts`). The other hand's kept notes plus the notes it takes fit, and holding any one of the notes it let go of again would not. Before it said the other hand holds nothing afterwards.
