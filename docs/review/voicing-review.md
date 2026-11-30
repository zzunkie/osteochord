# Voicing review

I reviewed `docs/review/change-report.md` as it stands, at spans 15.0, 18.0, 20.1 and 22.6 cm on the conventional keyboard. I did not regenerate it, because the shell is blocked here, so I could not run `npm run report`. I checked all 280 changes: Brahms Op. 118 No. 2 has 18, Brahms Waltz Op. 39 No. 15 has 30, Raindrop has 4, Chopin C minor has 86 and Rachmaninoff has 142. I read each LilyPond source, plus `docs/research/hand-span.md`, `src/reach/` and `docs/review/voicing-review-round-3.md`. The change counts match round 3, so the only rows that differ are the two bar 2 beat 3 rows and the 15.0 cm bar 3 beat 3 row in the C minor prelude.

## Rejected changes

### Brahms, Intermezzo Op. 118 No. 2
None at 15.0, 18.0, 20.1 or 22.6 cm.

### Brahms, Waltz Op. 39 No. 15
None at 15.0, 18.0, 20.1 or 22.6 cm.

### Chopin, Prelude Op. 28 No. 15 (Raindrop)
None at 15.0, 18.0, 20.1 or 22.6 cm.

### Chopin, Prelude Op. 28 No. 20 (C minor)
None at 15.0, 18.0, 20.1 or 22.6 cm.

### Rachmaninoff, Prelude Op. 3 No. 2
None at 15.0, 18.0, 20.1 or 22.6 cm.

## Accepted with comments

**C minor: "lowest note early" (bar 2 beat 3 right hand at 15.0 and 18.0 cm, bar 3 beat 3 right hand at 15.0 cm).** These rows now carry the advice I gave in round 3: keep the low note, take it slightly early with the pedal, and print no roll sign. All three notes of the chord stay, the top note (Eb4 at bar 2, G4 at bar 3) stays on the beat, and the left hand is not touched.
- **Bar 2 beat 3 (Db3 Eb3 G3 C4 Eb4).**
  - This is Eb7 over Eb1 Eb2, with Db as the seventh and G as the third.
  - At 15.0 cm the engine also drops Eb3, which doubles Eb4. That drop is needed because Eb3–Eb4 is an octave and does not fit at 15.0 cm. At 18.0 cm the octave fits, so only the early note is used. The two spans are treated consistently.
  - The early Db3 is the root of the beat 2 Db chord, so it does not clash.
  - Mark it "Db3 a hair early, pedal down, change the pedal after the chord".
  - The chord is a slow quarter at quarter = 42, so this is no more intrusive than a roll would be.
- **Bar 3 beat 3 (Ab3 C4 G4, 15.0 cm only).**
  - Ab3 to G4 is a major seventh and nothing else narrows it. The left hand starts F1 on that beat, so it is not free. C4 is the only note that could be omitted, and that would not help. Ab3 is the third of F minor and G4 is the tune.
  - The early Ab3 lands on top of the C7/E chord from beat 2, and it rubs against G3 for an instant. Tell the student to keep it very short and to change the pedal on the beat.

**C minor, bars 6 beat 2 and 10 beat 2 (octave shift, C4 up to C5, at 15.0 and 18.0 cm).**
- The chord is a French sixth over Ab2. Ab, the C and the F# that defines the chord all stay, and the top note D5 does not move.
- C5 is not struck again during that quarter, so the new octave-shift rule does not apply.
- Bars 6 and 10 are treated alike, and so are 15.0 and 18.0 cm. Mark that the C now sits just under the tune.

**C minor, drops of the lower octave copy in both hands at 15.0 cm.**
- Every bass octave (C2 C3 becomes C2, and so on) loses its upper copy and the lowest note stays.
- Every right-hand chord loses its lowest doubled note and the top note stays.
- Bars 5–8 and 9–12 are treated identically.
- Mark "bass octave optional" for a growing hand.

**Waltz, bars 7 beat 3 and 15 beat 3 (15.0, 18.0 and 20.1 cm).**
- G2 F3 B3 becomes G2 B2 F3. Root, third and seventh all stay, and B2 does not cross or collide with the right hand.
- G2 and B2 form a close third in the low register, which sounds muddy. The right hand plays F4 B4 D5 on the same beat, so a teacher would more likely leave out B3. I accept it as written, as in round 3, and the teacher can choose either.

**Waltz, bars 5, 6, 13 and 14 beat 3 (all spans).**
- C4 is dropped from Ab2 Eb3 C4, and the right hand plays Ab4 C5 on the same beat, so the third still sounds.
- At 22.6 cm the chord is a tenth starting on a black key (Ab2 to C4), which needs about 22.75 cm by the engine's own formula. That is 0.15 cm more than the span, and it is only a quarter-note weak-beat chord. A teacher would probably write the chord as printed, so this is borderline, but the change is small and harmless.
- Raindrop bar 9 beat 4 (Db3 B3 F4 becomes Db3 B3) has the same borderline case at 22.6 cm. F5 is the tune on that beat, so the Db7 third still sounds and the texture is moving eighths, where a roll would have been wrong.

**Waltz, other drops (bars 3, 11, 5, 6, 13 and 14 beat 2, and bars 7 and 15 beat 1).** These remove the lower copy of an octave doubling, keep the tune and bass, and repeat consistently.

**Brahms Op. 118, bars 2 beat 1 and 10 beat 1 (rolls at 15.0, 18.0 and 20.1 cm).**
- The source marks both `<fis a'>2\arpeggio`, and the left hand starts A1 on that beat, so it is not free.
- Tell the student to play A1 first, then spread F#4 to A5.
- There is no change at 22.6 cm.

**Brahms Op. 118, 15.0 cm drops.**
- The listed rows are bars 3, 7 and 11 beat 2 with 11 beat 1.75, 6 and 14 beat 1, and 8 and 16 beat 1 and 2.
- Bars 15 beat 1.75 and 15 beat 2 are two further rows, and C5 (B#4) stays in both.
- Each drops the lower copy of an octave doubling. The lower note of the 16ths at bars 11 and 15 beat 1.75 is also dropped, and the other hand is busy there anyway.
- Pitch classes and the top note are unchanged, and repeated bars (3, 7, 11, 15 and 6, 14, 8, 16) are treated alike.

**Rachmaninoff 15.0 cm (all 142 rows).**
- Every change drops the lower copy of an octave doubling in either hand, in the quiet staccato (ppp) chords.
- The tune and the bass are unchanged, and the combined chord still has its root, third and fifth in each bar.
- There are no hand-offs and no rolls.
- Bars 3–13 repeat with the same rows.

## Summary

REJECTED: 0
