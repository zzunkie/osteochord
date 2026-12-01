# Voicing review

I reviewed `docs/review/change-report.md` (built-in samples at 15.0, 18.0, 20.1 and 22.6 cm) and checked all 374 changed rows against the LilyPond sources (60 in Brahms Op. 118, 26 in Brahms Op. 39, 13 in the Raindrop, 87 in Chopin Op. 28 No. 20, 188 in Rachmaninoff). I reject two rows, both in the Chopin C minor prelude. The row counts are the per-span counts the report states. I did not recount the tables by hand.

## Rejected changes

### Brahms, Intermezzo Op. 118 No. 2
None (15.0, 18.0, 20.1 and 22.6 cm).

### Brahms, Waltz Op. 39 No. 15
None (15.0, 18.0, 20.1 and 22.6 cm).

### Chopin, Prelude Op. 28 No. 15 (Raindrop)
None (15.0, 18.0, 20.1 and 22.6 cm).

### Chopin, Prelude Op. 28 No. 20

**15.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 | 3 | right | Db3 Eb3 G3 C4 Eb4 -> same five notes, rolled | roll | The source is `<<{<c' ef>8. <bf df>16} \\ {<df, ef g>4}>>`. The top two notes are a dotted eighth followed by a sixteenth, which is the march rhythm. A five-note roll at about 40 ms per note delays the top Eb4 by about 160 ms and blurs that dotted figure. A roll belongs on a sustained chord. A better fix exists: the Db3 is the seventh of the Eb7, and Db4 is struck on beat 3.75 anyway. | Drop Eb3, which doubles Eb4 and the left hand's Eb1. Play Db3 as Db4. The chord becomes G3 C4 Db4 Eb4: third, sixth, seventh and root, with no roll. |

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 | 3 | right | Db3 Eb3 G3 C4 Eb4 -> same five notes, rolled | roll | Same reason as at 15.0 cm. | Play Db3 as Db4 and keep every other note: Eb3 G3 C4 Db4 Eb4. Eb3 to Eb4 is an octave, which fits at 18.0 cm. No roll is needed. |

## Accepted with comments

- **Chopin Op. 28 No. 20, bar 3 beat 3, right hand, 15.0 cm.** The roll of Ab3 C4 G4 is on a dotted eighth, the same rhythm as bar 2. I accept it because nothing else works. The Ab3 is the minor third of the F-minor chord over F1 and F2. The left hand is busy. Taking the Ab3 early would land on the previous chord, which is still sounding. Mark it as a quick three-note spread, and tell the student the G4 must not sound late.
- **Chopin Op. 28 No. 20, bars 6 and 10, beat 2, right hand (15.0 and 18.0 cm).** C4 moves up to C5, so the seventh of D7 now sits as C5 D5 under the melody. The pitch classes and the melody are intact, so I accept it. Mark it for the student, because the chord now has a second next to the tune.
- **Chopin Op. 28 No. 20, other rows at 15.0 cm.** Dropping the doubled octave in both hands on the same beat (bars 1, 2, 3, 4, 5 to 9 and so on) leaves the bass note, the third and the seventh in place. This is the standard simplification and it is applied consistently. Bars 5 to 8 and 9 to 12 get the same treatment, and so do bars 6 and 10.
- **Chopin Op. 28 No. 20, bar 2 beat 3.75, right hand, 15.0 cm** (release Db3 to the pedal). This is fine in itself. It only matters if the roll above is replaced.
- **Brahms Op. 118 No. 2, hand-offs (bars 1, 5, 9, 13).** The source writes A3 and F#3 (and D4 in bar 1) as `\m` notes on the bass staff. The left hand is free at beats 2 and 2.5. At beat 1.5 it is holding only its own quarter note (A1 in bars 1 and 9, F#2 in bars 5 and 13). Releasing that to the pedal as it takes D4 is what a pianist does. The right hand keeps F#4/A4 and the melody D5.
- **Brahms Op. 118 No. 2, rolls (bars 2 and 10, beat 1, at 15.0, 18.0 and 20.1 cm).** F#4 to A5 is a minor tenth, and the source marks the half-note chord `\arpeggio`. The roll is what the composer wrote.
- **Brahms Op. 118 No. 2, other rows.** The releases in bars 3, 8, 15 and 16 let go of an inner or bass note only (E4, E2, G#2, A2, A3). No melody is let go. Bars 6 and 14, bars 8 and 16, and bars 1, 5, 9 and 13 are treated consistently.
- **Brahms Op. 39 No. 15, left-hand tenths (bars 5, 6, 7, 13, 14, 15, beat 3).** C4 or B3 is dropped, but the right hand sounds the same pitch class an octave higher. In the Ab-major chord the right hand plays C5. In the G7 chord it plays B4. The bass and the seventh stay in the left hand. The bar 7 and bar 15 beat 1 drop of G4 under G5 is the same kind of change. Mark the missing third for the student. Bars 3 and 11 beat 2, and bars 5, 6, 13 and 14 beat 2, are consistent with each other.
- **Raindrop (bars 3, 7, 9).** The releases of Ab3 and Bb4 are left-hand notes printed on the upper staff (`\csrh`). The right-hand melody (F5, Gb5) is never touched. In bar 9 beat 4, the dropped F4 is doubled by the melody's F5.
- **Rachmaninoff, 15.0 cm, bars 3, 4, 5, 6, 7, 10, 11 at beat 1.5, left hand.** The row lists only "release C#1 to pedal". The held C#2 also has to go to the pedal, or E3 G#3 is out of reach, as the 18.0 to 22.6 cm rows show with two releases. The music is right and the row's move list is incomplete. Tell the student to let go of both bass notes.
- **Rachmaninoff, all other rows.** Dropping a doubled octave in both hands on the same off-beat chord keeps C# minor intact, and every third and seventh is still sounded by one hand or the other. Releasing the bass pair and the right hand's C#3 to the pedal is the usual solution under the held half note. Bars 3, 4 and 5 get the same treatment, and so do bars 6, 7 and 10. The repeated passages are consistent.

## Summary

REJECTED at 15.0 cm: 1
REJECTED at 18.0 cm: 1
REJECTED at 20.1 cm: 0
REJECTED at 22.6 cm: 0
REJECTED in Brahms Op. 118 No. 2: 0
REJECTED in Brahms Op. 39 No. 15: 0
REJECTED in Chopin Op. 28 No. 15: 0
REJECTED in Chopin Op. 28 No. 20: 2
REJECTED in Rachmaninoff Op. 3 No. 2: 0
REJECTED: 2
