# Kiro run 04-fix-melody-property: result

Prompt: `04-fix-melody-property.prompt.md`  
Model: auto  
Time: 2026-11-27 01:04 KST to 2026-11-27 01:05 KST  
Credits used: 1.2

This is the final message of the run, copied unchanged from the `runFinished` event of its stream-json log.

---

Let me start by reading the existing code and tests.
Now let me trace through the failing counterexample: RH chord C3(48), Bb3(58), Bb4(70), span 14 cm, conventional keyboard. The melody is Bb4(70).
Good. The bug is reproducible with `[48, 68, 80]` too. Let me analyze the issue manually: for a RH chord with span exceeding reach, the `tryOmit` function iterates `sorted` (ascending) and removes the first omittable note — but critically `isOmittable` checks the melody against the *original* chord state, not the evolving chord. Let me trace through the counterexample more carefully.
I can see the bug clearly now. Let me trace through counterexample 1 step by step:

**Input**: RH chord [48, 58, 70], 14 cm span. Melody = 70.

1. **Hand-off (Move 1)**: The lowest RH note (48) is handed off to LH. Chord becomes [58, 70].
2. **Drop doubled octave (Move 2)**: Now [58, 70]. `58 + 12 = 70` — these are exactly 12 semitones apart, so they're treated as "doubled octaves". `sorted = [58, 70]`, `melody = 70`, `bass = 58`. The logic is: if `a === bass || a === melody`, drop `b`; else drop `a`. Here `a=58` is `bass`, so it drops `b=70` (the melody!). Result: [58].

The bug is in `tryDropDouble`: when both notes are protected (melody or bass), it still drops one of them. Specifically when a two-note interval is an octave apart, `a` is the bass and `b` is the melody, and the code drops `b` (the melody) because `a === bass` takes priority, but `b` is the melody.

The fix: when the note we'd drop is itself melody or bass, we should not proceed with this move at all.
The analysis is complete. The bug is in `tryDropDouble`: when picking which copy of a doubled octave to remove, it protects melody/bass on the `a` side but doesn't check if `b` (the alternative drop target) is itself the melody. The result: when both `a` (bass) and `b` (melody) are protected, it still drops `b`.

The fix: after computing `toDrop`, check if that note is itself melody or bass. If it is, skip this move entirely — both copies are protected and dropping either is wrong.
Now add the regression example tests. Let me add them to the test file:
Now run the tests to confirm the fix works:
All 37 tests pass. Now run it several more times to check for intermittent failures (property tests use random seeds each run):
37/37 across 9 runs, no intermittent failures.

---

## Root cause and fix

**Root cause** — `tryDropDouble` in `rewriter.ts` had a logic gap when two notes are exactly an octave apart and those two notes are the only remaining notes in the chord (or more generally, when the note selected for removal is itself the melody or bass).

The selection logic was:
```ts
const toDrop = (a === bass || a === melody) ? b : a;
```
This correctly prefers to drop `b` when `a` is protected, but never checked whether `b` itself is also protected. When `a` is the bass and `b` is the melody (a common situation after a hand-off leaves exactly two notes an octave apart), the code dropped `b` — the melody — which violates Property 2.

**Fix** — after computing `toDrop`, skip the pair if the chosen note is itself melody or bass:
```ts
const toDrop = (a === bass || a === melody) ? b : a;
if (toDrop === melody || toDrop === bass) continue;
```
This means a doubled octave where both endpoints are protected is not treated as a drop-double opportunity; the engine continues to the next moves (roll, octave shift, omit) instead.

**Two regression tests** were added for the specific counterexamples fast-check found: `[48,58,70]`/14 cm (Bb4 melody) and `[48,68,80]`/14 cm (Ab5 melody), both on a conventional keyboard.
