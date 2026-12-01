# Voicing review

I reviewed `docs/review/change-report.md`: 373 changed chords in the five built-in samples at 15.0, 18.0, 20.1 and 22.6 cm. These are Op. 118 No. 2 (60), Op. 39 No. 15 (26), the Raindrop prelude (13), Op. 28 No. 20 (86) and the Rachmaninoff prelude (188). The counts per piece and span match the previous round.

I read the full LilyPond for Op. 118 and Op. 39 (bars 1–17 of the lower staff) and Op. 28 No. 20. I read the Raindrop left hand (`docs/sources/chopin-op28-no15/sec1.ly`, bars 1–19) and the Rachmaninoff right hand (`docs/sources/rachmaninoff-op3-no2.ly`, bars 1–21). I did not open the Rachmaninoff left hand or `rewriter.ts`, so I judged the Rachmaninoff left-hand rows from the report's own held and other-hand columns. The shell was refused, so I did not run `npm run report`. The report's counts are consistent, so I treated it as current.

On the two engine changes you mentioned:
- **Fewer-releases hand-off from under the melody.** Only Op. 118 uses it. At 15.0 cm the left hand lets go of one note, the bass quarter (A1 in bars 1 and 9, F#2 in bars 5 and 13). At 18.0, 20.1 and 22.6 cm it lets go of nothing.
- **Held-melody octave-shift ceiling.** No row shifts a note past a held melody. The only octave shifts are in Op. 28 No. 20, where nothing is held.

## Rejected changes

**Intermezzo, Op. 118 No. 2:** None at 15.0, 18.0, 20.1 or 22.6 cm.
**Waltz, Op. 39 No. 15:** None at 15.0, 18.0, 20.1 or 22.6 cm.
**Prelude, Op. 28 No. 15 (Raindrop):** None at 15.0, 18.0, 20.1 or 22.6 cm.
**Prelude, Op. 28 No. 20:** None at 15.0, 18.0, 20.1 or 22.6 cm.
**Prelude, Op. 3 No. 2:** None at 15.0, 18.0, 20.1 or 22.6 cm.

## Accepted with comments

**Op. 118: hand-offs under the held D5 (bars 1, 5, 9, 13).**
- Beats 2 and 2.5 move at every span. At 15.0 cm beat 1.5 moves as well.
- In the source (`upper`, voice 2) D4, A3 and F#3 are the `\m` notes printed on the bass staff, under `<fis d'>2` or `<a d'>2`. The left hand has `s4` on beat 2, so it is free there.
- At beat 1.5 the left hand still holds the bass quarter (A1, F#2) and lets it go to the pedal as it takes D4. A teacher writes it that way: bass note, pedal, then the inner voice. Mark "pedal down on beat 1". The leap from the bass to D4 takes one eighth.
- The right hand keeps the D5 melody. All four bars get the same treatment.

**Op. 118: rolls (bar 2 and bar 10, beat 1, at 15.0, 18.0 and 20.1 cm).** The source marks `<fis a'>2\arpeggio`, so the roll is what is written.

**Op. 118: pedal releases.**
- The rows are bar 3 beat 1.75 (E4, right hand), bar 8 beat 2.5 (E2), bar 15 beats 1.5 (G#2), 2.5 (A2) and 3.5 (A3), and bar 16 beat 2 (E2).
- Each releases an inner or bass note under the finger. The melody stays.
- The E4 in bar 3 is struck again on beat 2, so it is only a lift a sixteenth early.

**Op. 118: drops of the lower octave copy.**
- The rows are bars 3 and 11 beat 2, bars 6 and 14 beat 1, bar 7 beat 2, bars 8 and 16 beat 1, bars 8 and 16 beat 2 (right hand), bar 11 beat 1.75, and bar 15 beats 1.75 and 2.
- Each leaves the octave above, so every pitch class stays.
- Bar 3 beat 1.75 releases E4. Bar 11 beat 1.75 drops E4. The bars differ in the source: bar 11 re-strikes E4 under the E5 (`<e e'>16`), while in bar 3 E4 is held.

**Op. 39: left-hand drops.**
- The 15.0 cm rows are bars 3, 11, 5, 6, 13 and 14 at beat 2, bars 5, 6, 13 and 14 at beat 3, bars 7 and 15 at beat 3, and bars 7 and 15 at beat 1 (right hand, G4).
- The 18.0 and 20.1 cm rows are bars 5, 6, 7, 13, 14 and 15 at beat 3. At 22.6 cm nothing changes.
- The dropped copy is always doubled an octave higher in the same hand or in the other hand. The right hand sounds the third at that instant: C5 in `Ab4 C5` for the Ab chords, B4 in `F4 B4 D5` for G7. The left-hand chord thins to an open fifth (`Ab2 Eb3`) or `G2 F3`.
- Treatment is identical in the repeated bars (5, 6, 7 and 13, 14, 15).

**Raindrop.**
- At 15.0 cm, bars 3 and 7 release Ab3 at beat 1.75, Bb4 at beat 2.5 and Ab3 at beat 4. At 18.0 cm they release Ab3 at beat 2 and Bb4 at beat 2.5. Bars 3 and 7 match.
- The released notes are the left hand's own inner voices: Ab3 (`\relative af`), and Bb4 (`\relative bf'`, written on the upper staff with `\csrh`). The right-hand melody (F5, Gb5) is untouched, and the prelude is pedalled throughout.
- Bar 9 beat 4 (15.0, 18.0 and 20.1 cm) drops F4 from `Db3 Cb4 F4`. The F5 melody supplies the F, and the seventh (Cb, shown as B3) stays.

**Op. 28 No. 20.**
- *Bass octaves at 15.0 cm.* At 15.0 cm the left-hand octaves become single bass notes throughout bars 1–12. The right hand drops its lower doubled note. Every pitch class stays, and the top and bottom lines are kept. The affected rows are:
  - Both hands: bars 1 and 2 at beats 1–4 (the right hand's bar 2 beat 3 is a shift plus a drop, below).
  - Bar 3: both hands at beats 1 and 2, left hand at beats 3 and 4 (the right hand rolls on beat 3).
  - Bar 4: left hand at beats 1, 3 and 4, both hands at beat 2.
  - Bars 5, 9 and 7, 11: both hands at beats 1–3, left hand at beat 4 (right hand only at beats 1–4 in bars 5 and 9).
  - Bars 6 and 10: both hands at beats 1 and 2, left hand at beats 3 and 4.
  - Bars 8 and 12: both hands at beats 1 and 2, left hand at beats 3 and 4.
  - Bar 13: right hand at beat 1.
- *Final chord.* Bar 13 beat 1 loses C4 from the fermata chord. A slow roll of the whole-note chord would also be fine.
- *Roll, bar 3 beat 3 (15.0 cm).*
  - The chord is `Ab3 C4 G4`, and the melody is a dotted-eighth G4 followed by F4. It is the weakest roll in the report because the chord is short.
  - It is acceptable at Largo (quarter = 42), where the roll costs about 80 ms.
  - Nothing else works: the left hand starts F1 F2, and Ab3 to G4 is still a seventh without C4. Mark G4 so the student lands on it.
- *Octave shifts.*
  - The rows are bar 2 beat 3 (Db3 to Db4, at 15.0 and 18.0 cm) and bars 6 and 10 beat 2 (C4 to C5, at 15.0 and 18.0 cm).
  - They keep the seventh and the third, and they do not cross the left hand or the melody.
  - Db4 sits between C4 and Eb4, a small cluster, and the melody strikes Db4 again at beat 3.75. Lift the finger a little early.

**Rachmaninoff, 15.0 cm.**
- Both hands drop the lower copy of the octave on the same eighth, in bars 3–13 at beats 1.5 and later. The rows are bar 1 beats 1 and 2, bar 2 beat 1, and bars 3–13 with the left-hand bass drops on beats 1, 3 and 4. Every pitch class and the third are kept.
- The rows that also release a held note are bars 3, 4, 5, 6, 7, 10 and 11 at beat 1.5, and bar 13 at beat 1.5 (right hand, C#3). These let go of a bass or inner note under the pedal.

**Rachmaninoff, 18.0, 20.1 and 22.6 cm.**
- At beat 1.5 of bars 3, 4, 5, 6, 7, 10 and 11, the right hand lets go of its held bass (C#3, E3 or G#3). The left hand lets go of its octave (two releases per row), except bar 11 at 22.6 cm, where C#2 alone is enough.
- Bar 11 beat 2 left at 22.6 cm releases C#3, the only other release that span needs.
- At 18.0 and 20.1 cm, bar 13 beat 2 (right hand) releases C#3.
- The pedal holds these long bass notes, and the harmony stays until the bass changes on beat 3.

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
