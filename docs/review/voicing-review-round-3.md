# Voicing review

I reviewed `docs/review/change-report.md` as it stands (spans 15.0, 18.0, 20.1 and 22.6 cm, conventional keyboard) and did not regenerate it. It lists 280 changes: Brahms Op. 118 No. 2 has 18, the Brahms Waltz Op. 39 No. 15 has 30, Raindrop has 4, the Chopin C minor prelude has 86, and the Rachmaninoff prelude has 142. I read each piece's LilyPond source and the sample XML for Chopin bar 3. Every row was checked, and I grouped identical decisions. I also read `src/engine/rewriter.ts` to see why the engine chose some moves.

## Rejected changes

### Brahms, Intermezzo Op. 118 No. 2
None.

### Brahms, Waltz Op. 39 No. 15
None.

### Chopin, Prelude Op. 28 No. 15 (Raindrop)
None.

### Chopin, Prelude Op. 28 No. 20 (C minor)

#### 15.0 cm

| Bar | Beat | Hand | Change (original -> rewritten) | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 | 3 | right | Db3 Eb3 G3 C4 Eb4 -> G3 C4 Db4 Eb4 | octave shift (Db3 to Db4), drop doubled octave (Eb3) | The chord is Eb7 with a added sixth (Db is the seventh, G the third), over Eb1 Eb2 in the left hand. Db3 belongs to the held lower voice. The source reads `<ef af c ef>4\( <f af df f> << { <c' ef>8. <bf df>16 } \\ { <df, ef g>4 } >> <c ef af c>4`. The shift puts that Db into the middle of the melody dyad, giving a C4-Db4-Eb4 semitone cluster under the melody Eb4. The 16th at beat 3.75 (Bb3 Db4) strikes the same Db4 key again while the shifted note is still held. That breaks the lower voice, and the engine does not check for it. | Keep Db3 in the low voice and drop only the doubled Eb3. The Db3 to Eb4 stretch is still over at this span, so write the chord as printed. Add a note to take Db3 slightly early with the pedal down. The left hand starts Eb1 Eb2 on this beat and cannot take it. |
| 3 | 3 | right | Ab3 C4 G4 -> Ab3 C4 G4 | roll | The reason is the engine's last resort ("No other move fits... roll it"). The chord is a quarter-note chord. The notes are an Ab3 C4 quarter under a G4 dotted eighth that moves to F4 on the 16th. This is the Largo march in 4/4, with slow chords on every beat. A printed roll on one chord breaks that texture, which is why the Chopin C minor prelude is a case where rolls are rejected. The left hand starts F1 F2 and is not free to take Ab3. | Nothing narrows Ab3 to G4 (a major seventh) without losing the F minor third or the melody. Leave it as printed and tell the student to take Ab3 a little early with the pedal, with no roll mark. |

#### 18.0 cm

| Bar | Beat | Hand | Change (original -> rewritten) | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 | 3 | right | Db3 Eb3 G3 C4 Eb4 -> Eb3 G3 C4 Db4 Eb4 | octave shift (Db3 to Db4) | Same defect as at 15.0 cm. Db4 lands between C4 and Eb4 of the melody dyad and is re-struck by the 16th Db4 at beat 3.75. The lower voice Db3 Eb3 G3 loses its seventh. | Keep Db3 low and drop the doubled Eb3. Add a note to take Db3 slightly early with the pedal down. |

#### 20.1 cm
None.

#### 22.6 cm
None.

### Rachmaninoff, Prelude Op. 3 No. 2
None.

## Accepted with comments

- **Brahms Op. 118, bars 2|1 and 10|1 (rolls at all spans where listed).** The source marks both `<fis a'>2\arpeggio` on a half note. Tell the student to play the A1 bass first, then spread F#4 to A5.
- **Brahms Op. 118, bars 11|1.75 and 15|1.75.** The lower E4 of a short 16th is dropped. The other hand is holding or playing at that moment, so it is not free. E5 and the tune stay.
- **Brahms Op. 118, other drops at 15.0 cm.** These are all lower octave doublings (bars 3|2, 6|1, 7|2, 8|1, 8|2, 11|2, 14|1, 15|2, 16|1, 16|2), and the repeated bars are treated alike. Pitch classes and the top note are unchanged.
- **Waltz 39, bars 5|3, 6|3, 13|3, 14|3 (all spans).** The left hand loses C4, the third of Ab, but the right hand plays C5 on the same beat. At 22.6 cm the stretch is a tenth starting on a black key (Ab2 to C4), so the change is borderline but acceptable.
- **Waltz 39, bars 7|3 and 15|3.** B3 moves down to B2, giving G2 B2 F3. It keeps root, third and seventh. A teacher may prefer to omit B3, since the right hand plays B4 on that beat. The B (leading tone) then resolves to C in the right hand.
- **Waltz 39, other drops.** Bars 3|2, 11|2, 5|2, 6|2, 13|2, 14|2, 7|1 and 15|1 drop doubled octaves and are consistent with their repeats.
- **Raindrop bar 9|4 (all spans).** The left hand drops F4, and the right hand has F5 on beat 4, so the Db7 third still sounds. A roll would have been wrong in this moving eighth-note texture.
- **Chopin C minor, bars 6|2 and 10|2 (15.0 and 18.0 cm).** C4 moves up to C5. This is a single-voice chord and nothing collides. The C5 sits just under the melody D5, so mark it for the student. Bars 5-8 and 9-12 are treated identically.
- **Chopin C minor, bass octave drops.** The octave drops (left-hand C2 C3 becomes C2 and so on) are standard. Mark "bass octave optional" if the student's hand grows.
- **Rachmaninoff 15.0 cm (all 142 rows).** Every change drops the lower copy of an octave doubling, in either hand. The top note and the bass are unchanged, no hand-offs are made, and no rolls are added. Repeated bars match.

## Summary

REJECTED: 3
