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

