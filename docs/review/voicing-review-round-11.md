# Voicing review

I reviewed `docs/review/change-report.md`, regenerated with a plain `npm run report`. A first attempt with `| tail` was refused, so I read the report file itself, and shell commands other than `npm run report` were refused too. I checked all 373 changed chords (about 400 table rows when both hands are counted) in the five samples at 15.0, 18.0, 20.1 and 22.6 cm. The rows were Op. 118 No. 2 (60), the Op. 39 waltz (26), the Raindrop prelude (13), Op. 28 No. 20 (86) and Rachmaninoff (188). I checked each against the LilyPond source, including the bar-by-bar repeats. I found nothing I would reject, though a few rows I accept need a mark for the student.

## Rejected changes

**Brahms Op. 118 No. 2:** None at 15.0, 18.0, 20.1 or 22.6 cm.

**Brahms Op. 39 No. 15 (waltz):** None at 15.0, 18.0, 20.1 or 22.6 cm.

**Chopin Op. 28 No. 15 (Raindrop):** None at 15.0, 18.0, 20.1 or 22.6 cm.

**Chopin Op. 28 No. 20:** None at 15.0, 18.0, 20.1 or 22.6 cm.

**Rachmaninoff Op. 3 No. 2:** None at 15.0, 18.0, 20.1 or 22.6 cm.

## Accepted with comments

- **Op. 118, bars 1, 5, 9, 13, beat 1.5, 15.0 cm (hand off D4 to the left hand).**
  - The left hand is not strictly free here. It holds the bass quarter (A1 in bars 1 and 9, F#2 in bars 5 and 13) and releases it to the pedal.
  - I accept it as an ordinary two-hand voicing. The bass is only a quarter note struck on beat 1, and the left hand has nothing else until beat 3 (`<a, d>` in bar 1).
  - The notes D4 A3 F#3 are the upper voice dipping to the bass staff (`\m`), and they are free for the left hand. The melody D5 stays in the right hand.
  - Mark "pedal on beat 1".
- **Op. 118, bars 2 and 10, beat 1 (roll of F#4 A5).** The source marks these `<fis a'>2\arpeggio`. Mark the pedal so F#4 keeps sounding under A5.
- **Chopin No. 20, bar 3, beat 3, 15.0 cm (roll of Ab3 C4 G4).**
  - This is a quarter-note chord with a dotted-eighth G4, not a sustained one. I accept it only because the tempo is Largo at 42, the chords are slurred and legato, and nothing else fits. The left hand starts F1 on that beat, and an early Ab3 would smudge the slurred chord before it.
  - Tell the student to roll quickly and land G4 on the pulse. Mark "quick roll".
- **Chopin No. 20, octave shifts.**
  - Bar 2, beat 3 (15.0 and 18.0 cm) moves Db3 up to Db4.
  - Bars 6 and 10, beat 2 (15.0 and 18.0 cm) move C4 up to C5.
  - All pitch classes are kept, and the shifted note stays below the melody and does not cross the left hand.
  - The shifted Db4 and C5 sit right next to the other chord notes (C4 Db4 Eb4 and C5 D5). Mark them "voice the inner note softly".
  - In bars 6 and 10 the moved C5 steps down to B4 on beat 3.
- **Waltz, drops of the third.**
  - Bars 5, 6, 13, 14, beat 3 (15.0, 18.0, 20.1 cm) drop C4, the third of Ab, from the left hand. The third survives in the right hand as C5.
  - Bars 7 and 15, beat 3 drop B3, the third of G7. The third survives as B4.
  - Mark "right hand carries the third".
- **Raindrop, bars 3 and 7 (all spans).** Ab3, Bb4 and Ab3 are released to the pedal and keep sounding for their full written length, as the source's pedalling implies. The right-hand melody is never released.
- **Rachmaninoff, 18.0 to 22.6 cm, left hand at bars 3, 4, 5, 6, 7, 10, 11, beat 1.5.** The held bass C#1/C#2 (E1/E2 in bar 6, G#1/G#2 in bar 7) goes to the pedal. The pedal must stay down through the half-note bass, since the eighth chords sit on top of it. The right hand's released bass note (C#3, E3 or G#3) is an inner note, not the top note, so this is fine.

## Summary

REJECTED at 15.0 cm: 0
REJECTED at 18.0 cm: 0
REJECTED at 20.1 cm: 0
REJECTED at 22.6 cm: 0
REJECTED in Brahms Op. 118 No. 2: 0
REJECTED in Brahms Op. 39 No. 15: 0
REJECTED in Chopin Op. 28 No. 15: 0
REJECTED in Chopin Op. 28 No. 20: 0
REJECTED in Rachmaninoff Op. 3 No. 2: 0
REJECTED: 0
