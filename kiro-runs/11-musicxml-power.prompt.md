Package what this project learned about writing and checking MusicXML into a Kiro power that other projects can install, then install it here and use it.

Format (Kiro docs, "Create powers"): a folder `powers/musicxml-checks/` with
- `plugin.json` (required: `$schema` "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json", kebab-case `name`, semver `version`, `description`, `author` {"name": "zzunkie"}, `keywords` for activation such as musicxml, sheet music, midi, notation),
- `mcp.json` (`$schema` "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json", `mcpServers`) pointing to a small stdio MCP server inside the power,
- `skills/<name>/SKILL.md` with `name` and `description` frontmatter.

1. The MCP server (Node, the official @modelcontextprotocol/sdk, no network access) exposes tools built on the code in src/score/ and src/reach/:
   - `compare_musicxml_to_midi(xmlPath, midiPath, bars)`: the same onset and pitch comparison as src/score/sampleCheck.ts, returning the first differences.
   - `check_measure_timing(xmlPath)`: for every measure and voice, the duration after each `<backup>`/`<forward>`, flagging negative positions, voices that do not fill the bar, and pickup bars not marked implicit.
   - `chord_reach(notes, spanCm, keyboard)`: the reach status and missing distance for a chord, from src/reach/.
   Keep the server's code in the power folder; import from src/ only through a small build step if needed, and document how to run it.
2. Skills: `writing-musicxml` (the mistakes this project actually hit: backup/forward arithmetic across voices, `\partial` pickups as implicit measures, unescaped `&` in credits, ties counted once, where `<arpeggiate/>` goes) and `checking-a-transcription` (use the tools above against a reference MIDI before trusting a hand-written excerpt).
3. Install the power into this workspace from its local folder with Kiro CLI, confirm Kiro lists it and its MCP tools, and use the tools once on each file in public/samples/. Save the tool output to docs/review/power-check.md.
4. Add tests for the server's three tools, run the full suite, and report anything that did not work, including any part of installing a local power from the CLI that the docs do not cover.

Another run is changing src/engine/ in a separate checkout at the same time; do not edit src/engine/. If installing the power needs a step the agent is not allowed to do (for example writing Kiro's own settings), stop at that step and print the exact command for a person to run, then continue with the rest.

Finally, add the files the public repository needs: a LICENSE file (MIT, copyright "2026 zzunkie") at the root, and a README.md that explains what OsteoChord does, how to run and test it, where the hand-span numbers come from, the licenses of the sample pieces and piano sounds (from docs/sources/README.md; the Rachmaninoff excerpt stays CC BY-SA 4.0), and how the project was built with Kiro (the .kiro folder, kiro-runs/, the hook, the power). Keep the README factual and short.
