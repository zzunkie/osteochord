---
inclusion: always
---

# OsteoChord — folder structure

```
osteochord/
├── .kiro/
│   ├── steering/                 # these four steering files
│   ├── specs/score-xray/         # requirements, design, tasks
│   ├── agents/voicing-reviewer.json   # read-only agent that reviews the engine's changes as a teacher
│   ├── hooks/sample-check-on-save.json # runs the sample check when a file in public/samples/ is saved
│   └── settings/mcp.json         # Playwright MCP server (headless, isolated) for browser checks
├── .github/workflows/pages.yml   # test, build and deploy to GitHub Pages
├── docs/
│   ├── product-brief.md
│   ├── research/
│   │   └── hand-span.md          # source of all numeric thresholds
│   ├── sources/                  # Mutopia LilyPond + MIDI sources, credits (README.md)
│   │   └── holdout/              # 20 more Mutopia pieces (MIDI + LilyPond) the engine was not built around (README.md lists them)
│   ├── review/                   # change report, holdout report and review, voicing reviews, power check, long property run
│   └── screenshots/              # desktop, tablet, phone, after-stitch, hand-off (Playwright MCP)
├── kiro-runs/                    # prompt and result of each Kiro CLI run (README.md has the table)
├── powers/musicxml-checks/       # Kiro power: two skills and an MCP server for MusicXML checks
├── public/
│   └── samples/                  # five MusicXML excerpts transcribed from Mutopia (Rachmaninoff CC BY-SA 4.0)
│       └── audio/salamander/     # piano sounds (Salamander Grand Piano, CC BY 3.0)
├── scripts/change-report.ts      # npm run report → docs/review/change-report.md (or the holdout report, with --midi)
├── src/
│   ├── reach/                    # reach model — pure TS, no UI dependency
│   │   ├── geometry.ts           # keyboard geometry and key positions
│   │   ├── reachModel.ts         # reach limits, edge of reach, chord assessment, shortfall, formatCm
│   │   └── *.test.ts
│   ├── engine/                   # rewrite engine — pure TS, no UI dependency
│   │   ├── rewriter.ts           # chord rewrite (hand off, release held note, drop doubled octave, roll, octave shift, omit, lowest note early)
│   │   ├── resolve.ts            # rewrite → moments as played (handed-off notes moved)
│   │   ├── performance.ts        # when each note sounds: rolls, early lowest notes, released notes
│   │   ├── timing.ts             # bar lengths, absolute beats, notes still held
│   │   ├── xray.ts               # statuses for the screen, undo, rewrite summary
│   │   ├── describe.ts           # note names (♭, ♯), move reasons and short labels, bar names ("pickup")
│   │   ├── handView.ts           # what the hand panel shows for one hand at one beat: struck and held notes, hand-offs, caption
│   │   ├── types.ts              # shared data types (Chord, Note, RewriteResult, …)
│   │   └── *.test.ts             # property-based and example tests
│   ├── score/                    # score I/O (browser DOM APIs, no React)
│   │   ├── musicXmlParser.ts     # MusicXML → Moments with DOMParser (OSMD only renders)
│   │   ├── musicXmlModel.ts      # shared MusicXML reader (voices, home staves) used by parser and exporter
│   │   ├── midiParser.ts         # MIDI file ingestion (@tonejs/midi)
│   │   ├── loadScore.ts          # file types, .mxl unpacking (fflate), title and key
│   │   ├── exporter.ts           # MusicXML (patches the original) and MIDI export
│   │   └── sampleCheck.ts        # sample-vs-reference-MIDI check used by tests and the power
│   ├── audio/
│   │   ├── player.ts             # Tone.js playback with the Salamander samples
│   │   └── fakePlayer.ts         # silent player for tests
│   ├── components/               # React UI components (no reach or rewrite logic)
│   │   ├── HandInput.tsx         # span entry, presets, how to measure, keyboard size
│   │   ├── ScorePicker.tsx       # built-in samples and file open
│   │   ├── OpenFileButton.tsx    # "Open MusicXML or MIDI", in the score list and by the title
│   │   ├── ScoreViewer.tsx       # OSMD rendering, notehead colours, marks, scrolling; piano roll for MIDI
│   │   ├── scoreLayout.ts        # chord boxes and hit testing
│   │   ├── SkeletonHand.tsx      # SVG skeleton hand over the keyboard
│   │   ├── handPose.ts           # pure bone layout for the hand
│   │   ├── ProblemList.tsx       # text list of problem bars
│   │   ├── StitchOverlay.tsx     # stitch marks on the score
│   │   ├── ChangeList.tsx        # list of changes with reasons and undo
│   │   ├── ExportControls.tsx    # download MusicXML / MIDI, print (score toolbar)
│   │   └── SourcesDialog.tsx     # credits: study, scores, piano sounds
│   ├── views/                    # the one screen and its state
│   │   ├── XrayView.tsx          # layout: left panel, score + hand, right panel
│   │   ├── appState.ts           # reducer (pure): selection and the hand shown at it
│   │   ├── useScoreLoader.ts     # fetch samples, read files
│   │   ├── usePlayback.ts        # original / stitched / both playback
│   │   ├── version.ts            # 'original' | 'stitched'
│   │   └── samples.ts            # list of built-in samples
│   ├── testRuns.ts               # property run counts (FC_RUNS)
│   ├── styles.css
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── vite.config.ts
├── tsconfig.json
└── package.json
```

The main flow is one screen with no routing.

## Key rules

- `src/reach/` and `src/engine/` must not import from React, OSMD, or any browser API. They are plain TypeScript modules testable in Node with Vitest.
- `src/score/` may use browser APIs (DOMParser, File, Blob) but must not import React components. It reads MusicXML itself; OSMD is used only for rendering, in `ScoreViewer`.
- UI components must not contain reach or rewrite logic; they call into `src/reach/` and `src/engine/` through plain function calls.
- Sample MusicXML files live in `public/samples/`; the app fetches them by path at runtime.
