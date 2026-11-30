# Voicing review

I reviewed `docs/review/change-report.md` (OsteoChord rewrite engine, 15.0, 18.0 and 20.3 cm spans). I read the file first and then ran `npm run report` once to regenerate it. The row counts and the file tail matched what I had read. I checked all 271 report rows: Brahms 18, Chopin Raindrop 25, Chopin C minor 86, Rachmaninoff 142. I read the LilyPond sources for the texture around each change. Staff-1 notes in the Raindrop report are the left-hand voice, so I counted them as left-hand notes (see that section).

Three findings apply to many rows:

- **Every "roll, omit" row has a roll that does nothing.** The chord still needed the omit afterwards, so the roll is noise. In most rows dropping the doubled note alone fits the chord.
- **The engine never uses "drop doubled octave".** It labels the same note removal as "omit", after a roll.
- **Hand-offs to a busy hand.** Several hand-offs go to a hand that is holding or playing something at that moment.

## Rejected changes

### Brahms, Intermezzo Op. 118 No. 2

Source texture: 3/4 time, dolce and legato, with a slow pulse. The right hand is voice 1 (melody on top) plus an inner voice 2. The left hand has a continuous moving line in voices 3 and 4.

#### 15.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 and 10 | 1 | right | F#4 A5 -> A5 | roll, omit | The source writes `<fis a'>2\arpeggio` (half note, arpeggio marked). The roll is correct, but the omit is not. F#4 is the third of the D-major harmony. The left hand arpeggiates `a,,8[( d) a,( fis,)] d,( d)`, and its F#2 does not arrive until beat 2.5. Without F#4 the downbeat is a bare A5 over A1. The chord is only a two-note tenth, so the interval alone is too wide. | Keep both notes and play the tenth as the printed arpeggio, bottom to top. The left hand is busy with A1, so no hand-off. |
| 3 | 2 | right | E4 A4 E5 -> A4 E5 | roll, omit | E4 is a doubled E, so omitting it is fine. The roll does not make the chord fit (it needed the omit anyway). On a slow dolce beat the roll only adds noise. | Drop E4 only. The left hand starts C#3 E3 here, so the third is still sounding. |
| 6 and 14 | 1 | right | A4 B4 F#5 A5 -> B4 F#5 A5 | roll, omit | A4 doubles the A5 melody note. The A is the seventh of B7/D#, and A5 still carries it. The roll does nothing. | Drop A4 only. |
| 7 and 15 | 2 | right | E4 C#5 E5 -> C#5 E5 (bar 15: E4 C5 E5 -> C5 E5) | roll, omit | E4 is doubled by E5. C#5 (bar 15: B#4, the leading tone) is kept. The roll does nothing. | Drop E4 only. |
| 8 and 16 | 1 | right | A3 D#4 A4 -> D#4 A4 | roll, omit | A3 is the lower of a doubled A. D#4 (chromatic) and the melody A4 stay. A slurred quarter chord after the arpeggio does not need a roll. | Drop A3 only. |
| 11 | 2 | right | E4 G#4 E5 -> G#4 E5 | roll, omit | E4 is doubled. The roll does nothing. | Drop E4 only. |
| 8 | 2 | right | G#3 E4 G#4 -> E4 G#4, left hand takes G#3 | hand off | The left hand is holding E2 (`e,2`) and B2 (`e,8( b,4 e8)~ e4`). Adding G#3 makes E2-B2-G#3, which spans a tenth from E2. That cannot be held at 15 cm. | Drop the doubled G#3. G#4 (the melody) and E4 stay. |
| 11 | 1.75 | right | E4 E5 -> E5, left hand takes E4 | hand off | The left hand holds B3 (`<d f gis>8[( b)]`, the B3 eighth runs from 1.5 to 2). It is mid-line and starts a chord on beat 2. Putting a sixteenth E4 in the middle of that moving line breaks it. | Drop E4. E5 is the melody and is kept. |
| 15 | 1.75 | right | E4 C5 E5 -> C5 E5, left hand takes E4 | hand off | The left hand holds G#2 (`gis,` quarter) and G#3 (`gis` eighth). Adding E4 means holding G#2 while reaching E4, a thirteenth. That is impossible. | Drop E4 (doubled by E5). |
| 16 | 2 | right | G#3 E4 G#4 -> E4 G#4, left hand takes G#3 | hand off | The left hand holds E2 (`e,2`) and plays E3 on this beat. With G#3 added it spans E2 to G#3, a tenth. | Drop the doubled G#3. |

