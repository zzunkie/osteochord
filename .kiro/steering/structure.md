---
inclusion: always
---

# OsteoChord — folder structure

```
osteochord/
├── docs/
│   ├── product-brief.md
│   └── research/
│       └── hand-span.md          # source of all numeric thresholds
├── public/
│   └── samples/                  # built-in MusicXML excerpts (public domain)
├── src/
│   ├── reach/                    # reach model — pure TS, no UI dependency
│   │   ├── geometry.ts           # keyboard geometry and span-to-interval mapping
│   │   ├── reachModel.ts         # per-hand reach limits (just-reachable, comfortable)
│   │   └── reachModel.test.ts
│   ├── engine/                   # rewrite engine — pure TS, no UI dependency
│   │   ├── rewriter.ts           # chord rewrite logic (hand-off, drop, roll, octave, omit)
│   │   ├── rewriter.test.ts      # property-based and example tests
│   │   └── types.ts              # shared data types (Chord, Note, RewriteResult, …)
│   ├── score/                    # score I/O
│   │   ├── musicXmlParser.ts     # wraps OSMD for score ingestion
│   │   ├── midiParser.ts         # MIDI file ingestion
│   │   └── exporter.ts           # MusicXML and MIDI export
│   ├── audio/
│   │   └── player.ts             # Web Audio playback with piano samples
│   ├── components/               # React UI components
│   │   ├── HandInput.tsx         # span entry and keyboard-size selector
│   │   ├── ScoreViewer.tsx       # OSMD wrapper
│   │   ├── SkeletonHand.tsx      # SVG/WebGL animated skeleton hand
│   │   ├── ProblemList.tsx       # text list of problem bars
│   │   └── StitchOverlay.tsx     # stitch annotations on the score
│   ├── views/                    # page-level React views
│   │   ├── MeasureView.tsx
│   │   ├── ScoreView.tsx
│   │   ├── XrayView.tsx
│   │   └── ExportView.tsx
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── vite.config.ts
├── tsconfig.json
└── package.json
```

## Key rules

- `src/reach/` and `src/engine/` must not import from React, OSMD, or any browser API. They are plain TypeScript modules testable in Node with Vitest.
- `src/score/` may use browser APIs (File, Blob) but must not import React components.
- UI components must not contain reach or rewrite logic; they call into `src/reach/` and `src/engine/` through plain function calls.
- Sample MusicXML files live in `public/samples/`; the app fetches them by path at runtime.
