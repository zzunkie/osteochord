# Power check: musicxml-checks on public/samples/

Date: 2026-12-01. Power installed with `kiro-cli powers install ./powers/musicxml-checks` (Kiro CLI 3.7.1). Rerun on all five samples after the Rachmaninoff sample gained its staccato marks (the only sample file that changed since the last check).

## What was run

- Tools offered by the installed power (from `tools/list`): `compare_musicxml_to_midi`, `check_measure_timing`, `chord_reach`.
- Each of the five files in `public/samples/` was checked with `check_measure_timing` and `compare_musicxml_to_midi` (reference MIDI from `docs/sources/`, first `bars` measures as in `src/score/samples.test.ts`), and one chord from each was checked with `chord_reach` at a 20.1 cm span (the mean female 1-5 span in Boyle, Boyle & Booker, 2015) on the conventional keyboard.
- The Kiro agent made the calls through the installed power's tools (the plugin's tool ids in its resource catalogue). The text below was captured again by connecting to the installed server (`~/.kiro/powers/installed/musicxml-checks/server/musicxml-checks.mjs`) over stdio with the MCP SDK, so that long outputs are not retyped. The agent's calls returned the same text.
- Result: every sample has no timing problem and every comparison reports `MATCH` (Brahms Op. 39 No. 15 251 notes, Brahms Op. 118 No. 2 242, Chopin Op. 28 No. 15 180, Chopin Op. 28 No. 20 286, Rachmaninoff 442). The staccato marks added to the Rachmaninoff sample change no onset or pitch.
- `chord_reach` chords are the widest chord one hand plays by itself in each sample, with the hand taken from the voice as the app does (`src/score/musicXmlModel.ts`), found by listing every chord of two or more notes. They are examples for the tool, not a reach analysis of the piece.

## brahms-op118-no2.xml

### check_measure_timing

```
OK: 17 measures in 1 part(s)
Per measure (quarter notes; "after" = cursor position after each move):
  P1 m0 (implicit): length 1/3; v1 ends 1, v2 ends 1, v3 ends 1, v4 ends 1; backup 1 -> 0; backup 1 -> 0; forward 1 -> 1; backup 1 -> 0
  P1 m1: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 3; backup 3 -> 0; forward 1 -> 2
  P1 m2: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; forward 2 -> 2; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 3; backup 3 -> 0
  P1 m3: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 3; backup 3 -> 0
  P1 m4: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; forward 1 -> 1; forward 0.75 -> 1.75; forward 0.25 -> 2; backup 3 -> 0; forward 1 -> 1; backup 3 -> 0
  P1 m5: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 3; backup 3 -> 0; forward 1 -> 2
  P1 m6: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; forward 2 -> 2; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 3; backup 3 -> 0
  P1 m7: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; forward 1 -> 3; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; backup 3 -> 0
  P1 m8: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; backup 3 -> 0; backup 3 -> 0
  P1 m9: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 3; backup 3 -> 0; forward 1 -> 2
  P1 m10: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; forward 2 -> 2; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 3; backup 3 -> 0
  P1 m11: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; forward 1 -> 3; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 3; backup 3 -> 0
  P1 m12: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; backup 3 -> 0; forward 1 -> 1; backup 3 -> 0
  P1 m13: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 3; backup 3 -> 0; forward 1 -> 2
  P1 m14: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; forward 3 -> 3; backup 3 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 3; backup 3 -> 0
  P1 m15: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; forward 1 -> 1; backup 3 -> 0; backup 3 -> 0
  P1 m16: length 3/3; v1 ends 3, v2 ends 3, v3 ends 3, v4 ends 3; backup 3 -> 0; forward 2 -> 2; backup 3 -> 0; backup 3 -> 0
```

### compare_musicxml_to_midi (bars = 16)

```
MATCH: measures up to number 16
XML notes 242, reference MIDI notes 242, grace notes matched 0
17 measures, 2 staves
```

### chord_reach: right hand, bar 2, beat 1 (the widest right-hand chord by itself)

Arguments: notes [66,81], spanCm 20.1

```
UNREACHABLE for a 20.1 cm span on the conventional keyboard
Notes (MIDI): 66, 81; width 20.036 cm key centre to key centre
Needs 20.45 cm to just reach, 22.836 cm to play comfortably
Missing 0.35 cm of span to reach it
Source: Boyle, Boyle & Booker (2015), Pianist hand spans, 12th Australasian Piano Pedagogy Conference
```