#### 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 and 10 | 1 | right | F#4 A5 -> A5 | roll, omit | Same as 15.0 cm. The source has the arpeggio sign, and the omit removes the third of D. | Rolled tenth, both notes kept. |

#### 20.3 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 and 10 | 1 | right | F#4 A5 -> A5 | roll, omit | Same reason. A tenth rolled at 20.3 cm is ordinary playing and the notation already asks for it. | Roll only. |

### Chopin, Prelude Op. 28 No. 15 ("Raindrop")

In the source the left-hand voice (`sIlh`) writes some notes on the treble staff with `\csrh` (`\change Staff = "rh"`). The sample puts them on staff 1, so the report treats them as right-hand chord notes. They are left-hand notes:

- Bar 3: `\csrh gf8[ \cslh af,16 \csrh af' ...`, `\relative c' { \csrh c2. }`, and `\csrh <df af'> \cslh af` on beat 4.
- Bar 4: `\csrh af8 \cslh af, \csrh gf' \cslh af, \csrh <df f> \cslh af \csrh <c gf'> \cslh af` and `\csrh c2`.
- Bars 7 and 8 repeat this pattern.

The right hand plays only the single melody note (Eb5, F5 or Db5). So the "right-hand chord" is not a chord for the right hand. The "other hand starts nothing" column is wrong, because the left-hand voice itself starts these notes.

| Span | Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|---|
| 15.0, 18.0, 20.3 | 3 and 7 | 1 | right | C4 Gb4 Eb5 -> Gb4 Eb5, left hand "takes" C4 | hand off | The left hand already plays C4 (`c2.`) and Gb4 (`gf8`). Nothing new is handed over, and the right hand only has Eb5. | Play as written. The left hand plays C4 and Gb4 as printed. |
| 15.0, 18.0, 20.3 | 4 and 8 | 1 | right | C4 Ab4 F5 -> Ab4 F5, left hand takes C4 | hand off | Same. C4 is `\csrh c2` and Ab4 is `\csrh af8`, both left-hand voice. | Play as written. |
| 15.0 only | 4 | 3 | right | Db4 F4 Db5 -> F4 Db5, left hand takes Db4 | hand off | `\csrh <df f>` is the left hand's own Db4 F4. The right hand only plays Db5. | Play as written. |
| 15.0, 18.0, 20.3 | 4 | 4 | right | C4 Gb4 Eb5 -> Gb4 Eb5, left hand takes C4 | hand off | `\csrh <c gf'>` is a left-hand chord. The right hand only plays Eb5, the start of the 7-in-2 run. | Play as written. |
| 15.0, 18.0, 20.3 | 3 and 7 | 4 | right | Db4 Ab4 F5 -> Ab4 F5, left hand takes Db4 | hand off | `\csrh <df af'>` is the left hand's. The report says the left hand holds Ab3. If the left hand's own Ab3-Db4-Ab4 is too wide, that is the left hand's problem, and only at 15.0 cm. At 18.0 and 20.3 cm the octave Ab3-Ab4 is reachable. | At 18.0 and 20.3 cm, play as written. At 15.0 cm, drop the doubled Ab4 or Ab3 from the left-hand voicing. |
| 15.0 only | 9 | 4 | left | Db3 B3 F4 -> same notes, rolled | roll | This is an eighth-note chord (`<df, cf' f>`) inside the continuous eighth-note ostinato `af,8 af' ef' af, <cf ef> af <df, cf' f> df'`. Rolling it smears a fast passage. | The F4 is the third of Db7, and the right hand starts F5 on this beat, so F is still sounding. Write Db3 Cb4 and let the melody F5 supply the F. |
| 18.0, 20.3 | 9 | 4 | left | Db3 B3 F4 -> Db3 B3, right hand takes F4 | hand off | The right hand starts F5 (the melody `f4`) on this beat, so it is not free. F4+F5 is an octave in the melody hand, which is considered an outer-edge stretch at 18.0 cm. It is not an ordinary voicing. | Same as above: omit F4 because the melody F5 covers the third. |

### Chopin, Prelude Op. 28 No. 20 (C minor, "Largo", quarter = 42)

