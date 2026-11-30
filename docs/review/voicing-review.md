# Voicing review

I reviewed `docs/review/change-report.md` as it stands. I did not run `npm run report`, because the shell is blocked here and the file was present and current. I checked all 280 rows: Brahms Op. 118 No. 2 has 18, Brahms Waltz Op. 39 No. 15 has 30, Raindrop has 4, C minor has 86 and Rachmaninoff has 142. I read the LilyPond sources, `src/reach/reachModel.ts` and `src/reach/geometry.ts`, and `docs/review/voicing-review-round-4.md`.

I could not diff the file against round 4. Instead I compared per-piece and per-span counts and the row lists round 4 names, and they all match. The only rows that differ are the Waltz bar 7 and bar 15 beat 3 left-hand rows at 15.0, 18.0 and 20.1 cm, as you expected.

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

**Waltz, bar 7 beat 3 and bar 15 beat 3, left hand, `G2 F3 B3 -> G2 F3` (15.0, 18.0 and 20.1 cm). This is the changed row.**
- **Source texture.** In `docs/sources/brahms-op39-no15.ly`, bars `%7t` and `%15t` have the right hand as `<<{g f ees4 d} \\ {<g, c>4 <g c> <f b>}>>`. On beat 3 the right hand starts F4 B4 D5 as a quarter, with D5 as the tune. Bars `%7b` and `%15b` give the left hand `<g, f' b>` on the same beat, so the left-hand B3 sounds with the right hand's B4 as a plain octave doubling across hands.
- **Harmony.** The chord is G7: G in the bass, F as the seventh and B as the third. After the rewrite the left hand keeps the root and the seventh (G2 F3). The right hand keeps the third and the seventh doubled (F4 B4 D5), so B stays. The tune is unchanged.
- **Hand rule.** The row is a drop, not a hand-off, and the right hand is not given anything extra. The note it relies on, B4, starts on that beat.
- **Needed and minimal.** G2 to B3 is a white-key tenth. The engine needs 21.6 cm for it, so it does not fit at 15.0, 18.0 or 20.1 cm. G2 F3 is a minor seventh and needs about 14.7 cm, so it fits at all three spans. One drop is enough.
- **Consistency.** Bars 7 and 15 get the same treatment at all three spans. It also matches bars 5, 6, 13 and 14 beat 3, where the left hand's C4 is dropped because the right hand plays C5.
- **Compared with round 4.** This is better than the earlier `G2 B2 F3`, which made a muddy low third (G2 B2). It is the voicing a teacher would write, and it replaces my round 4 comment.
- **Wording.** The reason line says "that note still sounds" without saying B4 is in the right hand. That is clear enough, but the student's copy could mark "B in RH".

**C minor, "lowest note early" (bar 2 beat 3 right hand at 15.0 and 18.0 cm, bar 3 beat 3 right hand at 15.0 cm).** These are unchanged from round 4.
- **Bar 2 beat 3.**
  - The chord is Db3 Eb3 G3 C4 Eb4, an Eb7 with Db as the seventh.
  - Db3 to Eb4 is a ninth that needs 19.3 cm. It cannot be narrowed without losing the seventh.
  - The left hand starts Eb1 Eb2 on that beat, so it is not free.
  - Mark "Db3 a hair early, pedal down".
  - At 15.0 cm, Eb3 is also dropped because it doubles Eb4.
- **Bar 3 beat 3, 15.0 cm.**
  - Ab3 to G4 is a major seventh, about 15.85 cm by the engine's formula.
  - The left hand starts F1 on that beat, and F1 to Ab3 is out of reach.
  - Keep the early Ab3 very short.

**C minor, bars 6 and 10 beat 2 (octave shift, C4 up to C5, at 15.0 and 18.0 cm).** The source is `<c d fs d'>` over Ab2 Ab3, a French sixth. The bass Ab, the C, the D and the F# that defines the chord all stay. The tune D5 does not move. The shift does not cross the left hand, and bars 6 and 10 are treated alike. Mark that C5 now sits just under D5. At 15.0 cm D4 is also dropped, which leaves Gb4 C5 D5.

**C minor, 15.0 cm drops.** Bass octaves lose their upper copy and right-hand chords lose their lowest doubled note. The lowest bass note and the top note stay, and bars 5–8 and 9–12 are treated the same. Bar 13 (the fermata chord, C4 dropped from C4 Eb4 G4 C5) is acceptable. A teacher could also roll it, but the drop loses nothing but a doubling.

**Waltz, bars 5, 6, 13 and 14 beat 3 (all spans).**
- C4 is dropped from Ab2 Eb3 C4, and the right hand plays Ab4 C5 on the same beat, so the third stays.
- At 22.6 cm this is borderline. Ab2 to C4 is a black-key tenth that the engine rates at about 22.75 cm. A teacher might play it as printed, but the change is harmless and consistent.

**Raindrop, bar 9 beat 4, left hand (all spans).**
- Db3 B3 F4 becomes Db3 B3. The source is `<df, cf' f>` in moving eighths, and the right hand plays F5 on the beat, so the third of Db7 stays.
- At 22.6 cm this is the same borderline case as above (about 22.75 cm needed).

**Waltz, other drops (bars 3 and 11 beat 2, bars 5, 6, 13 and 14 beat 2, bars 7 and 15 beat 1).**
- These remove the lower copy of an octave doubling and keep the tune and the bass.
- They are consistent across repeated bars.
- At bars 7 and 15 beat 1 the right hand's G4 is dropped from G4 C5 G5, and G5 stays.

**Brahms Op. 118, bars 2 and 10 beat 1 (rolls at 15.0, 18.0 and 20.1 cm).**
- The source marks `<fis a'>2\arpeggio`, so the roll is the composer's own sign on a half note.
- The left hand starts A1 on that beat, so it is not free for a hand-off.
- Tell the student to play A1 first, then spread F#4 to A5.

**Brahms Op. 118, 15.0 cm drops.**
- Each drops the lower copy of an octave doubling and keeps the top note.
- Where the melody is the printed octave `<e e'>` (bars 11 and 15 at beat 1.75 and 2), E5 stays and E4 goes.
- At bar 15 beat 1.75 and beat 2, B#4 (C5) is kept. It is the leading tone to C#.
- Bars 3, 7 and 11 beat 2, bars 6 and 14 beat 1, and bars 8 and 16 beats 1 and 2 are treated alike.

**Rachmaninoff 15.0 cm (all 142 rows).**
- Each row drops the lower copy of an octave doubling in either hand.
- The bass note, the tune and the harmony stay.
- There are no hand-offs and no rolls.
- At the Lento opening (bar 1 beat 1, A1 A2 becomes A1, the left hand with the right hand's A3 sounding), nothing else fits. A1–A2 and A2–A3 are both octaves that need 17.0 cm, so the drop is the only option.
- Bars 3–13 repeat with the same rows.

## Summary

REJECTED: 0