## brahms-op39-no15.xml

### check_measure_timing

```
OK: 16 measures in 1 part(s)
Per measure (quarter notes; "after" = cursor position after each move):
  P1 m1: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
  P1 m2: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
  P1 m3: length 3/3; v1 ends 3, v2 ends 3, v5 ends 3; backup 3 -> 0; backup 3 -> 0
  P1 m4: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
  P1 m5: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
  P1 m6: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
  P1 m7: length 3/3; v1 ends 3, v2 ends 3, v5 ends 3; backup 3 -> 0; backup 3 -> 0
  P1 m8: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
  P1 m9: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
  P1 m10: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
  P1 m11: length 3/3; v1 ends 3, v2 ends 3, v5 ends 3; backup 3 -> 0; backup 3 -> 0
  P1 m12: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
  P1 m13: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
  P1 m14: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
  P1 m15: length 3/3; v1 ends 3, v2 ends 3, v5 ends 3; backup 3 -> 0; backup 3 -> 0
  P1 m16: length 3/3; v1 ends 3, v5 ends 3; backup 3 -> 0
```

### compare_musicxml_to_midi (bars = 16)

```
MATCH: measures up to number 16
XML notes 251, reference MIDI notes 251, grace notes matched 0
16 measures, 2 staves
```

### chord_reach: left hand, bar 5, beat 3 (the widest chord)

Arguments: notes [44,51,60], spanCm 20.1

```
UNREACHABLE for a 20.1 cm span on the conventional keyboard
Notes (MIDI): 44, 51, 60; width 22.393 cm key centre to key centre
Needs 22.75 cm to just reach, 25.193 cm to play comfortably
Missing 2.65 cm of span to reach it
Source: Boyle, Boyle & Booker (2015), Pianist hand spans, 12th Australasian Piano Pedagogy Conference
```

## chopin-op28-no15.xml

### check_measure_timing

```
OK: 12 measures in 1 part(s)
Per measure (quarter notes; "after" = cursor position after each move):
  P1 m1: length 4/4; v1 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; forward 0.5 -> 1.5; backup 4 -> 0; forward 1 -> 1; forward 1 -> 4
  P1 m2: length 4/4; v1 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; forward 0.5 -> 0.5; backup 4 -> 0; forward 1 -> 4
  P1 m3: length 4/4; v1 ends 4, v5 ends 4, v6 ends 4, v7 ends 4, v8 ends 4; backup 4 -> 0; forward 0.5 -> 1.5; backup 4 -> 0; forward 1 -> 4; backup 4 -> 0; forward 0.5 -> 0.5; forward 1 -> 2.5; forward 0.5 -> 4; backup 4 -> 0
  P1 m4: length 4/4; v1 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; forward 2 -> 4
  P1 m5: length 4/4; v1 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; forward 0.5 -> 1.5; backup 4 -> 0; forward 1 -> 1
  P1 m6: length 4/4; v1 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; forward 0.5 -> 0.5; backup 4 -> 0; forward 1 -> 4
  P1 m7: length 4/4; v1 ends 4, v5 ends 4, v6 ends 4, v7 ends 4, v8 ends 4; backup 4 -> 0; forward 0.5 -> 1.5; backup 4 -> 0; forward 1 -> 4; backup 4 -> 0; forward 0.5 -> 0.5; forward 1 -> 2.5; forward 0.5 -> 4; backup 4 -> 0
  P1 m8: length 4/4; v1 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; forward 2 -> 4
  P1 m9: length 4/4; v1 ends 4, v5 ends 4; backup 4 -> 0
  P1 m10: length 4/4; v1 ends 4, v5 ends 4; backup 4 -> 0
  P1 m11: length 4/4; v1 ends 4, v5 ends 4; backup 4 -> 0
  P1 m12: length 4/4; v1 ends 4, v5 ends 4; backup 4 -> 0
```

### compare_musicxml_to_midi (bars = 12)

```
MATCH: measures up to number 12
XML notes 180, reference MIDI notes 180, grace notes matched 4
12 measures, 2 staves
```

### chord_reach: left hand, bar 9, beat 4 (the widest chord)

