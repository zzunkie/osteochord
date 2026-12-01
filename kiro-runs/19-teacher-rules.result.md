# Kiro run 19-teacher-rules: result

Prompt: `19-teacher-rules.prompt.md`  
Model: claude-opus-5.5  
Time: 2026-12-01 21:15 KST to 2026-12-01 22:01 KST  
Credits used: 137.1

This is the final message of the run, copied unchanged from the `runFinished` event of its stream-json log.

---

Meanwhile, the docs. Let me read the relevant parts of the steering, design, requirements and tasks.
Only my expected ordering was off.
Document the re-strike rule for octave shifts in the steering and design.
I made both rules permanent and changed the engine to follow them. The reviewer rejected 2 rows in round 8 and none in round 9. Two properties could not hold as stated; I narrowed them and documented the counterexamples. The full suite (636 tests), `npm run test:long` (54 properties at 30,000 runs) and `npm run build` all pass. Nothing is committed, and no dev server or browser was started.

## What changed

**Rules made permanent.** Both rules are now in the voicing-reviewer's prompt, in a new "Teacher rules" section of `music-engine.md`, and in a new Requirement 28. Requirements 9.10, 14.4, 17.4 and 23.3 were updated to match.

**Engine** (`src/engine/rewriter.ts`):
- **Melody is never released.** The right hand never lets go of its melody (its highest note at that moment, held or struck) to the pedal.
- **New fallback: the left hand takes the notes under the melody.** When only releasing the melody would make a chord fit, the left hand plays the notes struck under it. It must start nothing at that moment. If it is holding notes it struck itself, it lets go of them to the pedal as it takes over. Both steps are recorded on the right-hand chord, so one undo takes back both.
  - Brahms Op. 118 No. 2, bars 1, 5, 9 and 13: the left hand now plays D4 A3 F#3, which the source prints on the bass staff. D5 stays under the right hand's finger.
- **No lowest note early onto the previous chord.** "Lowest note early" is used only when nothing of that hand still sounds in the sixteenth before the beat. Otherwise the chord is rolled.
- **Fix for a bug the new rules exposed.** A property test caught both hands dropping their copy of the same note. The engine now treats the other hand's chord as certain to stay only if it fits together with the notes that hand is holding.
- **Chopin Op. 28 No. 20 bar 2 (after round 8).** An octave shift may now land on a key the same hand strikes again, if that later note lasts to where the shifted note would end. So Db3 moves up to Db4, which the melody strikes again on beat 3.75. Round 3 had rejected this same shift. Round 8 rejected the other two options (the early note and the five-note roll) and asked for it.

**Other code that follows the new moves:** the written score, the hand captions, the "melody kept" summary, the MusicXML export (the pedal mark is still placed when a chord hands off all its notes), the change report (now also lists chords left too wide), and the move sentences.

**Tests:** new properties for both rules, plus examples taken from the rejected Brahms and Chopin passages.

**Narrowed properties.** Both are explained with counterexamples in `design.md` and `long-property-run.md`:
- **Property 2 (score form).** The highest note the right hand strikes may go to the left hand if the right hand still holds a higher note there with a finger. Counterexample: Brahms bar 1, beat 2, at 18.0 cm, where A3 goes to the left hand under the held D5.
- **Held-notes monotonicity.** A larger span can now leave one more chord too wide than a smaller one. So the count now also leaves out right-hand chords whose own notes fit under a held melody. Counterexample: G3 / G3 + G#5 / G#4 G3 at 14.0 vs 17.9 cm. At 14.0 cm the chord is rolled, which the count already left out. At 17.9 cm it is left too wide.

## Review rounds

| Round | REJECTED |
|---|---|
| 8 | 2 (the Chopin No. 20 bar 2 beat 3 roll, at 15.0 and 18.0 cm) |
| 9 | 0 |

The previous `voicing-review.md` (round 7) is now kept as `voicing-review-round-7.md`. Round 9 says it did not open the lower staves of Op. 39 or the Rachmaninoff left hand; it judged those rows from the report's columns.

## Holdout (same 20 pieces and spans, nothing tuned)

| Span | Rewritten | Accepted | Rejected | Left too wide |
|---|---|---|---|---|
| 18.0 cm | 154 (run 18: 165) | 125 (147) | 29 (18) | 16 (0) |
| 20.1 cm | 127 (136) | 111 (127) | 16 (9) | 8 (0) |

- **Rejections caused by the changes:** 10 of the 45 rejected rows. They are all places where run 18 released the melody:
  - Scriabin 1029 bars 22, 36, 37 (5 rows): an inner note is left out because the octave-shift search keeps notes below the struck top note, not below the held melody.
  - Scriabin 1029 bar 8 and Joplin 441 bars 50 and 66 (5 rows): the left hand lets go of more held notes than it needs to.
- **Rejections on unchanged rows:** the other 35 rejections are on rows identical to run 18, where run 18's reviewer rejected 23. The difference is reviewer variance; for example, Beethoven 1161 bars 98–99 were accepted in run 18 and rejected now.
- **Improvement:** the 4 Joplin bar 184 rows that run 18 rejected are now accepted.
- **Files:** run 18's files are kept as `holdout-report-run18.md` and `holdout-review-run18.md`. In those two copies I only changed the cross-links so they point at each other.

## Left

- The two new holdout failure types are fixable, but I didn't fix them because tuning to the holdout was ruled out:
  - an octave-shift limit that uses the held melody instead of the struck top note;
  - releasing only what the left hand actually needs instead of everything it holds.
- The 24 holdout chords left too wide are not covered by any review, because the reviewer only judges changes.
- The holdout's older problems are still open: line-breaking octave shifts, the MIDI grace notes, and the drops before a roll in Scriabin 445.
- `kiro-runs/19-teacher-rules.result.md` and the credits in the README row still need to be filled in from the log.
