---
inclusion: always
---

# OsteoChord — tech stack and conventions

## Stack

| Concern | Choice |
|---|---|
| Bundler | Vite |
| UI framework | React with TypeScript (`.tsx`) |
| Pure logic | TypeScript (`.ts`), no React dependency |
| Music notation | OpenSheetMusicDisplay (OSMD), for drawing only; the app reads MusicXML itself (`src/score/musicXmlModel.ts`) |
| MIDI parsing | `@tonejs/midi` |
| `.mxl` unpacking | `fflate` |
| Audio | Tone.js on Web Audio, with the Salamander Grand Piano samples in `public/samples/audio/salamander/` |
| Skeleton hand | SVG (`src/components/SkeletonHand.tsx`, bone layout in `handPose.ts`) |
| Testing | Vitest + fast-check (jsdom for components, `@xmldom/xmldom` for MusicXML in Node) |
| Deployment | Static site on GitHub Pages: `npm run build` uses the base path `/osteochord/`, `.github/workflows/pages.yml` tests, builds and deploys on push to `main` |

## TypeScript conventions

- Strict mode (`"strict": true` in tsconfig).
- Prefer `type` over `interface` for plain data shapes; use `interface` for objects with methods.
- No `any`; use `unknown` and narrow explicitly.
- Pure functions for all engine logic; no side effects in modules under `src/engine/` or `src/reach/`.

## Code style

- 2-space indent, single quotes, trailing commas (Prettier defaults).
- Named exports; avoid default exports except at React component files and `index.ts` re-export barrels.
- Keep React components under `src/components/` and `src/views/`; keep pure logic under `src/engine/` and `src/reach/`.

## Running the tests

```
npm test          # Vitest in watch mode
npm run test:run  # single pass (CI)
npm run test:long # engine and reach properties at 30,000 runs each
```

Property-based tests use fast-check and run with the same commands. The properties in `src/engine/` and `src/reach/` take their run count from `runs(n)` in `src/testRuns.ts`; the environment variable `FC_RUNS` replaces it, which is what `test:long` does. The last long run is recorded in `docs/review/long-property-run.md`.

Other checks:

```
npm run report      # docs/review/change-report.md: every change the engine makes in the samples at 15.0, 18.0, 20.1 and 22.6 cm
npm run report -- --midi docs/sources/holdout --out docs/review/holdout-report.md --spans 18.0,20.1   # the same for the holdout MIDI files
npm run build:power # rebuild the musicxml-checks power's server bundle
```

## Running the app

```
npm run dev     # Vite dev server
npm run build   # type-check and production build to dist/
npm run preview # serve dist/ locally at /osteochord/
```

## Checking the page in a browser

- The dev server runs on port 5174: `npm run dev -- --port 5174 --strictPort`.
- Use your own headless browser with a fresh temporary profile (`--user-data-dir` in a new temporary folder) on a debugging port you have checked is free. The Playwright MCP server in `.kiro/settings/mcp.json` starts one this way (`--headless --isolated`).
- Close the browser when you are done, and stop any dev server you started.
