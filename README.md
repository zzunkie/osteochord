# OsteoChord

OsteoChord helps pianists play music written for larger hands. You enter your thumb-to-little-finger (1-5) span in centimetres. The app reads a score, marks every chord wider than your span can reach, and rewrites those chords with the moves a teacher would use, keeping the melody, the bass and the harmony. It is a static web app: scores stay in the browser, with no server and no accounts. A Kiroween 2026 entry (Frankenstein category).

1. **Measure.** Enter your span, optionally choose a reduced-size keyboard (DS6.0 or DS5.5).
2. **Open a score.** Pick a built-in excerpt or open a MusicXML (`.xml`, `.mxl`) or MIDI file. It renders and can be played back.
3. **X-ray.** A skeleton hand shows the stretch over a keyboard. Chords that are too wide are marked red (unreachable) or amber (reachable only with strain), and a list names each problem bar.
4. **Stitch.** One button rewrites the problem chords. Each change has a one-line reason and can be undone alone. The moves, in order: hand off to the other hand, drop a doubled octave, roll, octave shift, omit (never the melody, the bass, the third or the seventh).
5. **Compare and export.** Play the original and the rewrite back to back. Download MusicXML or MIDI, or print.

Only simultaneous notes within one hand are checked. Leaps between chords and fast passages are not.

## Run and test

Needs Node 20 or later.

```
npm install
npm run dev          # Vite dev server
npm run build        # type-check and build to dist/
npm run preview      # serve dist/
npm run test:run     # all tests, single pass (npm test for watch mode)
```

Tests use Vitest. The rewrite engine's seven correctness properties (reach, melody and bass preservation, pitch classes, no-op on fitting scores, monotonicity, idempotence, duration invariance) are property-based tests with fast-check. `src/score/samples.test.ts` compares each sample with a reference MIDI.

## Where the hand-span numbers come from

All thresholds come from one study: R. Boyle, R. Boyle & E. Booker, "Pianist hand spans: gender and ethnic differences and implications for piano playing", Proceedings of the 12th Australasian Piano Pedagogy Conference, Melbourne, 2015 ([PDF](https://paskpiano.org/wp-content/uploads/2023/10/Boyle-Boyle-Booker-_APPCA-2015_Dec-2015.pdf)). The notes with the values and where each was read are in [`docs/research/hand-span.md`](docs/research/hand-span.md). Examples: a 1-5 span of 17.0 cm just reaches an octave, 19.3 cm a ninth, 21.6 cm a tenth; the octave is 16.5 cm on a conventional keyboard, 15.2 cm on a DS6.0 and 14.1 cm on a DS5.5. The app shows this source wherever it quotes a number.

## Licenses

- Code: MIT, see [`LICENSE`](LICENSE).
- Sample scores in `public/samples/` are excerpts transcribed from [Mutopia Project](https://www.mutopiaproject.org/) LilyPond sources (kept in `docs/sources/`, with the reference MIDI files):

  | Piece | Mutopia ID | License |
  |---|---|---|
  | Chopin, Prelude in D-flat major, Op. 28 No. 15 ("Raindrop"), bars 1-12 | 471 | Public Domain |
  | Chopin, Prelude in C minor, Op. 28 No. 20 | 472 | Public Domain |
  | Brahms, Intermezzo in A major, Op. 118 No. 2, bars 1-16 | 535 | Public Domain |
  | Rachmaninoff, Prelude in C-sharp minor, Op. 3 No. 2, bars 1-13 | 2033 | CC BY-SA 4.0 |

  The Rachmaninoff excerpt is an adaptation of a CC BY-SA 4.0 work and is shared under CC BY-SA 4.0, not MIT. Details: [`docs/sources/README.md`](docs/sources/README.md).
- Piano sounds in `public/samples/audio/salamander/`: Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0, the MP3 set Tone.js publishes, unchanged.

## How it was built with Kiro

- `.kiro/steering/` holds four steering files (product, structure, tech, and the reach and engine rules) that Kiro loads into its runs. `.kiro/specs/score-xray/` holds the requirements, design and task list. `.kiro/settings/mcp.json` configures the Playwright MCP server used to check the UI in a browser.
- `kiro-runs/` has the prompt (`*.prompt.md`) and the event log (`*.jsonl`, with `*.err`) of each Kiro CLI run, numbered in order: steering, spec, reach calibration, a property-test fix, samples and their verification, the data layer, the UI, and the browser check.
- `.kiro/hooks/sample-check-on-save.json` runs `src/score/samples.test.ts` whenever a file in `public/samples/` is saved, so a wrong transcription fails at once. It exists because two hand-written samples had a left hand a beat early and a pickup written as a full bar.
- `powers/musicxml-checks/` is a Kiro power that packages those lessons: two skills (`writing-musicxml`, `checking-a-transcription`) and an MCP server with the tools `compare_musicxml_to_midi`, `check_measure_timing` and `chord_reach`. Install it with `kiro-cli powers install ./powers/musicxml-checks`; see [`powers/musicxml-checks/README.md`](powers/musicxml-checks/README.md). The output of running it on every sample is in [`docs/review/power-check.md`](docs/review/power-check.md).
