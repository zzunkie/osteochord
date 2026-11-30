# Voicing review

I reviewed `docs/review/change-report.md` as it stands. I did not run `npm run report`, because the shell was blocked and the file was already present. It lists 271 changes: Brahms 18 (14, 2, 2), Raindrop 25 (9, 8, 8), Chopin C minor 86 (83, 3, 0) and Rachmaninoff 142 (142, 0, 0). I checked each one against the LilyPond sources. I did not open `public/samples/*.xml` or the MIDI files. I rejected 23 rows: 22 hand-offs and octave shifts in the Raindrop prelude, and one roll in the Chopin C minor prelude.

## Rejected changes

### Brahms, Intermezzo Op. 118 No. 2

None, at 15.0, 18.0 and 20.3 cm.

### Chopin, Prelude Op. 28 No. 15 ("Raindrop")

The report treats every note on the upper staff as right hand. In `sec1.ly` the left-hand voice writes some notes on the upper staff with `\csrh`, and `docs/sources/README.md` says the sample keeps them on staff 1 as printed. The "other hand" columns therefore show the left hand as free or empty at beats where it is playing. The right hand's own part in these bars is only the melody: Eb5 in bar 3, F5 in bar 4, and the like. The "too wide" chords are a left-hand voice sitting on top of a one-note right hand.

Source evidence:

- Bar 3 and bar 7: `\csrh gf8[ \cslh af,16 \csrh af' \ohh bf8 \cslh af,] af8 af \csrh <df af'> \cslh af` and `\csrh c2.`. Gb4 starts at beat 1, C4 is held for three beats, and `<df af'>` (Db4 Ab4) starts at beat 4.
- Bar 4: `\csrh af8 \cslh af, \csrh gf' \cslh af, \csrh <df f> \cslh af \csrh <c gf'> \cslh af` and `\csrh c2`. Ab4 and C4 sound at beat 1, Db4 F4 at beat 3, C4 Gb4 at beat 4.
- Bar 8: `\csrh af8 \cslh af, \csrh ef' ...` and `\csrh c2`. Ab4 and C4 sound at beat 1.

#### 15.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 3 | 1 | right | C4 Gb4 Eb5 -> Gb4 Eb5; C4 to left | hand off | The left hand is not free. It starts Gb4 here (`\csrh gf8`) and holds C4 (`\csrh c2.`), so the "other hand starts/held: —" columns are wrong. The notes are already its own. The change also gives the right hand the left hand's Gb4. | Leave as written. Right hand plays Eb5 only. Left hand keeps Gb4 and C4. |
| 3 | 4 | right | Db4 Ab4 F5 -> Ab4 Db5 F5 | octave shift | Db4 and Ab4 are the left hand's `\csrh <df af'>` chord. The right hand plays only F5 here. The shift lifts a left-hand note into the right hand's register under the melody for no reason. | Leave as written. If Ab3 held under Ab4 is a stretch for the left hand, deal with that in the left hand. |
| 4 | 1 | right | C4 Ab4 F5 -> Ab4 F5; C4 to left | hand off | The left hand plays Ab4 (`\csrh af8`) and holds C4 (`\csrh c2`). It is busy, and the right hand never played these notes. | Leave as written. Right hand plays F5 only. |
| 4 | 3 | right | Db4 F4 Db5 -> F4 Db5; Db4 to left | hand off | Db4 and F4 are the left hand's `\csrh <df f>`. The change leaves F4 with the right hand under Db5 and strips the left hand's chord. | Leave as written. Right hand plays Db5 only. |
| 4 | 4 | right | C4 Gb4 Eb5 -> Gb4 Eb5; C4 to left | hand off | The left hand plays `\csrh <c gf'>` (C4 Gb4) here. The right hand starts the 7-in-2 run on Eb5. Moving Gb4 into the right hand during a run is wrong. | Leave as written. Right hand starts the run on Eb5. |
| 7 | 1 | right | C4 Gb4 Eb5 -> Gb4 Eb5; C4 to left | hand off | Same as bar 3 beat 1. | Same as bar 3 beat 1. |
| 7 | 4 | right | Db4 Ab4 F5 -> Ab4 Db5 F5 | octave shift | Same as bar 3 beat 4. | Same as bar 3 beat 4. |
| 8 | 1 | right | C4 Ab4 F5 -> Ab4 F5; C4 to left | hand off | Same as bar 4 beat 1. | Same as bar 4 beat 1. |

#### 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 3 | 1 | right | C4 Gb4 Eb5 -> Gb4 Eb5; C4 to left | hand off | Left hand is busy (Gb4 starts, C4 held). Not a right-hand chord. | Leave as written. |
| 3 | 4 | right | Db4 Ab4 F5 -> Ab4 Db5 F5 | octave shift | Left-hand `<df af'>` moved into the right hand. | Leave as written. |
| 4 | 1 | right | C4 Ab4 F5 -> Ab4 F5; C4 to left | hand off | Left hand plays Ab4 and holds C4. | Leave as written. |
| 4 | 4 | right | C4 Gb4 Eb5 -> Gb4 Eb5; C4 to left | hand off | Left hand plays `<c gf'>`. Right hand is in the run. | Leave as written. |
| 7 | 1 | right | C4 Gb4 Eb5 -> Gb4 Eb5; C4 to left | hand off | Same as bar 3 beat 1. | Leave as written. |
| 7 | 4 | right | Db4 Ab4 F5 -> Ab4 Db5 F5 | octave shift | Same as bar 3 beat 4. | Leave as written. |
| 8 | 1 | right | C4 Ab4 F5 -> Ab4 F5; C4 to left | hand off | Same as bar 4 beat 1. | Leave as written. |

