# Kiro runs

Each Kiro CLI run of this project, in order. For a run `NN-name` there are two files:

- `NN-name.prompt.md`: the prompt the run was given.
- `NN-name.result.md`: the run's final message, copied unchanged from the `runFinished` event of its stream-json log, with the model, the time and the credits used (from the log's `metadata` event).

The stream-json logs themselves (`NN-name.jsonl`, with `NN-name.err`) are not committed.

| Run | Model | Asked to do | Credits |
|---|---|---|---|
| 01 | auto | Write the four steering files from the product brief and the hand-span research notes | 11.8 |
| 02 | auto | Create the score-xray spec: requirements, design and tasks | 8.3 |
| 03 | auto | Fix the reach calibration: measure chords centre to centre and use the study's 17.0 / 19.3 / 21.6 cm thresholds instead of the flat white-key table, and update the spec | 7.5 |
| 04 | auto | Fix an intermittent failure of the melody-preservation property | 1.2 |
| 05 | auto | Task 2: transcribe the sample excerpts from the Mutopia LilyPond sources (stopped when the plan's credits ran out) | 23.0 |
| 06 | claude-haiku-5.5 | Add the sample-vs-MIDI test, fix the two samples run 05 wrote, transcribe the Brahms Op. 118 No. 2 sample, add the on-save hook | 10.4 |
| 07 | claude-sonnet-5.5 | Tasks 3-9: types, property tests, MusicXML and MIDI parsers, exporter, player | 75.1 |
| 08 | claude-opus-5.5 | Tasks 10-21: the UI, views and app wiring, then the build | 112.5 |
| 08b | claude-opus-5.5 | A sample and default that show chords out of reach (Raindrop), and a larger skeleton hand | 73.0 |
| 09 | claude-sonnet-5.5 | Check the app in a browser with the Playwright MCP server at desktop, tablet and phone sizes, fix what is found | 29.0 |
| 09a | claude-sonnet-5.5 | The first attempt at run 09; it stopped because writing `.kiro/settings/mcp.json` was denied (no prompt file kept) | 0.6 |
| 10 | claude-opus-5.5 | Add the change report and the voicing-reviewer agent, and run the review | 62.0 |
| 11 | claude-sonnet-5.5 | Package the MusicXML lessons as the musicxml-checks power, install it and use it on the samples | 19.9 |
| 12 | claude-opus-5.5 | Assign hands by voice instead of printed staff, add the Brahms Waltz Op. 39 No. 15 as the default, review rounds 3 and 4 | 107.9 |
| 13 | claude-sonnet-5.5 | Engine fixes from review round 4, the early-note caption, and the GitHub Pages build and workflow | 22.2 |
| 14 | claude-sonnet-5.5 | Remaining spec tasks 22.1, 23 and 24 | 4.1 |
| 15 | claude-haiku-5.5 | Retake the four screenshots with the Playwright MCP browser | 0.2 |
| 16 | claude-sonnet-5.5 | Reach and playback fixes: comfortable limit, 0.25 cm edge of reach, held notes and the release to the pedal, rolls and early notes in playback and MIDI, long property runs (stopped at the monthly usage limit) | 76.0 |
| 16b | claude-sonnet-5.5 | Resume run 16 and fix the Property 10 failure it left | 58.9 |
| 17 | claude-opus-5.5 | Screen fixes (panel heading, one summary, save controls in sight, Open by the title, span line, score scrolling, ♭ and ♯), docs in line with the app, this table, new screenshots | 15.2 (retry; the first attempt's log was overwritten) |
| 18 | claude-sonnet-5.5 | Voicing-reviewer permissions (why the shell was blocked), a prompt in line with the engine, review rounds 6 and 7 and the fixes they led to (staccato marks, drop then release), and a holdout check on 20 Mutopia pieces | 118.6 |
| 19 | claude-opus-5.5 | Make the two teacher rules permanent (no melody released to the pedal, no lowest note early onto the previous chord), change the engine to follow them, review rounds 8 and 9, and the holdout measurement again | 137.1 |
| 20 | claude-sonnet-5.5 | Fix the two faults the holdout check found in the teacher-rule moves (octave-shift ceiling under a held melody, letting go of as few held notes as needed), review round 10, holdout measured again | 107.7 |
| 21 | claude-haiku-5.5 | Bring the docs in line with the current results (holdout numbers from run 20, 54 properties, Rachmaninoff counts) and review round 11 with `--v3`, so the reviewer runs `npm run report` itself | 1.9 (this log only; the voicing-reviewer run it started is not in it) |
| 22 | claude-sonnet-5.5 | Show hand-offs in the skeleton-hand panel (the hand that takes the notes, held notes on the other hand, same beat when switching hands, "pickup" for bar 0), and a new hand-off screenshot | 39.3 |
