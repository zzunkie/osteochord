# Voicing review

I reviewed `docs/review/change-report.md`: 373 changed chords in the five built-in samples at 15.0, 18.0, 20.1 and 22.6 cm. These are Op. 118 No. 2 (60), Op. 39 No. 15 (26), the Raindrop prelude (13), Op. 28 No. 20 (86) and the Rachmaninoff prelude (188).

I read the LilyPond for Op. 118 (both staves), the Raindrop left hand (bars 1–9), the right hand of the Rachmaninoff prelude, the Chopin Op. 28 No. 20 right hand, and the Op. 39 upper staff. I also read the sample XML for Op. 28 No. 20 bar 3 and the roll code in `rewriter.ts`. I did not open the lower staves of Op. 39 or the Rachmaninoff left hand. For those rows I judged the report's own "held" and "other hand" columns. Shell access was refused, so I did not regenerate the report, which was not needed.

## Rejected changes

**Intermezzo, Op. 118 No. 2:** None at 15.0, 18.0, 20.1 or 22.6 cm.
**Waltz, Op. 39 No. 15:** None at any span.
**Prelude, Op. 28 No. 15:** None at any span.
**Prelude, Op. 28 No. 20:** None at any span.
**Prelude, Op. 3 No. 2:** None at any span.

## Accepted with comments

- **Op. 118, hand-offs (bars 1, 5, 9, 13).** The D4, A3 and F#3 under the held D5 are the second voice that the source prints on the bass staff (`\m`). The left hand is free at beats 2 and 2.5. At 15.0 cm, beat 1.5, the left hand still holds the bass quarter note (A1 in bar 1, F#2 in bar 5). That note ends at beat 2 anyway, and the report releases it to the pedal as the hand takes D4. A teacher would write that as bass note, pedal, then inner voice. The same rows at 18.0, 20.1 and 22.6 cm keep D4 in the right hand, which is fine.
- **Op. 118, rolls (bars 2 and 10, beat 1).** The source marks `<fis a'>2\arpeggio`, so the roll is what is written.
- **Op. 118, pedal releases.**
  - Releasing E4 in bar 3 beat 1.75, A3 in bar 15 beat 3.5, and the bass E2, G#2 and A2 in bars 8, 15 and 16 lets go of inner or bass notes only. The melody (E5 or A4) stays under the finger.
  - Both hands drop the doubled octave in the same bar in the same way (bars 6 and 14, 8 and 16, 3 and 11, 7 and 15).
- **Op. 39.**
  - The left-hand tenths in bars 5–7 and 13–15 lose their upper doubled note (C4 or B3). The right hand sounds it an octave higher (C5 or B4), so the third of Ab and of G7 is kept.
  - The 15.0 cm rows (bars 3 and 11 beat 2, bars 5, 6, 13 and 14 beat 2, bars 7 and 15 beat 1) drop only doubled notes.
- **Raindrop, pedal releases.** The released Ab3, Bb4 and Db4 Ab4 notes are the left hand's own inner voices. The right-hand melody (F5, Gb5) is untouched, and the prelude is pedalled throughout. Bars 3 and 7 are treated the same.
- **Raindrop, bar 9 beat 4.** Dropping F4 leaves F5 in the right hand. Db3 and B3 (Cb, the seventh) stay.
- **Op. 28 No. 20, roll at 15.0 cm (bar 3 beat 3).**
  - The chord is `Ab3 C4 G4`. The G4 is a dotted eighth melody note with a sixteenth F4 after it.
  - It is a short chord, so it is the weakest roll in the report. I accept it because the tempo is Largo (quarter note = 42, 1.4 s per beat). The roll is about 80 ms. The early bass note is not allowed there, because the previous legato chord is still sounding.
  - Mark the G4 so the student lands on it with the roll.
- **Op. 28 No. 20, octave shifts (bar 2 beat 3; bars 6 and 10 beat 2, at 15.0 and 18.0 cm).**
  - The shifted notes are Db3→Db4 and C4→C5. Both keep their pitch classes, including the seventh, and neither crosses the left hand.
  - Db4 sits between C4 and Eb4, a small cluster. A slow roll of the five-note chord would also be fine.
- **Rachmaninoff, 15.0 cm.**
  - Both hands drop the doubled octave on the same eighth (for example bar 3, beats 1.5–4.5). That thins the texture but keeps every pitch class and the third.
  - The unison doubles between the hands (A3, G3, G#3, C#3) are redundant as written.
- **Rachmaninoff, 18.0–22.6 cm.** The left hand lets go of C#1 and C#2 (or E1 and E2, G#1 and G#2) at each beat 1.5, and the right hand lets go of its C#3, E3 or G#3. The pedal keeps these bass notes, and the harmony stays in place until the bass changes on beat 3.
  - The staccato A3 and G#3 on beats 3 and 4 are correctly treated as released by 3.5 and 4.5.
  - Bar 11 beat 2 at 22.6 cm releases C#3 only, which is all that span needs.

## Summary

REJECTED at 15.0 cm: 0
REJECTED at 18.0 cm: 0
REJECTED at 20.1 cm: 0
REJECTED at 22.6 cm: 0
REJECTED in Intermezzo, Op. 118 No. 2: 0
REJECTED in Waltz, Op. 39 No. 15: 0
REJECTED in Prelude, Op. 28 No. 15: 0
REJECTED in Prelude, Op. 28 No. 20: 0
REJECTED in Prelude, Op. 3 No. 2: 0
REJECTED: 0
