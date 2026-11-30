---
name: checking-a-transcription
description: Verify a hand-written or transcribed MusicXML excerpt against a reference MIDI before trusting it, with the musicxml-checks tools compare_musicxml_to_midi, check_measure_timing and chord_reach. Use when a MusicXML file was typed, generated or edited by hand, or when a score must be checked for bar timing or hand reach.
---

# Checking a transcription

A hand-written MusicXML file can look right and sound wrong. In OsteoChord, two excerpts written without a check had a left hand that started a beat early (negative time after a `<backup>`) and a pickup written as a full bar. Both were found only by comparing with a reference MIDI. Do the checks below before relying on an excerpt, and again after every edit.

All paths given to the tools must be absolute. The tools read local files only and make no network calls.

## Steps

1. **Timing first.** Call `check_measure_timing` with `xmlPath`. Fix everything under `Problems` before comparing notes, because a timing error shifts every later onset and floods the comparison with differences. It flags:
   - a `<backup>`/`<forward>` that leaves the cursor before the measure start,
   - a voice that ends before the longest voice (does not fill the bar),
   - a bar whose length differs from the time signature,
   - a short first bar that is not `implicit="yes"` (a pickup),
   - an unescaped `&`.

   The per-measure lines show where each voice ends and the cursor after each move, so you can see which backup is wrong.

2. **Notes against the reference.** Call `compare_musicxml_to_midi` with `xmlPath`, `midiPath` and `bars` (the last measure number to compare; a pickup numbered 0 counts). Start with a few bars and widen. Differences read `onset <quarters> q, MIDI <n>: XML only` (the XML has a note the MIDI lacks) or `reference only` (the MIDI has a note the XML lacks). A wrong pitch gives one of each at the same onset. A whole voice shifted in time gives many pairs.

3. **Reach, if the piece is for a small span.** Call `chord_reach` for a chord that looks wide: `notes` (MIDI numbers or names like `C4`), `spanCm`, `keyboard` (`conventional`, `DS6.0`, `DS5.5`). It returns `comfortable`, `strain` or `unreachable`, and the centimetres missing. Thresholds are from Boyle, Boyle & Booker (2015); quote that source when you quote a number. One hand, one chord only.

4. **Repeat** until `check_measure_timing` has no problems and `compare_musicxml_to_midi` reports `MATCH` with no differences.

## What the comparison allows for

- **Ties.** A tied continuation is not a new onset; the MIDI plays one note.
- **Doubled pitches.** Two voices on the same pitch and onset are one MIDI note, so duplicates are collapsed on both sides.
- **Grace notes.** In the XML they take no time. The MIDI plays them just before the main note, taking time from the note before. Each XML grace note must match a MIDI note of the same pitch in the beat before its main note.
- **Tuplets.** MIDI ticks are whole numbers, so a note of a 7-in-2 group can start one tick (about 0.003 quarter) from where the XML puts it. Onsets match within that.

## Limits

- The reference must come from the same source as the XML (for example the MIDI Mutopia publishes with a LilyPond source). A MIDI of a performance, or of a different edition, does not match note for note.
- One part only. A file with several parts is rejected by the comparison; `check_measure_timing` handles every part.
- `.mxl` (zipped) files must be unzipped first.
- The comparison checks onset and pitch. It does not check durations, voices, staves, dynamics or accidentals' spelling (an E-flat and a D-sharp are the same MIDI number).

## In a project

If the excerpts live in a repository, keep the reference MIDI next to its source and add a test that runs the same comparison, so a bad edit fails in CI. OsteoChord does this in `src/score/samples.test.ts` and also runs it from an on-save hook (`.kiro/hooks/sample-check-on-save.json`).
