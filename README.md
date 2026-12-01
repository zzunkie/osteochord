# OsteoChord

OsteoChord helps pianists play music written for larger hands. You enter your thumb-to-little-finger (1-5) span in centimetres. The app reads a score, marks every chord wider than your span can reach, and rewrites those chords with the moves a teacher would use, keeping the melody, the bass and the harmony. It is a static web app, a Kiroween 2026 entry (Frankenstein category).

1. **Measure.** Enter your span or press one of the study's averages, and optionally choose a reduced-size keyboard (DS6.0 or DS5.5). On a tablet or phone the top line shows your span and keyboard with a Change link to these settings.
2. **Open a score.** Pick one of five built-in excerpts, or open a MusicXML (`.xml`, `.musicxml`, `.mxl`) or MIDI file with "Open MusicXML or MIDI" next to the score title. It renders and can be played back.
3. **X-ray.** A skeleton hand shows the stretch over a keyboard. Chords that are too wide are marked red, chords that are a stretch (reachable only with strain) amber, and a list names each problem bar. A chord is checked together with the notes the same hand is still holding, and the list names the held note. When a change hands a note to the other hand, the hand panel shows the hand that takes it (with any note it still holds) and says who takes what and why; the Right hand / Left hand buttons show the other hand at the same bar and beat, so the right hand is seen holding the melody it keeps. The pickup bar is called "pickup" everywhere, never "bar 0".
4. **Stitch.** One button rewrites every chord that is too wide. Each change has a one-line reason and can be undone alone. The engine tries these moves in order and stops as soon as the chord fits: hand a note to the other hand when it is free, release a held note to the pedal (never the right hand's melody), drop a doubled octave, roll a sustained chord, shift an inner note by an octave, omit a note (never the melody, the bass, the third or the seventh). When none fits and only the held melody is in the way, the left hand takes the notes under it. Otherwise it takes the lowest note just before the beat with the pedal (only when that hand's previous chord has stopped by then), or rolls the chord.
5. **Compare and export.** Play the original, the stitched version, or both back to back; rolls and early notes are played as written in the rewrite. Download MusicXML or MIDI, or print, from the toolbar as soon as the stitched version appears.

Only notes within one hand that sound together are checked, held notes included. Leaps between chords and fast passages are not.

Hands follow voices. In MusicXML a note belongs to the hand of its voice's home staff (the staff where the voice has most of its notes and rests), so a left-hand note printed on the upper staff is still left hand, as notation programs write cross-staff notes. MIDI files have no voices: the first track is the right hand and the second the left, and the app says so when a MIDI file is opened. A one-staff score is split at middle C.

The app opens Brahms's Waltz in A-flat, Op. 39 No. 15 at 20.1 cm, the average span of women in the study. Six left-hand tenths in bars 5, 6, 7, 13, 14 and 15 are too wide at that span.

## Run and test

Needs Node 20 or later.

```
npm install
npm run dev          # Vite dev server
npm run build        # type-check and build to dist/
npm run preview      # serve dist/ at http://localhost:4173/osteochord/
npm run test:run     # all tests, single pass (npm test for watch mode)
```

The build is made for GitHub Pages at `https://zzunkie.github.io/osteochord/`, so `dist/` and `npm run preview` use the `/osteochord/` base path; the dev server and the tests use `/`. Every sample, piano sound and the favicon is requested through Vite's `import.meta.env.BASE_URL`. `.github/workflows/pages.yml` runs the tests, builds and deploys to Pages on every push to `main` (set Settings > Pages > Source to "GitHub Actions" once).

Tests use Vitest and fast-check. [`.kiro/specs/score-xray/design.md`](.kiro/specs/score-xray/design.md) has 13 numbered correctness properties, each a property-based test:

| Property | Tested in |
|---|---|
| 1 reach after rewriting, 2 melody kept, 3 bass kept, 4 pitch classes kept, 5 third and seventh never omitted, 6 no change to a score that fits, 7 monotonicity in span, 8 idempotence, 9 durations unchanged | `src/engine/rewriter.test.ts` (1 also on the five samples in `src/score/roundTrip.test.ts`) |
| 10 MusicXML round trip, 11 MIDI round trip | `src/score/exporter.test.ts` |
| 12 span input validation | `src/components/HandInput.test.tsx` |
| 13 complete problem list | `src/components/ProblemList.test.tsx`, `src/score/problemBarsProperty.test.ts` |

