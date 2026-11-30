---
name: writing-musicxml
description: Write or edit MusicXML by hand without timing and encoding mistakes. Covers backup/forward arithmetic across voices, pickup bars, escaping & in credits, ties, and where arpeggiate goes. Use when creating, transcribing or patching a MusicXML (.xml, .musicxml) score.
---

# Writing MusicXML by hand

Sections 1 to 4 are mistakes made while transcribing four piano excerpts into MusicXML for OsteoChord; each produced a file that was wrong or would not parse. Section 5 is the placement the project's MusicXML exporter and its tests settled on. Transcribe from a source (LilyPond, a score, a reference MIDI). Do not write notes from memory: the task text for the Rachmaninoff excerpt, written from memory, had its opening wrong.

After writing or editing, run `check_measure_timing` on the file, and `compare_musicxml_to_midi` when a reference MIDI exists (see the `checking-a-transcription` skill).

## 1. Backup and forward: do the arithmetic per voice

Inside a measure a cursor moves through time. A `<note>` advances it by its `<duration>`, unless it has `<chord/>` or `<grace/>`. `<backup>` moves it back, `<forward>` moves it ahead. `<divisions>` is the number of duration units per quarter note.

- Every voice must end at the same point, the end of the bar. A voice that is shorter must be filled with rests or a `<forward>`.
- A `<backup>` moves the cursor back by its duration. To return to the start of the bar it must equal where the cursor is now, which is the bar length only if the cursor is at the end of the bar.
- The mistake: in Chopin Op. 28 No. 20, bar 1, voice 2 on staff 1 held one quarter (4 divisions) after `<backup>8</backup>`. The next line was `<backup>16</backup>` to reach staff 2. The cursor was at 4, so the backup went to -12: the left hand started a beat before the bar line. Fix: a `<forward>` for the missing three quarters, then `<backup>` by the full bar.
- Write the sum in a comment while drafting: `v1 16 | backup 16 -> 0 | v2 4 + forward 12 = 16 | backup 16 -> 0 | v3 ...`.
- Voice numbers are per part, not per staff. Do not reuse a voice number for two lines in the same measure.

## 2. Pickup bars are implicit measures

A LilyPond `\partial 2` (or any anacrusis) is a first measure that holds less than a full bar. Mark it `<measure number="..." implicit="yes">` and write only the notes that are there.

- The mistake: Rachmaninoff Op. 3 No. 2 starts with `\partial 2`. The first transcription wrote a full 4/4 bar with a half rest in front of the two pickup notes, so the left hand, which starts after the backup, began on beat 3.
- Numbering follows the printed score. In OsteoChord's samples the Rachmaninoff pickup is measure 1 (implicit), and the Brahms pickup is measure 0 with bar 1 the first full bar. Note which one you used: tools that take a bar count take a measure number.
- The last bar of a piece may be short by exactly the pickup length. That is normal.

## 3. Escape `&` (and `<`) in text

`<source>Bosworth & Co.</source>` is not well-formed XML. Write `Bosworth &amp; Co.`. Browser `DOMParser` rejects the file, while some lenient Node parsers accept it silently, so a test in Node can pass while the app fails. The other escapes are `&lt;` and `&gt;`. In OsteoChord it was the Rachmaninoff `<source>` credit (Bosworth & Co.).

`check_measure_timing` reports each unescaped `&` with its line number.

## 4. Ties: one sound, two elements

A tied pair is one sounding note. Write both `<tie type="start"/>` / `<tie type="stop"/>` (sound, after `<duration>`) and `<tied type="start"/>` / `<tied type="stop"/>` inside `<notations>` (what is drawn). When counting onsets, a note that has `<tie type="stop"/>` is not a new onset. A reference MIDI has one note for the pair. If a count of XML notes is higher than the MIDI by exactly the number of ties, this is why.

## 5. Where `<arpeggiate/>` goes

`<arpeggiate/>` is a child of `<notations>`, and goes on every note of the chord that is rolled, not only the first. Inside `<note>`, `<notations>` comes after `<staff>` (and `<beam>`) and before `<lyric>`:

```xml
<note>
  <pitch><step>E</step><octave>4</octave></pitch>
  <duration>4</duration><voice>1</voice><type>quarter</type><staff>1</staff>
  <notations><arpeggiate/></notations>
</note>
<note>
  <chord/>
  <pitch><step>G</step><octave>4</octave></pitch>
  <duration>4</duration><voice>1</voice><type>quarter</type><staff>1</staff>
  <notations><arpeggiate/></notations>
</note>
```

If a note already has `<notations>` (a slur, for instance), add `<arpeggiate/>` to that element and keep what is there.

## Other things that cost time

- A `<chord/>` note shares the onset of the note before it and does not move the cursor. The first note of the chord has no `<chord/>`.
- Grace notes (`<grace/>`) have no `<duration>` and take no time in the XML. A MIDI export plays them just before the main note.
- A tuplet needs `<time-modification>` on every note in it, and each note's `<duration>` must be a whole number of `<divisions>`. Pick `<divisions>` so the group divides evenly: the Raindrop sample uses 28 so that seven eighths in the time of two get 4 each; the other samples use 48.
- A source note head that is hidden because another voice already plays it (`\ohh` in LilyPond) is left out.
- Put title, composer, source edition, ID and license in the header (`<work>`, `<identification>`), including a CC BY-SA license where the source requires it.
