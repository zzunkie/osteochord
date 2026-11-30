---
inclusion: always
---

# OsteoChord — folder structure

```
osteochord/
├── docs/
│   ├── product-brief.md
│   ├── research/
│   │   └── hand-span.md          # source of all numeric thresholds
│   └── sources/                  # Mutopia LilyPond + MIDI sources, credits (README.md)
├── public/
│   └── samples/                  # built-in MusicXML excerpts (Mutopia; Rachmaninoff CC BY-SA 4.0)
│       └── audio/salamander/     # piano sounds (Salamander Grand Piano, CC BY 3.0)
├── src/
│   ├── reach/                    # reach model — pure TS, no UI dependency
│   │   ├── geometry.ts           # keyboard geometry and key positions
│   │   ├── reachModel.ts         # reach limits, chord assessment, shortfall
│   │   └── reachModel.test.ts
│   ├── engine/                   # rewrite engine — pure TS, no UI dependency
│   │   ├── rewriter.ts           # chord rewrite logic (hand-off, drop, roll, octave, omit)
│   │   ├── resolve.ts            # rewrite → moments as played (handed-off notes moved)
│   │   ├── timing.ts             # bar lengths and absolute beats
│   │   ├── xray.ts               # statuses for the screen, undo, rewrite summary
│   │   ├── describe.ts           # note names, move reasons and short labels
│   │   ├── types.ts              # shared data types (Chord, Note, RewriteResult, …)
│   │   └── *.test.ts             # property-based and example tests
│   ├── score/                    # score I/O (browser DOM APIs, no React)
│   │   ├── musicXmlParser.ts     # MusicXML → Moments with DOMParser (OSMD only renders)
│   │   ├── musicXmlModel.ts      # shared MusicXML reader used by parser and exporter
│   │   ├── midiParser.ts         # MIDI file ingestion (@tonejs/midi)
│   │   ├── loadScore.ts          # file types, .mxl unpacking (fflate), title and key
│   │   ├── exporter.ts           # MusicXML (patches the original) and MIDI export
│   │   └── sampleCheck.ts        # sample-vs-reference-MIDI check used by tests
│   ├── audio/
│   │   ├── player.ts             # Tone.js playback with the Salamander samples
│   │   └── fakePlayer.ts         # silent player for tests
│   ├── components/               # React UI components (no reach or rewrite logic)
│   │   ├── HandInput.tsx         # span entry, how to measure, keyboard size
│   │   ├── ScorePicker.tsx       # built-in samples and file open
│   │   ├── ScoreViewer.tsx       # OSMD rendering, notehead colours, marks; piano roll for MIDI
│   │   ├── scoreLayout.ts        # chord boxes and hit testing
│   │   ├── SkeletonHand.tsx      # SVG skeleton hand over the keyboard
│   │   ├── handPose.ts           # pure bone layout for the hand
│   │   ├── ProblemList.tsx       # text list of problem bars
│   │   ├── StitchOverlay.tsx     # stitch marks on the score
│   │   ├── ChangeList.tsx        # list of changes with reasons and undo
│   │   ├── ExportControls.tsx    # download MusicXML / MIDI, print
│   │   └── SourcesDialog.tsx     # credits: study, scores, piano sounds
│   ├── views/                    # the one screen and its state
│   │   ├── XrayView.tsx          # layout: left panel, score + hand, right panel
│   │   ├── appState.ts           # reducer (pure)
│   │   ├── useScoreLoader.ts     # fetch samples, read files
│   │   ├── usePlayback.ts        # original / stitched / both playback
│   │   └── samples.ts            # list of built-in samples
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