Held notes and the release to the pedal (`src/engine/heldNotes.test.ts`), the playback schedule of rolls and early notes (`src/engine/performance.test.ts`), the reach model (`src/reach/reachModel.test.ts`) and the teacher rules (`src/engine/teacherRules.test.ts`) have further properties. Two properties are narrower since run 19, because a teacher never lets go of the melody to the pedal: Property 2 in a score allows the highest note the right hand strikes to go to the left hand when the right hand still holds a higher note (its melody), and the held-notes monotonicity property leaves out right-hand chords whose own notes fit under a held melody; design.md gives the counterexamples. The engine and reach properties run at the counts in the test files; `npm run test:long` runs them at 30,000 each, and the last such run is in [`docs/review/long-property-run.md`](docs/review/long-property-run.md). `src/score/samples.test.ts` compares each sample with Mutopia's MIDI, staff by staff, and `src/score/musicXmlParser.test.ts` checks that each sample's notes go to the hands the LilyPond source gives them.

## Where the hand-span numbers come from

All thresholds come from one study: R. Boyle, R. Boyle & E. Booker, "Pianist hand spans: gender and ethnic differences and implications for piano playing", Proceedings of the 12th Australasian Piano Pedagogy Conference, Melbourne, 2015 ([PDF](https://paskpiano.org/wp-content/uploads/2023/10/Boyle-Boyle-Booker-_APPCA-2015_Dec-2015.pdf)). The notes with the values and where each was read are in [`docs/research/hand-span.md`](docs/research/hand-span.md). Examples: a 1-5 span of 17.0 cm just reaches an octave, 19.3 cm a ninth, 21.6 cm a tenth; the octave is 16.5 cm on a conventional keyboard, 15.2 cm on a DS6.0 and 14.1 cm on a DS5.5. The app shows this source wherever it quotes a number.

## Licenses

- Code: MIT, see [`LICENSE`](LICENSE).
- Sample scores in `public/samples/` are excerpts that Kiro transcribed from [Mutopia Project](https://www.mutopiaproject.org/) LilyPond sources (kept in `docs/sources/`, with the reference MIDI files):

  | Piece | Mutopia ID | License |
  |---|---|---|
  | Brahms, Waltz in A-flat major, Op. 39 No. 15, bars 1-16 (ed. R. Joseffy, typeset by Brian D. Rude) | 794 | Public Domain |
  | Chopin, Prelude in D-flat major, Op. 28 No. 15 ("Raindrop"), bars 1-12 | 471 | Public Domain |
  | Chopin, Prelude in C minor, Op. 28 No. 20 | 472 | Public Domain |
  | Brahms, Intermezzo in A major, Op. 118 No. 2, bars 1-16 | 535 | Public Domain |
  | Rachmaninoff, Prelude in C-sharp minor, Op. 3 No. 2, bars 1-13 | 2033 | CC BY-SA 4.0 |

  Kiro transcribed each excerpt from the Mutopia LilyPond source, and `src/score/samples.test.ts` checks it note for note against the MIDI Mutopia made from the same source; the sample-check hook below runs that test on every save. The Rachmaninoff excerpt is an adaptation of a CC BY-SA 4.0 work and is shared under CC BY-SA 4.0, not MIT. Details: [`docs/sources/README.md`](docs/sources/README.md).
- Piano sounds in `public/samples/audio/salamander/`: Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0, the MP3 set Tone.js publishes, unchanged.

## How it was built with Kiro

- `.kiro/steering/` holds four steering files (product, structure, tech, and the reach and engine rules) that Kiro loads into its runs. `.kiro/specs/score-xray/` holds the requirements, design and task list. `.kiro/settings/mcp.json` configures the Playwright MCP server used to check the UI in a browser.
- `kiro-runs/` has, for each Kiro CLI run in order, the prompt (`NN-name.prompt.md`) and the result (`NN-name.result.md`): the run's final message, model, time and credits, taken from its stream-json log. The logs themselves (`*.jsonl`, `*.err`) are not committed. [`kiro-runs/README.md`](kiro-runs/README.md) has one line per run.
- The Playwright MCP server (`.kiro/settings/mcp.json`, headless with an isolated profile) let Kiro open the app in a browser and check it at 1440x900, 1024x768 and 390x844, and after Stitch (runs 09, 15, 17 and 22); the screenshots are in `docs/screenshots/`: `desktop.png`, `tablet.png`, `phone.png`, `after-stitch.png` (first change selected) and `hand-off.png` (Brahms Op. 118 No. 2 at 18.0 cm, the left hand taking A3 so the right hand keeps D5, from run 22).
- `.kiro/agents/voicing-reviewer.json` is a read-only custom agent that reviews the rewrite engine's changes as a piano teacher would. `npm run report` writes every change for each sample at 15.0, 18.0, 20.1 and 22.6 cm to `docs/review/change-report.md`; the agent checks each one against the LilyPond sources and lists what a teacher would reject. Its reviews are in `docs/review/voicing-review*.md`. Its second round found that the Raindrop prelude's "too wide" right-hand chords were left-hand notes printed on the upper staff, which is why hands now follow voices. The agent may run `npm run report` and nothing else: every other shell command and every file write is denied (`permissions.rules` for Kiro CLI V3, `toolsSettings.shell.allowedCommands` for the V2 engine that `kiro-cli chat --no-interactive` starts unless it is given `--v3`; the file had only the first, so a headless run asked for approval it could not get). Run it with `kiro-cli chat --v3 --agent voicing-reviewer --no-interactive --trust-workspace "Run npm run report in the workspace, then review docs/review/change-report.md as your instructions describe, and reply with the review."`. The bare form, without `--v3`, was used for round 10 (run 20), and its shell was refused, so that round did not run the report; round 11 ran with `--v3` and ran it. Round 6 (148 rows rejected) found that the Rachmaninoff sample lacked the staccato marks of its source and that a doubled note hidden by a held note was never dropped; both are fixed and round 7 rejected none (`docs/review/voicing-review-round-6.md`, `docs/review/voicing-review.md`). Round 7 ran with a prompt that dropped two criteria added for round 6 (no pedal release of the melody, no early lowest note over the previous chord); the earlier prompt on the same report still rejected 19 rows, 16 in Brahms Op. 118 and 3 in Chopin Op. 28 No. 20 (`docs/review/voicing-review-round-7-first-prompt.md`). Run 19 made both criteria permanent teacher rules, in the prompt, the engine steering file and Requirement 28, and changed the engine to follow them: in Brahms the left hand now plays the inner voice D4 A3 F#3 printed on the bass staff, and the right hand keeps D5. Round 8 rejected 2 rows (a five-note roll in Chopin Op. 28 No. 20 bar 2), round 9 rejected none (`docs/review/voicing-review-round-8.md`, `docs/review/voicing-review-round-9.md`), round 10 rejected none of 373 changes (`docs/review/voicing-review-round-10.md`), and round 11 rejected none of 373 (`docs/review/voicing-review-round-11.md`, the same text as `docs/review/voicing-review.md`).
- `docs/sources/holdout/` holds 20 more Mutopia pieces (public domain, 10 composers) the engine was not built around, and `npm run report -- --midi docs/sources/holdout --out docs/review/holdout-report.md --spans 18.0,20.1` runs the engine on them. The voicing-reviewer judged every change (`docs/review/holdout-review.md`); the counts and the main reasons for rejection are at the top of `docs/review/holdout-report.md`. It is a measurement, not a list of fixes. With the run-20 engine the reviewer rejects 28 of 162 changes at 18.0 cm and 17 of 131 at 20.1 cm (run 19: 29 of 154 and 16 of 127, in `holdout-report-run19.md` and `holdout-review-run19.md`; run 18: 18 of 165 and 9 of 136, in `holdout-report-run18.md` and `holdout-review-run18.md`). Still too wide, left as written: 7 chords at 18.0 cm and 3 at 20.1 cm, which no move can fix without letting go of the right hand's melody or dropping a note the rules keep.
- `.kiro/hooks/sample-check-on-save.json` runs `src/score/samples.test.ts` whenever a file in `public/samples/` is saved, so a wrong transcription fails at once. It exists because two samples Kiro transcribed before the check existed had a left hand a beat early and a pickup written as a full bar.
- `powers/musicxml-checks/` is a Kiro power that packages those lessons: two skills (`writing-musicxml`, `checking-a-transcription`) and an MCP server with the tools `compare_musicxml_to_midi`, `check_measure_timing` and `chord_reach`. Install it with `kiro-cli powers install ./powers/musicxml-checks`; see [`powers/musicxml-checks/README.md`](powers/musicxml-checks/README.md). The output of running it on every sample is in [`docs/review/power-check.md`](docs/review/power-check.md).