Source texture: a funeral march. There is a chord on every beat in both hands, the left hand has octaves `<c c'>`, `<f, f'>` and so on, and the pedal changes every beat. This is the repeated-chord, march-like texture where rolling changes the character. Every roll below is rejected for that reason. Most of the omits are fine on their own.

#### 15.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 1: 1, 2, 3, 4. 2: 1, 2, 4. 3: 1, 2. 4: 2. 5: 1, 2, 3, 4. 6: 1. 7: 1, 2, 3. 8: 1, 2. 9: 1, 2, 3, 4. 10: 1. 11: 1, 2, 3. 12: 1, 2 | as listed | right (30 rows) | Each drops the lower of a doubled note, e.g. 1/1 G3 C4 Eb4 G4 -> C4 Eb4 G4, 1/3 G3 B3 Eb4 G4 -> B3 Eb4 G4, 5/1 Eb4 G4 Eb5 -> G4 Eb5, 7/2 Ab3 C4 Ab4 -> C4 Ab4, 11/3 G3 D4 G4 -> D4 G4. | roll, omit | The omitted note is always a doubling, so the harmony is intact and the top line is kept. The roll does not make the chord fit and rolls the march. | Same omit, no roll. |
| 2 | 3 | right | Db3 Eb3 G3 C4 Eb4 -> same, rolled | roll | A five-note march chord with a dotted rhythm (`<c' ef>8.` then a sixteenth in voice 1, `<df, ef g>4` in voice 2). The roll misplaces the dotted rhythm. | Drop the doubled Eb3 and the top-voice C4 as needed. Keep Db3 (the seventh of Eb7, resolving to C3 on beat 4) and G3 (the third). |
| 6 and 10 | 2 | right | C4 D4 Gb4 D5 -> same, rolled | roll | The chord is a sustained-looking quarter in a march, so the roll changes the character. It is a French sixth over Ab. | Drop the doubled D4. Keep C4, F#4 and the melody D5 if the student can manage C4-D5. If not, ask the student to stretch. |
| 3 | 3 | right | Ab3 C4 G4 -> C4 G4 | roll, omit | The left hand is F1 F2, so the chord is F minor. Ab3 is its minor third, and omitting it leaves F with a bare fifth and a ninth. The rule says the third must stay. | Keep Ab3 (the third) and the melody G4. Omit C4, the fifth. |
| 13 | 1 | right | C4 Eb4 G4 C5 -> Eb4 G4 C5 | roll, omit | This is the final chord, a whole note under a fermata, so a roll is correct there. The omit of C4 is not needed, because the chord can be played rolled with all four notes. | Roll the full chord and keep C4. |
| 1: 1, 2, 3, 4. 2: 1, 2, 3, 4. 3: 1, 2, 3, 4. 4: 1, 2, 3, 4. 5: 1, 2, 3, 4. 6: 1, 2, 3, 4. 7: 1, 2, 3, 4. 8: 1, 2, 3, 4. 9: 1, 2, 3, 4. 10: 1, 2, 3, 4. 11: 1, 2, 3, 4. 12: 1, 2, 3, 4 | as listed | left (48 rows) | The left hand plays octaves (C2 C3 -> C2) or a bass plus fifth and octave (1/4 C2 G2 C3 -> C2 G2, 4/1 D2 A2 D3 -> D2 A2). | roll, omit | The omitted note is the upper octave or doubling. The bass is kept, so the omit is fine. The roll is wrong on a quarter-note march octave with pedal changes. | Same omit, no roll. |

#### 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 | 3 | right | Db3 Eb3 G3 C4 Eb4 -> Eb3 G3 C4 Eb4 | roll, omit | Db3 is the seventh of Eb7 and resolves to C3 on beat 4. At 15.0 cm the same chord is rolled and the seventh is kept, so the larger hand loses more than the smaller. The roll also rolls the march. | Drop the doubled Eb3 or Eb4 and keep Db3. |
| 6 and 10 | 2 | right | C4 D4 Gb4 D5 -> D4 Gb4 D5 | roll, omit | C4 defines the French sixth (the third above the Ab bass, or the seventh of D7b5). Omitting it changes the harmony. At 15.0 cm the same chord keeps C4, which is another inconsistency. | Keep C4 and drop the doubled D4 instead. Accept a strained C4-D5. |

#### 20.3 cm

None.

### Rachmaninoff, Prelude Op. 3 No. 2 (C-sharp minor)