Arguments: notes [49,59,65], spanCm 20.1

```
UNREACHABLE for a 20.1 cm span on the conventional keyboard
Notes (MIDI): 49, 59, 65; width 22.393 cm key centre to key centre
Needs 22.75 cm to just reach, 25.193 cm to play comfortably
Missing 2.65 cm of span to reach it
Source: Boyle, Boyle & Booker (2015), Pianist hand spans, 12th Australasian Piano Pedagogy Conference
```

## chopin-op28-no20.xml

### check_measure_timing

```
OK: 13 measures in 1 part(s)
Per measure (quarter notes; "after" = cursor position after each move):
  P1 m1: length 4/4; v1 ends 4, v2 ends 4, v3 ends 4, v5 ends 4; forward 1 -> 3; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0
  P1 m2: length 4/4; v1 ends 4, v2 ends 4, v3 ends 4, v5 ends 4; forward 1 -> 3; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0
  P1 m3: length 4/4; v1 ends 4, v2 ends 4, v3 ends 4, v5 ends 4; forward 1 -> 3; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0
  P1 m4: length 4/4; v1 ends 4, v2 ends 4, v3 ends 4, v5 ends 4; forward 1 -> 3; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0
  P1 m5: length 4/4; v1 ends 4, v2 ends 4, v3 ends 4, v5 ends 4; forward 1 -> 3; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0
  P1 m6: length 4/4; v1 ends 4, v5 ends 4; backup 4 -> 0
  P1 m7: length 4/4; v1 ends 4, v2 ends 4, v3 ends 4, v5 ends 4; forward 1 -> 3; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0
  P1 m8: length 4/4; v1 ends 4, v2 ends 4, v3 ends 4, v5 ends 4; forward 1 -> 3; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0
  P1 m9: length 4/4; v1 ends 4, v2 ends 4, v3 ends 4, v5 ends 4; forward 1 -> 3; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0
  P1 m10: length 4/4; v1 ends 4, v5 ends 4; backup 4 -> 0
  P1 m11: length 4/4; v1 ends 4, v2 ends 4, v3 ends 4, v5 ends 4; forward 1 -> 3; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0
  P1 m12: length 4/4; v1 ends 4, v2 ends 4, v3 ends 4, v5 ends 4; forward 1 -> 3; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0; forward 1 -> 1; forward 1 -> 2; forward 1 -> 4; backup 4 -> 0
  P1 m13: length 4/4; v1 ends 4, v5 ends 4; backup 4 -> 0
```

### compare_musicxml_to_midi (bars = 13)

```
MATCH: measures up to number 13
XML notes 286, reference MIDI notes 286, grace notes matched 0
13 measures, 2 staves
```

### chord_reach: right hand, bar 2, beat 3 (the widest chord)

Arguments: notes [49,51,55,60,63], spanCm 20.1

```
STRAIN for a 20.1 cm span on the conventional keyboard
Notes (MIDI): 49, 51, 55, 60, 63; width 18.857 cm key centre to key centre
Needs 19.3 cm to just reach, 21.657 cm to play comfortably
Reachable with strain; missing 2.357 cm of span to play it comfortably
Source: Boyle, Boyle & Booker (2015), Pianist hand spans, 12th Australasian Piano Pedagogy Conference
```

## rachmaninoff-op3-no2.xml

### check_measure_timing

```
OK: 13 measures in 1 part(s)
Per measure (quarter notes; "after" = cursor position after each move):
  P1 m1 (implicit): length 2/4; v1 ends 2, v5 ends 2; backup 2 -> 0
  P1 m2: length 4/4; v1 ends 4, v5 ends 4; backup 4 -> 0
  P1 m3: length 4/4; v1 ends 4, v2 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; backup 4 -> 0
  P1 m4: length 4/4; v1 ends 4, v2 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; backup 4 -> 0
  P1 m5: length 4/4; v1 ends 4, v2 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; backup 4 -> 0
  P1 m6: length 4/4; v1 ends 4, v2 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; backup 4 -> 0
  P1 m7: length 4/4; v1 ends 4, v2 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; backup 4 -> 0
  P1 m8: length 4/4; v1 ends 4, v2 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; backup 4 -> 0
  P1 m9: length 4/4; v1 ends 4, v2 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; backup 4 -> 0
  P1 m10: length 4/4; v1 ends 4, v2 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; backup 4 -> 0
  P1 m11: length 4/4; v1 ends 4, v2 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; backup 4 -> 0
  P1 m12: length 4/4; v1 ends 4, v2 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; backup 4 -> 0
  P1 m13: length 4/4; v1 ends 4, v2 ends 4, v5 ends 4, v6 ends 4; backup 4 -> 0; backup 4 -> 0; backup 4 -> 0; forward 2 -> 4
```

