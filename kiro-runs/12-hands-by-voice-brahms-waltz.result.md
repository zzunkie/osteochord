# Kiro run 12-hands-by-voice-brahms-waltz: result

Prompt: `12-hands-by-voice-brahms-waltz.prompt.md`  
Model: claude-opus-5.5  
Time: 2026-11-30 13:40 KST to 2026-11-30 14:29 KST  
Credits used: 107.9

This is the final message of the run, copied unchanged from the `runFinished` event of its stream-json log.

---

Now implement the exporter change.
Meanwhile, the README updates (step 5).
Add round-3 regressions.
Hands now follow voices, Brahms's Waltz Op. 39 No. 15 is the default sample at 20.1 cm, and the voicing reviewer's fourth round rejected nothing. All 437 tests pass and `npm run build` succeeds (only Vite's usual large-chunk warning). Nothing is committed.

## 1. Hands by voice

- **The rule** (`src/score/musicXmlModel.ts`): each voice gets a home staff, the staff where it has most of its notes and rests. On a tie it is the staff where the voice starts. Every note goes to the hand of its voice's home staff, and the printed `<staff>` is kept for drawing and export.
  - **Rests count as well as notes.** Raindrop bars 3 and 7 have four left-hand lines at once, and one of them (B♭4) has only that one note, printed on staff 1. Its unprinted rests on staff 2 are the only sign that it belongs to the left hand. Notation programs write a voice's rests on its own staff in the same way.
  - **Shared voice numbers.** Some programs number voices per staff, so voice 1 on staff 1 and voice 1 on staff 2 are different lines. If one voice number sounds on both staves at overlapping times in a bar, it is read per staff instead.
- **Export:** a note handed to the other hand moves into a new voice number on that hand's staff. Before this, a handed-off note kept its old voice and would have read back in the wrong hand.
- **Score colours:** `ScoreViewer` now colours notes by voice, so a left-hand note printed on the upper staff is coloured with the left-hand chord.
- **MIDI:** still split by track. The app now shows a notice when a MIDI file is opened.
- **Samples against their sources:**
  - **Raindrop:** I re-encoded bars 3, 4, 7 and 8 so the `\csrh` notes sit in left-hand voices 5 to 8 while printed on staff 1.
  - **Brahms Op. 118 No. 2:** in bars 1, 5, 9 and 13, A3 and F♯3 are in the upper voice, printed on the lower staff. The sample follows the source, so they now count as right hand. This is a judgement call: many pianists take them with the left hand, which is free there.
  - **Rachmaninoff:** all 92 staff changes are from bar 36 on, so bars 1 to 13 have none.
  - **Chopin C minor:** no staff changes.
- **Tests:** the sample check against the reference MIDI still passes staff by staff. New tests cover:
  - a cross-staff left-hand note not forming a chord with the right hand;
  - a right-hand voice that dips to the lower staff;
  - rests deciding the home staff;
  - voice numbers reused per staff;
  - each sample's notes going to the hands the LilyPond source gives them.

## 2. Default piece

- `public/samples/brahms-op39-no15.xml` holds bars 1 to 16. It matches the reference MIDI note for note (251 notes) and passes the bar-timing check.
- It is in the sample tests, `docs/sources/README.md`, the Sources dialog and the README.
- It opens first, at 20.1 cm.
- The app's own check confirms your list: the left-hand chords on beat 3 of bars 5, 6, 13 and 14 (A♭2 E♭3 C4) and bars 7 and 15 (G2 F3 B3) are too wide.

Counts per sample (too wide / a stretch / chords rewritten):

| Sample | 18.0 cm | 20.1 cm | 22.6 cm |
|---|---|---|---|
| Brahms waltz Op. 39 No. 15 | 6 / 8 / 6 | 6 / 0 / 6 | 4 / 2 / 4 |
| Raindrop | 1 / 0 / 1 | 1 / 0 / 1 | 1 / 0 / 1 |
| Chopin C minor | 3 / 80 / 3 | 0 / 3 / 0 | 0 / 3 / 0 |
| Rachmaninoff | 0 / 142 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| Brahms Op. 118 No. 2 | 2 / 12 / 2 | 2 / 0 / 2 | 0 / 2 / 0 |

Raindrop's only problem chord left is the left-hand tenth at bar 9, beat 4. At 22.6 cm the waltz's G2–B3 tenths in bars 7 and 15 become a stretch instead of too wide.

## 3. Timing

`XrayView` now passes `parsed.timing` to `rewriteScore`.

## 4. Review rounds

The report now covers 15.0, 18.0, 20.1 and 22.6 cm and includes the waltz.

- **Round 3** (`voicing-review-round-3.md`; the earlier review was saved as round 2): three rejections, all in the Chopin C minor prelude. I fixed them in the engine:
  - **Bar 2, beat 3:** an octave shift had moved D♭3 up to D♭4, a key the melody strikes again while the shifted note is still held. An octave shift may now never land on a key either hand strikes again while the note is held, or on one already sounding.
  - **Bar 3, beat 3:** a full roll broke the march. A short chord that nothing else fits now has its lowest note taken just before the beat with the pedal, with no arpeggio sign, if the rest then fits. A full roll is still used when the rest does not fit. This is a new form of the roll move; regression tests cover both fixes.
- **Round 4** (`voicing-review.md`): no rejections.

To run, the agent needed `--trust-all-tools`. With narrower trust it could not read files, which is also why round 2 could not run its shell. Its own permission rules still deny file writes and every command except `npm run report`, and the working tree was unchanged afterwards.

## 5. README

- The sentence about seven properties now lists the 13 properties in `design.md`.
- `kiro-runs/` is described as holding only the prompt files.
- The samples are described as transcribed by Kiro.
- The voicing-reviewer agent and the Playwright MCP check are mentioned.
- I also updated the hand rule in `.kiro/steering/music-engine.md`, the spec's requirements and design, and `docs/product-brief.md`.

## Other changes

- **MIDI bug fix:** the waltz's reference MIDI writes the 3/4 time signature twice at the same tick, which shifted every bar by one. The MIDI reader now counts it once, and a test covers it.
- **Browser check:** I checked the waltz and Raindrop with the Playwright MCP browser (headless, fresh profile) on a dev server on port 5174, then stopped both and removed the screenshots. Raindrop bars 3 to 4 draw with the cross-staff notes on the upper staff, but they look cramped.

## What is left

- **Teacher's preferences in the round-4 review:**
  - For waltz bars 7 and 15 they might leave out B3 instead of moving it down to B2, which sounds muddy.
  - The waltz's A♭2–C4 and Raindrop's bar 9 tenths at 22.6 cm (0.15 cm over) are borderline cases a teacher might leave as printed.
- **Caption wording:** for a chord whose lowest note is taken early, the caption under the hand still says "Rolled: play the notes from the bottom up". The change list gives the exact instruction.
- **Brahms Op. 118 No. 2:** whether A3 and F♯3 belong to the right or left hand is your call. The sample follows the voice the source writes them in.
