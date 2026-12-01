> This is not the current review. It is the voicing-reviewer run with the first updated prompt (the one round 6 used, which had two extra criteria: reject a pedal release of the right hand's melody, and reject a lowest note taken early where it lands on the previous chord) on the report as it is after the engine fixes. It rejects 19 rows: the 16 Brahms Op. 118 releases of D5 and the 3 Chopin Op. 28 No. 20 early lowest notes. Round 7 (`voicing-review.md`) used the final prompt, which describes the engine's moves and leaves out those two criteria, and rejects none. The two views are why "REJECTED: 0" in round 7 is not the whole story.

# Voicing review

I reviewed `docs/review/change-report.md` (about 362 rewritten chords across the five samples at 15.0, 18.0, 20.1 and 22.6 cm). I read every row against the LilyPond sources for the Brahms Intermezzo, the Chopin Prelude No. 20 and the Rachmaninoff RH voices. I didn't re-run `npm run report`, because the report looks current: its move counts match its rows. I rejected 19 rows. The rest I accept, some with comments.

## Rejected changes

### Intermezzo, Op. 118 No. 2 (brahms-op118-no2)

The source has `<fis d'>2` / `<a d'>2` in the top voice, an octave up from the written pitch. The RH therefore holds F#4 or A4 together with D5 for a half note, and D5 is the top note of the tune. The lower voice then plays `fis8[( d8) \m a,8( fis,)]`. In bars 5 and 13 it is `a8[( d8) \m a,8( fis,)]`. That is D4, then A3 and F#3, with the last two printed on the bass staff. The LH holds a long A1 or F#2 under the harmony, which does not change until beat 3.

The engine lets go of D5 under the finger, so the melody note is carried by the pedal alone. A teacher would not write that. The fix is the same in every row below. Strike the bass with the LH, leave it to the pedal, and give the LH the D4-A3-F#3 figure, which is printed in the bass clef. At 15.0 cm, D4 is the first note of that figure. In bars 1 and 9 the descending figure, by the source, starts with F#4 and D4 in the top voice.

#### 15.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 1 | 1.5 | right | D4, with held F#4 D5 -> D4, D5 released | release held note to pedal | The released D5 is the melody, the top of the half-note chord. | Strike A1 with the LH and pedal it. Give the LH D4-A3-F#3. Leave D5 under the finger. |
| 5 | 1.5 | right | D4, with held A4 D5 -> D4, D5 released | release held note to pedal | The released D5 is the melody. | Same as bar 1. |
| 9 | 1.5 | right | D4, with held F#4 D5 -> D4, D5 released | release held note to pedal | The released D5 is the melody. | Same as bar 1. |
| 13 | 1.5 | right | D4, with held A4 D5 -> D4, D5 released | release held note to pedal | The released D5 is the melody. | Same as bar 5. |

#### 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 1 | 2 | right | A3, with held F#4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. The A3-D5 eleventh is a symptom of the hand giving the bass-staff figure to the wrong hand. | The LH plays A3 and F#3 over the pedalled A1. Keep D5 under the finger. |
| 5 | 2 | right | A3, with held A4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. | LH plays A3 and F#3. |
| 9 | 2 | right | A3, with held F#4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. | LH plays A3 and F#3. |
| 13 | 2 | right | A3, with held A4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. | LH plays A3 and F#3. |

#### 20.1 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 1 | 2 | right | A3, with held F#4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. | LH plays A3 and F#3 over the pedalled A1. |
| 5 | 2 | right | A3, with held A4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. | Same. |
| 9 | 2 | right | A3, with held F#4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. | Same. |
| 13 | 2 | right | A3, with held A4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. | Same. |

#### 22.6 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 1 | 2 | right | A3, with held F#4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. A hand of 22.6 cm still cannot reach the A3-D5 eleventh. | LH plays A3 and F#3 over the pedalled A1. |
| 5 | 2 | right | A3, with held A4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. | Same. |
| 9 | 2 | right | A3, with held F#4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. | Same. |
| 13 | 2 | right | A3, with held A4 D5 -> A3, D5 released | release held note to pedal | The released D5 is the melody. | Same. |

### Waltz in A-flat, Op. 39 No. 15 (brahms-op39-no15)

None at 15.0, 18.0, 20.1 or 22.6 cm (22.6 has no changes).

### Prelude in D-flat, Op. 28 No. 15 "Raindrop" (chopin-op28-no15)

None at 15.0, 18.0, 20.1 or 22.6 cm (22.6 has no changes).

### Prelude in C minor, Op. 28 No. 20 (chopin-op28-no20)

Bars 2 and 3 in the source:
- Bar 2: `<ef af c ef>4\( <f af df f> << { <c' ef>8. <bf df>16 } \\ { <df, ef g>4 } >> <c ef af c>4\)`.
- Bar 3: `<d f b d>4 <e g bf c e> << { g'8. f16 } \\ { <af, c>4 } >> <g c ef>4`.

Each chord on beats 1 and 2 is a legato quarter note, under a phrasing slur, at Largo ♩=42. "Lowest note early" plays the bottom note a sixteenth before beat 3, while the beat-2 chord is still under the fingers. The hand cannot hold that chord and also reach the early note. The new note also sounds against the beat-2 chord.

#### 15.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 | 3 | right | Db3 Eb3 G3 C4 Eb4 -> Db3 G3 C4 Eb4, with Db3 taken early | drop doubled octave, lowest note early | The drop of Eb3 is fine. The early Db3 lands on the beat-2 chord, which is still Ab3 Db4 F4 under the fingers. Db3 to F4 is a tenth, far past 15.0 cm. The beat-2 chord must be cut short, which breaks the slur. | Keep the drop of Eb3. Roll Db3 G3 C4 Eb4 quickly from the bottom on beat 3. The dotted eighth lasts about a second at Largo. Keep Db3 (the seventh), G3 (the third) and the top Eb4. |
| 3 | 3 | right | Ab3 C4 G4 -> Ab3 C4 G4, with Ab3 taken early | lowest note early | Ab3 sounds a sixteenth early against G3 Bb3 C4 E4, the beat-2 C7 chord still held. Ab against G and Bb is a cluster, and it smudges the dominant just before it resolves to F minor. | Roll Ab3-C4-G4 from the bottom on the beat, with G4 (melody) last. Ab3 is the third of F minor and must stay. |

#### 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 | 3 | right | Db3 Eb3 G3 C4 Eb4, Db3 taken early | lowest note early | At 18.0 cm the beat-2 chord F3 Ab3 Db4 F4 is whole (the octave fits). Db3 against F4 is a tenth, so the early note cannot be played with the chord held. It also cuts the slurred chord short. | Roll the five-note chord on beat 3, or drop the doubled Eb3 and roll Db3 G3 C4 Eb4. |

#### 20.1 cm and 22.6 cm

None (no changes at either span).

### Prelude in C-sharp minor, Op. 3 No. 2 (rachmaninoff-op3-no2)

None at 15.0, 18.0, 20.1 or 22.6 cm. See the pedal comments below.

## Accepted with comments

- **Intermezzo Op. 118 No. 2, rolls (bars 2 and 10, beat 1, at 15.0, 18.0 and 20.1 cm).** The F#4 A5 chord is a half note and the source marks it `\arpeggio`. The roll is what Brahms wrote.
- **Intermezzo, other releases.** I accepted bar 1 and 9 beat 2.5 (F#4 released), bars 5 and 13 beat 2 and 2.5 (A4 released), bar 3 beat 1.75 (E4), and bars 8 and 16 beat 2.5 and 2 (E2 bass) at 15.0 cm. I also accepted bar 15 beat 3.5 (A3 released). The harmony does not change under them, and the released note is an inner or bass note. Mark "pedal down, change at beat 3 (bars 1, 5, 9, 13) or at the bar line".
- **Intermezzo, bar 15 beat 1.5 and 2.5 (15.0 cm).** G#2 and A2 are bass notes under a changing RH. The pedal also keeps the dotted-eighth chord alive for a sixteenth longer. This is acceptable in this legato piece, but the student should half-pedal.
- **Waltz Op. 39 No. 15, bar 5, 6, 13, 14 beat 3 (every span ≥15.0) and bar 7 and 15 beat 3.** The LH drops C4 or B3. The same pitch class sounds in the RH (C5, B4) in the same beat, so the third is still there. The LH becomes a bare fifth. Tell the student the RH carries the third.
- **Waltz, other rows.** All drops of an octave doubling at 15.0 cm (bars 3, 5, 6, 7, 11, 13, 14, 15) keep root, third and seventh.
- **Raindrop (bars 3 and 7, beats 1.75, 2, 2.5, 4 at 15.0 and 18.0 cm).** Ab3 and the inner Bb4 are held by the pedal under an unchanged Db harmony. This is the dominant pedal Chopin means. Bar 9 beat 4 drops the F4 doubling of the F5 melody and keeps the seventh (Cb/B3).
- **Prelude No. 20 at 15.0 cm.** All "drop doubled octave" rows keep the third and seventh (checked on bars 1-13). The LH loses its bass octave in most chords. Tell the student this is deliberate.
- **Prelude No. 20, bar 2 beat 3.75 (15.0 cm).** Releasing Db3 (the seventh) to the pedal is fine.
- **Prelude No. 20, octave shifts at bars 6 and 10 beat 2 (15.0 and 18.0 cm).** C4 moves to C5. It resolves down to B4 on beat 3, which is smoother than the original leap. The top D5 is unchanged.
- **Prelude No. 20, bar 13 beat 1 (15.0 cm).** The final chord (fermata) drops C4. A roll would also be fine.
- **Rachmaninoff.** The source has no pedal marks, but the long C#1 C#2 C#3 (and E, G#) bass notes cannot be held with the hand that is also playing the chords. Pedalling them is what any teacher writes. Mark "pedal down from beat 1.5, change at beat 3 before the staccato A-G#". All drops of doubled octaves keep the third and seventh in one of the hands.

## Summary

REJECTED at 15.0 cm: 6
REJECTED at 18.0 cm: 5
REJECTED at 20.1 cm: 4
REJECTED at 22.6 cm: 4
REJECTED in brahms-op118-no2: 16
REJECTED in brahms-op39-no15: 0
REJECTED in chopin-op28-no15: 0
REJECTED in chopin-op28-no20: 3
REJECTED in rachmaninoff-op3-no2: 0
REJECTED: 19
