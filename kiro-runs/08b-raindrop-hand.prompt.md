Review of run 08 found that the default state does not show the problem the app is about, and that the skeleton hand is too small to carry the screen. Please fix both.

1. A better sample and default. With the reach model, the three current samples have almost no chords out of reach for an average hand: at 20.1 cm (the study's average for women) only Brahms bars 2 and 10 are too wide, and at 18.0 cm Rachmaninoff has none. Chopin's Prelude Op. 28 No. 15 ("Raindrop"), one of the pieces adult learners most want to play, has right-hand tenths in its opening. An analysis of its reference MIDI with src/reach/reachModel.ts found these chords too wide at 20.1 cm in bars 1 to 12: right hand bar 3 beats 1 and 4, bar 4 beats 1 and 4, bar 7 beats 1 and 4, bar 8 beat 1, and left hand bar 9 beat 4.
   - Transcribe bars 1 to 12 into public/samples/chopin-op28-no15.xml from the LilyPond source in docs/sources/chopin-op28-no15/ (sec1.ly holds section 1; the other files are includes). Check it against docs/sources/chopin-op28-no15.mid with the sample check, the same way as the other samples, including the grace notes and the 7-note tuplet in bar 4. Add it to the sample tests and to docs/sources/README.md (Mutopia id 471, Public Domain, typeset by Magnus Lewis-Smith from the Peters edition).
   - Make it the default sample, and make the default span 20.1 cm. Next to the span input, add two presets, "Average woman, 20.1 cm" and "Average man, 22.6 cm", citing Boyle, Boyle & Booker 2015 (docs/research/hand-span.md). Keep the other samples.
   - Confirm the chord list above with the app's own assessment. If it differs, say where and why.
   - Update task 22 and the integration tests to use facts that are really in the files.

2. The skeleton hand is the hero and must read at a glance.
   - Draw the keyboard and the hand at the same scale, so that a centimetre on the hand is a centimetre on the keys; zoom the keyboard to about two octaves around the selected chord instead of showing the whole range, so both are large. The visitor should see the real gap.
   - Make the hand anatomically legible from above: the ends of the radius and ulna, a compact carpal block, five metacarpals, two phalanges for the thumb and three for each finger, with small joint circles, in cool off-white with a soft glow. The whole hand must be visible, never clipped by the panel.
   - Fingertips rest on the chord's keys. Under strain the bones tint amber and the web between thumb and little finger pulls tight. When the chord is too wide, the reaching finger stops at the hand's limit, a red dashed line runs from that fingertip to the key it cannot reach with the distance ("2.6 cm short"), and fine cracks appear on the stretched metacarpals. After stitching, the same chord shows the relaxed hand.
   - Give the hand panel enough height (about 40 percent of the centre column at 1280x800) and compress the score header (title, Stitch, playback and status) so the score keeps at least two systems visible.

3. Layout and lists.
   - At 1280x800 the page currently scrolls vertically (document height 977 px). Fit the app to the viewport; the side panels may scroll inside themselves.
   - In the problem list, show the chords that are too wide first, under a heading with their count; group the strained ones below under a collapsed "Reachable with strain (n)" section, so a long list of amber items does not bury the red ones.

Run the tests after each step and `npm run build` at the end. Follow the browser rule in .kiro/steering/tech.md (port 5174 for the dev server). Report what you changed and anything you could not do.
