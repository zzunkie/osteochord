---
inclusion: always
---

# OsteoChord — product

## What it is

OsteoChord is a static web app that helps pianists with small hands play music written for larger ones. It measures a user's thumb-to-little-finger span, reads a score (MusicXML or MIDI), highlights every chord that exceeds the user's reach, and rewrites those chords using the moves a teacher would use — without losing the melody, bass, or harmonic character of the passage.

This is a Kiroween 2026 hackathon entry in the Frankenstein category: it stitches together music notation, hand anatomy, and a voicing solver. The stitch metaphor is literal — rewritten chords are shown as stitches across two hands.

## Who it is for

- Adult and teenage piano learners whose hand span is under about 21.6 cm, most of them women, who want to play pieces they love without straining.
- Piano teachers who adapt scores for students with small or still-growing hands.

## Core user flow

The app opens on one screen with Brahms's Waltz in A-flat, Op. 39 No. 15 (bars 1-16) at 20.1 cm, the average span of women in the study; six left-hand tenths are too wide at that span.

1. **Measure** — enter your 1-5 span (thumb tip to little finger tip) in centimetres, or press one of the study's averages (20.1 cm women, 22.6 cm men), with a drawing of how to measure. Optionally select a reduced-size keyboard (DS6.0 or DS5.5). On a tablet or phone the top line shows the span and keyboard ("20.1 cm, conventional keyboard · Change") and Change goes to these settings.
2. **Open a score** — choose one of five built-in excerpts or open a MusicXML (`.xml`, `.musicxml`, `.mxl`) or MIDI file, from the score list or the "Open MusicXML or MIDI" button next to the score title. The score renders on screen (a piano roll for MIDI) and can be played back.
3. **X-ray** — a skeleton hand over a piano keyboard shows the chosen chord. Chords wider than the user's reach are marked on the score: red = too wide, amber = a stretch (reachable only with strain). A chord is checked together with the notes the same hand is still holding. The right panel lists every problem bar.
4. **Stitch** — one button rewrites every chord that is too wide. Each change appears as a stitch with a one-line reason and can be undone individually. The status line says how many chords were rewritten and whether melody and bass were kept; the right panel then lists what is still a stretch, or says every chord fits.
5. **Compare** — play the original, the stitched version, or both back to back. The skeleton hand plays the stitched version without cracking.
6. **Export** — once the stitched version exists, the score toolbar has Download MusicXML, Download MIDI and Print.

## UI copy tone

- Plain, warm English. Write as a knowledgeable friend, not a medical professional or a lecturer.
- No medical claims. Do not say the app prevents injury; say it helps avoid uncomfortable stretches.
- Do not use the word "small" to describe a user's hand; use "your span" or the numeric value.
- Cite the Boyle, Boyle & Booker (2015) study when quoting any threshold number; show the source in the UI.
- Every visual state has a text equivalent. Avoid jargon in labels; prefer "this chord is too wide" over "span exceedance".