Source texture: the left hand plays octaves (`<cs, cs'>`, `<a,, a'>`), and the eighth-note chords sit in both hands, marked `--` and `ppp`. This is the repeated-chord texture where rolling smears the marcato, so I reject all the rolls. The omits themselves are fine: each removes one doubled octave note within the same hand. The remaining chord notes keep every pitch class, and the melody and bass notes are unchanged.

#### 15.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 3: 1.5, 2, 2.5, 3.5, 4.5. 4: 1.5, 2, 2.5, 3.5, 4.5. 5: 1.5, 2, 2.5, 3.5, 4.5. 6: 1.5, 2, 2.5, 3.5, 4.5. 7: 1.5, 2, 2.5, 3, 3.5, 4, 4.5. 8: 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5. 9: 1, 1.5, 2, 2.5, 3.5, 4.5. 10: 1.5, 2, 2.5, 3.5, 4.5. 11: 1.5, 2, 2.5, 3, 3.5, 4, 4.5. 12: 1, 1.5, 2, 2.5 | as listed | right and left (114 rows) | Right-hand chords lose the lower doubled note, left-hand chords lose the upper, e.g. 3/1.5 RH C#4 G#4 C#5 -> G#4 C#5 and LH E3 G#3 E4 -> E3 G#3. | roll, omit | Both hands play marcato eighths at the same time (e.g. bar 3 `<cs' gs' cs>--`). Rolling both smears the interlocking chords, and the roll does not fit the chord anyway. | Same omits, no roll. |
| 1: 1, 2. 3: 3, 4. 4: 3, 4. 5: 3, 4. 6: 3, 4. 9: 3, 4. 10: 3, 4. 13: 3, 4 | as listed | left (16 rows) | Quarter-note bass octaves, accented in the pickup bar and staccato elsewhere (`_.`), e.g. 3/3 A1 A2 -> A1, 5/3 C2 C3 -> C2. | roll, omit | A roll on an accented ff or staccato octave destroys the articulation. | Write A1 alone. The right hand's A3 above it already sounds the octave. |
| 2, 4, 5, 6, 7, 10 | 1 | left (6 rows) | Sustained bass octaves: 2/1 C#1 C#2 -> C#1 (whole note), 4/1 and 5/1 and 10/1 (half notes), 6/1 E1 E2 -> E1, 7/1 G#1 G#2 -> G#1 (whole note). | roll, omit | Two moves on one note. A roll is acceptable on a sustained chord, but the omit then removes the same octave. | Pick one: write the bass note alone (the right hand sounds the octave above), or a pedalled roll only. |
| 12 | 3.5 | right | A3 E4 A4 -> E4 A4, left hand takes A3 | hand off | The left hand starts E3 C#4 on this beat and still holds G2 (staccato octave G2 G3 from beat 3). It is busy, and the result E3 A3 C#4 above a held G2 is a stretch of more than an eleventh. | Drop the doubled A3. |
| 12 | 4.5 | right | G#3 D#4 G#4 -> D#4 G#4, left hand takes G#3 | hand off | The left hand starts D#3 F#3 C4 and holds G#2 and G#3 (octave from beat 4). G#3 is already sounding in the left hand, and adding it duplicates the held note. The left hand cannot hold G#2 and reach C4 as well. | Drop the doubled G#3. |

#### 18.0 cm and 20.3 cm

None (no changes).

## Accepted with comments

The four left-hand hand-offs below are accepted. In each one the report says "R.H. takes X", but the right hand already starts the same pitch at that moment. The result sounds identical to the original: the left hand drops its upper octave note, and the right hand's note stands in for it. I would mark these in the student's score as "left hand bass note only, the right hand has the octave".

| Span | Bar | Beat | Hand | Change |
|---|---|---|---|---|
| Rachmaninoff 15.0 | 11 | 1 | left | C#2 C#3 -> C#2, right hand takes C#3 (right hand already plays C#3, tied whole note) |
| Rachmaninoff 15.0 | 12 | 3 | left | G2 G3 -> G2, right hand takes G3 (written F##3 in the source) |
| Rachmaninoff 15.0 | 12 | 4 | left | G#2 G#3 -> G#2, right hand takes G#3 |
| Rachmaninoff 15.0 | 13 | 1 | left | C#2 C#3 -> C#2, right hand takes C#3 |

## Summary

REJECTED: 267
