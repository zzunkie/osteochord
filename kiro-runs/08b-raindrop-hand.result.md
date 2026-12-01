# Kiro run 08b-raindrop-hand: result

Prompt: `08b-raindrop-hand.prompt.md`  
Model: claude-opus-5.5  
Time: 2026-11-30 12:25 KST to 2026-11-30 12:45 KST  
Credits used: 73.0

This is the final message of the run, copied unchanged from the `runFinished` event of its stream-json log.

---

Now extend the sample check for grace notes and tuplet timing.
Now update task 22 in the spec, then run the full suite.
Add problem-group styles, then check types and screenshot.
I made all three changes. The full suite passes (344 tests in 20 files) and `npm run build` succeeds. It still warns, as before, that the OSMD chunk is over 500 kB. I checked the page in my own headless Chrome against the dev server on port 5174, then shut both down and deleted the temporary files.

**1. Raindrop sample and new default**
- **Transcription:** `public/samples/chopin-op28-no15.xml` holds bars 1–12 from `sec1.ly`. It includes the slashed grace E♭ in bar 4, the 7-in-2 run in bar 4 and the three grace notes in bar 11.
  - The left-hand notes the source writes on the upper staff (`\csrh`) are on staff 1, as printed. The reference MIDI also has them on its upper track.
  - I left out the note heads the source hides (`\ohh`), because another voice already plays those notes.
- **Sample check:** `sampleCheck.ts` needed two changes for this file, because the reference MIDI doesn't write either feature as the notation says.
  - The run's onsets in the MIDI are rounded to whole ticks, so onsets now match within about one tick.
  - The MIDI plays grace notes just before their main note, taking time from the note before. Each grace note in the XML must now match a MIDI note of the same pitch, in order, in the beat before its main note.
  - The other three samples still pass under the new rules. I also confirmed that a wrong grace pitch, a wrong run note or a missing grace note makes the check fail.
- **Other places:** the sample is in `samples.test.ts` (with specific grace-note and run tests), the parser tests, the exporter round-trip tests, `docs/sources/README.md` and the Sources dialog.
- **Defaults and presets:** Raindrop is now the default sample, and the default span is 20.1 cm. The presets "Average woman, 20.1 cm" and "Average man, 22.6 cm" sit under the span input with the Boyle, Boyle & Booker 2015 citation. The two values are defined once, in `reachModel.ts`.
- **Your chord list:** the app's own assessment at 20.1 cm gives exactly your eight chords, with no differences. Two details beyond your list:
  - No chord is in the "reachable with strain" band at 20.1 cm.
  - The default chord shown is bar 4, beat 1 (C4, A♭4, F5), which is 3.8 cm short.
  - At 22.6 cm, five chords are still too wide and three are a stretch.
  - Stitch fixes all eight by passing one note to the other hand, and the melody and bass are kept.
- **Task 22:** it is now done, in a new `src/score/sampleReach.test.ts`, and asserts only facts measured from the four files. `App.test.tsx` checks the new default on screen. I also corrected `design.md`: its descriptions of Chopin No. 20 and Brahms claimed tenths that aren't in the files.

**2. Skeleton hand**
- **Scale and zoom:** the hand and keys are drawn in the same centimetre units, with a 5 cm scale bar. The view fits every bone, the gap and at least two octaves, so the hand is never clipped. In the panel at 1280×800 this shows about 2.5 octaves; with a full hand on screen, the panel's height limits the zoom.
- **Anatomy:** short ends of the radius and ulna, eight carpals in a compact block, metacarpals that start at the right carpals, and joint circles, all in off-white with a cool glow.
- **Strain:** the bones turn amber and the line between thumb and little finger pulls straight.
- **Too wide:** the reaching finger stops at the hand's limit, and a red dashed line runs from that fingertip to the missed key with the label ("3.8 cm short"). Fine cracks show on the thumb's and little finger's metacarpals, which are tinted red.
- **After Stitch:** the same chord shows the relaxed off-white hand.
- **Panel layout:** the hand panel is 40% of the centre column (297 px of 743). The caption and the hand toggle moved to a column beside the drawing. The score header is down from 182 px to about 110 px, and two systems of the score stay visible.

**3. Layout and problem list**
- **Page height:** at 1280×800 the page height is now 800 px. The extra height came from the hidden file input, which was positioned relative to the page rather than the left panel. The panels now scroll inside themselves.
- **Problem list:** it starts with "Too wide (n)", where n counts chords. Below it, "Reachable with strain (n)" is a section that starts closed, and it opens if you pick one of those chords in the score. A bar with chords of both kinds now has one entry in each group, and I updated the list's property test to match.

**Not done or worth knowing**
- **Small offset in the gap line:** the dashed line runs from the limit to the key centre, but its label is the shortfall in span. The two differ by about 2% (for example, 3.8 cm against a drawn 3.9 cm).
- **Note names:** the caption spells C♭4 as "B3", the app's existing note spelling.
- **Label overlap:** for some left-hand chords, the "cm short" label sits on the line between thumb and little finger. A dark outline keeps it readable.
- **MIDI parser test:** I didn't add Raindrop to the sample comparison in `midiParser.test.ts`. That test compares positions exactly, so the grace notes and the run would fail it.
