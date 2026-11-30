# OsteoChord

OsteoChord helps pianists play music written for larger hands. You enter your thumb-to-little-finger (1-5) span in centimetres. The app reads a score, marks every chord wider than your span can reach, and rewrites those chords with the moves a teacher would use, keeping the melody, the bass and the harmony. It is a static web app: scores stay in the browser, with no server and no accounts. A Kiroween 2026 entry (Frankenstein category).

1. **Measure.** Enter your span, optionally choose a reduced-size keyboard (DS6.0 or DS5.5).
2. **Open a score.** Pick a built-in excerpt or open a MusicXML (`.xml`, `.mxl`) or MIDI file. It renders and can be played back.
3. **X-ray.** A skeleton hand shows the stretch over a keyboard. Chords that are too wide are marked red (unreachable) or amber (reachable only with strain), and a list names each problem bar.
4. **Stitch.** One button rewrites the problem chords. Each change has a one-line reason and can be undone alone. The moves, in order: hand off to the other hand, drop a doubled octave, roll, octave shift, omit (never the melody, the bass, the third or the seventh).
5. **Compare and export.** Play the original and the rewrite back to back. Download MusicXML or MIDI, or print.

Only simultaneous notes within one hand are checked. Leaps between chords and fast passages are not.

Hands follow voices. In MusicXML a note belongs to the hand of its voice's home staff (the staff where the voice has most of its notes and rests), so a left-hand note printed on the upper staff is still left hand, as notation programs write cross-staff notes. MIDI files have no voices: track 1 is the right hand and track 2 the left, and the app says so when a MIDI file is opened. A one-staff score is split at middle C.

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

Tests use Vitest. The 13 correctness properties in [`.kiro/specs/score-xray/design.md`](.kiro/specs/score-xray/design.md) are property-based tests with fast-check: reach after rewriting, melody kept, bass kept, pitch classes kept, third and seventh never omitted, no change to a score that fits, monotonicity in span, idempotence, durations unchanged, MusicXML and MIDI round trips, span input validation, and a complete problem list. `src/score/samples.test.ts` compares each sample with a reference MIDI, staff by staff, and `src/score/musicXmlParser.test.ts` checks that each sample's notes go to the hands the LilyPond source gives them.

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

  Kiro wrote the MusicXML from the LilyPond source, not by hand, and each excerpt is checked note for note against the reference MIDI. The Rachmaninoff excerpt is an adaptation of a CC BY-SA 4.0 work and is shared under CC BY-SA 4.0, not MIT. Details: [`docs/sources/README.md`](docs/sources/README.md).
- Piano sounds in `public/samples/audio/salamander/`: Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0, the MP3 set Tone.js publishes, unchanged.

## How it was built with Kiro

- `.kiro/steering/` holds four steering files (product, structure, tech, and the reach and engine rules) that Kiro loads into its runs. `.kiro/specs/score-xray/` holds the requirements, design and task list. `.kiro/settings/mcp.json` configures the Playwright MCP server used to check the UI in a browser.
- `kiro-runs/` has the prompt (`*.prompt.md`) of each Kiro CLI run, numbered in order: steering, spec, reach calibration, a property-test fix, samples and their verification, the data layer, the UI, the browser check, the voicing reviewer, the MusicXML power, and hands by voice. The event logs of the runs are not in the repository.
- The Playwright MCP server (`.kiro/settings/mcp.json`, headless with a fresh profile) let Kiro open the app in a browser and check it at desktop, tablet and phone sizes; the screenshots are in `docs/screenshots/`.
- `.kiro/agents/voicing-reviewer.json` is a read-only custom agent that reviews the rewrite engine's changes as a piano teacher would. `npm run report` writes every change for each sample at 15.0, 18.0, 20.1 and 22.6 cm to `docs/review/change-report.md`; the agent checks each one against the LilyPond sources and lists what a teacher would reject. Its reviews are in `docs/review/voicing-review*.md`. Its second round found that the Raindrop prelude's "too wide" right-hand chords were left-hand notes printed on the upper staff, which is why hands now follow voices.
- `.kiro/hooks/sample-check-on-save.json` runs `src/score/samples.test.ts` whenever a file in `public/samples/` is saved, so a wrong transcription fails at once. It exists because two samples Kiro transcribed before the check existed had a left hand a beat early and a pickup written as a full bar.
- `powers/musicxml-checks/` is a Kiro power that packages those lessons: two skills (`writing-musicxml`, `checking-a-transcription`) and an MCP server with the tools `compare_musicxml_to_midi`, `check_measure_timing` and `chord_reach`. Install it with `kiro-cli powers install ./powers/musicxml-checks`; see [`powers/musicxml-checks/README.md`](powers/musicxml-checks/README.md). The output of running it on every sample is in [`docs/review/power-check.md`](docs/review/power-check.md).
