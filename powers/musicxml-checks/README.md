# musicxml-checks (Kiro power)

Tools and notes for writing MusicXML by hand and checking it. Built from what OsteoChord learned transcribing four piano excerpts.

| Part | What it is |
|---|---|
| `plugin.json`, `mcp.json` | Agent Plugins manifest and the stdio server entry (`node ${PLUGIN_ROOT}/server/musicxml-checks.mjs`) |
| `skills/writing-musicxml` | Backup/forward arithmetic, pickups, `&` escaping, ties, `<arpeggiate/>` |
| `skills/checking-a-transcription` | Order of checks against a reference MIDI |
| `server/` | The MCP server (Node, `@modelcontextprotocol/sdk`, no network access) |

## Tools

All paths must be absolute. The server reads only `.xml`, `.musicxml`, `.mid` and `.midi` files and opens no network connections.

- `compare_musicxml_to_midi(xmlPath, midiPath, bars, maxDifferences?)`: the onset and pitch comparison of `src/score/sampleCheck.ts` (ties once, doubled pitches collapsed, grace notes before their main note, tuplets within one MIDI tick). `bars` is the last measure number to compare. Single-part files only.
- `check_measure_timing(xmlPath)`: per measure and voice, where each voice ends and the cursor after each `<backup>`/`<forward>`. Flags negative positions, voices that do not fill the bar, bars that differ from the time signature, a first short bar not marked `implicit="yes"`, and unescaped `&`.
- `chord_reach(notes, spanCm, keyboard?)`: `comfortable`, `strain` or `unreachable` for one hand's chord, with the cm of span missing. Uses `src/reach/`; thresholds from Boyle, Boyle & Booker (2015). `notes` are MIDI numbers or names (`C4`, `F#3`, `Bb2`); `keyboard` is `conventional`, `DS6.0` or `DS5.5`.

## Install

From a clone of this repository:

```
kiro-cli powers install ./powers/musicxml-checks
```

This copies the folder to `~/.kiro/powers/installed/musicxml-checks`. In the Kiro IDE: Powers panel, Add Custom Power, Import power from a folder. From GitHub: Import power from a repository URL, pointing at the `powers/musicxml-checks` directory. The installed copy needs only `node` (20 or later); the server is one bundled file and needs no `npm install`.

Re-run the install command after any change; it replaces the installed copy ("Updated power").

## Build, run, test

The server code is in `server/src/`. `server/musicxml-checks.mjs` is a single-file bundle (esbuild) that includes the SDK, `@xmldom/xmldom`, `@tonejs/midi`, and the code imported from `src/score/sampleCheck.ts` and `src/reach/`. It is committed. Rebuild it after changing any of those, from the repository root:

```
npm run build:power
```

Run the server by hand (it waits for MCP messages on stdin):

```
node powers/musicxml-checks/server/musicxml-checks.mjs
```

Test (the tools, the MCP wiring in memory, and a build-and-start check of the bundle):

```
npx vitest run powers
```

Never write to stdout from server code: stdout carries the protocol. Use `console.error`.