### compare_musicxml_to_midi (bars = 13)

```
MATCH: measures up to number 13
XML notes 442, reference MIDI notes 442, grace notes matched 0
13 measures, 2 staves
```

### chord_reach: left hand, bar 1, beat 1 (the widest chord)

Arguments: notes [33,45], spanCm 20.1

```
COMFORTABLE for a 20.1 cm span on the conventional keyboard
Notes (MIDI): 33, 45; width 16.5 cm key centre to key centre
Needs 17 cm to just reach, 19.3 cm to play comfortably
Source: Boyle, Boyle & Booker (2015), Pianist hand spans, 12th Australasian Piano Pedagogy Conference
```

## Install notes: what the docs do not cover

Docs read: "Create powers" and "Install powers" on kiro.dev, and the Agent Plugins specification (agent-plugins.org). Both manifests validate against the published 1.0.0 schemas.

- **CLI install.** The docs describe only the IDE route (Powers panel, Add Custom Power, Import power from a folder). The CLI command exists only in `kiro-cli powers --help`: `kiro-cli powers install <catalog name or local path>`, and `uninstall <name>`. It ran with no prompt and printed `Installed power "musicxml-checks"`. Running it again printed `Updated power`.
- **Where it goes.** The install is per user, not per workspace. The whole power folder is copied (including `server/src/` and its tests, about 1.7 MB) to `~/.kiro/powers/installed/musicxml-checks`, an empty `~/.kiro/powers/data/musicxml-checks` is created, and `~/.kiro/powers/installed.json` gets an entry. Nothing is written to the workspace's `.kiro/` or to `~/.kiro/settings/mcp.json`. The copy is not a symlink, so edits in `powers/` need a re-install. No step needed a person.
- **No way to list from the CLI.** There is no `powers list`. `kiro-cli mcp list` shows only the `playwright` server, and `kiro-cli mcp status --name musicxml-checks` (and `--name power-musicxml-checks-musicxml-checks`, the namespaced form the docs describe) answers "No MCP server named ... found in any agent". The docs say plugin servers are managed internally and stay out of `settings/mcp.json`, which matches, but they give no command to see them.
- **Listing and use in the agent session.** The agent session that did this work listed the plugin, its two skills and its three tools in its resource catalogue, loaded them, and ran all calls above successfully. That catalogue was already in place at the start of the session, before the install command ran, so it does not by itself show that the CLI install is what made the tools available.
- **A fresh CLI chat did not see the power.** Three one-shot runs of `kiro-cli chat --no-interactive --trust-tools=` in the workspace, after the install (one of them with the keywords musicxml, sheet music and MIDI in the prompt), reported no plugins, skills or musicxml tools, and answered from the repository's own files instead. Whether this is the non-interactive mode, the default agent, or keyword activation not firing is not stated in the docs. Not resolved here; confirm in the Kiro IDE Powers panel or an interactive `kiro-cli chat`.
- **Server path.** The docs' example launches the server with `npx`. For a bundled server the specification requires a bare `command` or one starting with `./`, and expands `${PLUGIN_ROOT}` in `args`, so `mcp.json` uses `node` with `${PLUGIN_ROOT}/server/musicxml-checks.mjs`. The server's working directory is the plugin root, so tools accept absolute file paths only.

**Later check (2026-11-30, 13:15 KST).** A fresh `kiro-cli chat --v3 --no-interactive --trust-workspace --model claude-haiku-5.5` session in this workspace, asked to list its MusicXML-related tools and skills without calling them, listed `plugin::musicxml-checks::skill::checking-a-transcription`, `plugin::musicxml-checks::skill::writing-musicxml` and the three `plugin::musicxml-checks::tool::musicxml-checks::*` tools. The earlier one-shot runs above used `--trust-tools=` (no tools trusted).