#### 20.3 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 3 | 1 | right | C4 Gb4 Eb5 -> Gb4 Eb5; C4 to left | hand off | Left hand is busy (Gb4 starts, C4 held). Not a right-hand chord. | Leave as written. |
| 3 | 4 | right | Db4 Ab4 F5 -> Ab4 Db5 F5 | octave shift | Left-hand `<df af'>` moved into the right hand. | Leave as written. |
| 4 | 1 | right | C4 Ab4 F5 -> Ab4 F5; C4 to left | hand off | Left hand plays Ab4 and holds C4. | Leave as written. |
| 4 | 4 | right | C4 Gb4 Eb5 -> Gb4 Eb5; C4 to left | hand off | Left hand plays `<c gf'>`. Right hand is in the run. | Leave as written. |
| 7 | 1 | right | C4 Gb4 Eb5 -> Gb4 Eb5; C4 to left | hand off | Same as bar 3 beat 1. | Leave as written. |
| 7 | 4 | right | Db4 Ab4 F5 -> Ab4 Db5 F5 | octave shift | Same as bar 3 beat 4. | Leave as written. |
| 8 | 1 | right | C4 Ab4 F5 -> Ab4 F5; C4 to left | hand off | Same as bar 4 beat 1. | Leave as written. |

Consistency: bar 8 beat 3 holds the same `<df f>` as bar 4 beat 3 and gets no change. In bar 8 it is printed on the lower staff (`\cslh`), which shows the notes are left hand. Bar 4 beats 3 and 4 are in the same position and should be left alone.

### Chopin, Prelude Op. 28 No. 20 (C minor)

#### 15.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 3 | 3 | right | Ab3 C4 G4 -> Ab3 C4 G4 | roll | This is the Largo funeral march, with repeated chords at ♩=42 and a pedal change on every beat (`\sustainOff\sustainOn`). Every other chord in the piece is a dropped octave. A roll on one beat breaks the march. The chord (Ab3 to G4, a major 7th, over F1 F2) is a bar-3 beat-3 chord with no arpeggio mark in the source. | Do not roll. Do not omit Ab3, because it is the third of F minor. Keep G4 (melody) and C4. Have the left hand strike F1 (drop F2), then take Ab3 under the pedal, with the right hand keeping C4 G4. If the student cannot do that, mark Ab3 as optional. |

#### 18.0 cm

None.

#### 20.3 cm

No changes in the report.

### Rachmaninoff, Prelude Op. 3 No. 2

None at 15.0 cm. There are no rows at 18.0 or 20.3 cm.

## Accepted with comments

- **Brahms bars 2 and 10, beat 1 (F#4 A5, roll, all spans).** The source marks `<fis a'>2\arpeggio`. The roll is correct. Mark it so that A5, the melody, lands on the beat and F#4 comes just before it. The left hand has A1 and cannot take F#4.
- **Brahms bar 11, beats 1.75 and 2, and bar 15, beats 1.75 and 2 (15.0 cm).** Dropping E4 is right (E4 and E5 are the same note an octave apart). The left hand is busy at these points, so no hand-off is possible. In bar 11 the F4 appoggiatura at beat 1 now resolves to nothing at beat 1.75. E5 and the left hand's E3 carry the resolution. Mark it for the student.
- **Brahms bars 3, 6, 7, 8, 14, 16 (15.0 cm).** Only an octave doubling is dropped each time. Melody, third and the dissonant notes stay. Bars 6 and 14 are treated alike, as are bars 8 and 16.
- **Raindrop bar 9, beat 4 (left Db3 B3 F4 -> Db3 B3, all spans).** The right hand plays F5 here, so the third of Db7 still sounds. Cb4, the seventh, stays. Fine, but the chord now has a gap in the middle.
- **Chopin C minor bar 2, beat 3 (15.0 and 18.0 cm), and bars 6 and 10, beat 2 (15.0 and 18.0 cm).** The octave shifts (Db3 up to Db4, C4 up to C5) keep the third and seventh. They stay out of the left hand's register. They produce a close cluster: C4 Db4 Eb4 in bar 2, and C5 beside the melody D5 in bars 6 and 10. The shifted Db4 in bar 2 shares a pitch with the melody's Bb3 Db4 at beat 3.75. In bars 6 and 10 the C5 matches the C5 of beat 1 and falls to B4 at beat 3, so the line is smooth.
- **Chopin C minor, 15.0 cm, 80-plus octave drops.** These are all octave doublings, and melody and bass stay. Repeated bars match: bars 5, 6, 7, 8 match bars 9, 10, 11, 12 row for row. The final fermata chord in bar 13 (C4 dropped) is acceptable. A short roll would also be fine there, because it is a held chord.
- **Rachmaninoff, 15.0 cm.** Every change drops an octave doubling in the eighth-note chords or the bass octaves. Melody and bass stay, and no pitch class is lost. Both hands drop at the same moment, which also stops E4 of the left hand sitting above C#4 of the right hand. Bars 3 and 4 get the same treatment, as do bars 5 to 8 and bars 9 and 10 where the music repeats. Bar 11 beat 1 shows left C#2 C#3, an octave higher than the C#1 C#2 in bars 3, 4, 9 and 10. I could not tell from the source whether that is a transcription slip. The change is correct either way.

## Summary

REJECTED: 23
