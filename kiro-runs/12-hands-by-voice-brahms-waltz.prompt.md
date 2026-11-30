The voicing reviewer (docs/review/voicing-review.md) found that the Raindrop sample's "too wide" right-hand chords in bars 3, 4, 7 and 8 are not right-hand chords: in the LilyPond source the left-hand voice writes C4, G♭4 and D♭4–A♭4 on the upper staff with `\csrh`. The app assigns hands by the staff a note is printed on, so it reports chords nobody plays. Real MusicXML files exported from notation programs do this all the time, and the Rachmaninoff source has 92 cross-staff changes. Please fix the cause and choose a default piece whose problem chords are real.

1. Hands by voice, not by printed staff.
   - In MusicXML a cross-staff note keeps its voice and has a different `<staff>`. Assign each note to the hand of its voice's home staff (the staff on which that voice has most of its notes in the part, or the staff where the voice starts if that is clearer), and keep the printed staff for rendering and export.
   - Make sure the samples encode this correctly: in chopin-op28-no15.xml the `\csrh` notes must be in a left-hand voice while printed on staff 1; check the Rachmaninoff and Brahms Op. 118 No. 2 samples against their sources the same way. The sample check against the reference MIDI compares per printed staff, so it should keep passing.
   - MIDI files have no voices; keep the current per-track rule for MIDI and say so in the app where a MIDI file is opened.
   - Add tests: a cross-staff left-hand note does not form a chord with the right hand; the four samples' hand assignment matches the sources.

2. A default piece with real out-of-reach chords. Brahms's Waltz in A-flat, Op. 39 No. 15 (Mutopia id 794, Public Domain, edition R. Joseffy, typeset by Brian D. Rude), source in docs/sources/brahms-op39-no15.ly with reference MIDI docs/sources/brahms-op39-no15.mid. Its source has no cross-staff notes. An analysis of the MIDI with src/reach/reachModel.ts found these left-hand chords too wide at 20.1 cm in bars 1 to 16: beat 3 of bars 5, 6, 13 and 14 (A♭2 E♭3 C4) and beat 3 of bars 7 and 15 (G2 F3 B3).
   - Transcribe bars 1 to 16 into public/samples/brahms-op39-no15.xml, checked against the reference MIDI with the sample check, and add it to the sample tests, docs/sources/README.md and the Sources dialog.
   - Make it the default sample at 20.1 cm. Keep Raindrop and the others as samples.
   - Confirm the chord list above with the app's own assessment after the hand fix; report the counts for every sample at 18.0, 20.1 and 22.6 cm.

3. In src/views/XrayView.tsx pass `parsed.timing` to `rewriteScore`, as the last run noted (without it, held notes are misplaced in 3/4 pieces).

4. Regenerate the change report (`npm run report`, including the new sample and 22.6 cm), run the voicing-reviewer agent on it (`kiro-cli chat --agent voicing-reviewer ...`), save the review to docs/review/voicing-review.md (keep the earlier rounds as voicing-review-round-N.md), fix what it rejects at the cause, and repeat until it rejects nothing or three rounds have passed.

5. README.md: the engine has 13 correctness properties in design.md (update the sentence that says seven); kiro-runs/ in the repository holds the prompt files only, not the event logs; the samples were transcribed by Kiro, not by hand; mention the voicing-reviewer agent and the Playwright MCP check.

Run the full test suite after each step and `npm run build` at the end. Follow the browser rule in .kiro/steering/tech.md. Commit nothing. Report what changed, the final counts, and what is left.
