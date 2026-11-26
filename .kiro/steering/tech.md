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
| Music notation | OpenSheetMusicDisplay (OSMD) |
| MIDI parsing | a small, well-known library (e.g. `midi-parser-js` or `@tonejs/midi`) |
| Audio | Web Audio API + a free piano sample set |
| Skeleton hand | SVG or WebGL — choose what gives the best result |
| Testing | Vitest + fast-check |
| Deployment | Static site; no server, no accounts |

## Hard constraints

- Scores never leave the browser. No network calls with user data.
- No server-side code. Everything runs in the client.
- No external authentication or analytics that phone home with score content.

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
npm run test:run  # single-pass (CI)
```

Property-based tests use fast-check. Run them the same way — no separate command.

## Running the app

```
npm run dev    # Vite dev server
npm run build  # production build to dist/
npm run preview # serve dist/ locally
```
