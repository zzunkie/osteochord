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

1. **Measure** — enter your 1-5 span (thumb tip to little finger tip) in centimeters, with a short on-screen ruler guide. Optionally select a reduced-size keyboard (DS6.0 or DS5.5).
2. **Open a score** — choose a built-in excerpt or upload a MusicXML or MIDI file. The score renders on screen and can be played back.
3. **X-ray** — a skeleton hand animates over a piano keyboard. Chords wider than the user's reach are marked on the score: red = unreachable, amber = reachable only with strain. A summary lists every problem bar.
4. **Stitch** — one button rewrites all problem chords. Each change appears as a stitch with a one-line reason and can be undone individually.
5. **Compare** — play the original and rewritten versions back to back. The skeleton hand plays the rewritten version without cracking.
6. **Export** — download as MusicXML or MIDI, or print.

## UI copy tone

- Plain, warm English. Write as a knowledgeable friend, not a medical professional or a lecturer.
- No medical claims. Do not say the app prevents injury; say it helps avoid uncomfortable stretches.
- Do not use the word "small" to describe a user's hand; use "your span" or the numeric value.
- Cite the Boyle, Boyle & Booker (2015) study when quoting any threshold number; show the source in the UI.
- Every visual state has a text equivalent. Avoid jargon in labels; prefer "this chord is too wide" over "span exceedance".
