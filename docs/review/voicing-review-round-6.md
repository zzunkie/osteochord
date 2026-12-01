# Voicing review

I reviewed `docs/review/change-report.md` and checked all 20 sample/span sections, 481 changed rows in total. Three reads were refused with "Operation not permitted": `docs/sources/README.md`, `brahms-op39-no15.ly` and `chopin-op28-no20.ly`. For those two pieces I judged from the report's columns and the musical texture, not from the LilyPond. Brahms Op. 118, Chopin Op. 28 No. 15 and Rachmaninoff were checked against their sources.

## Rejected changes

### Brahms, Intermezzo Op. 118 No. 2

At bars 1, 5, 9 and 13 the right hand holds a half-note chord whose top note, D5, is the tune. The right-hand second voice then plays a broken chord underneath it. The source writes it `fis8[( d8) \m a,8( fis,)]` (D4, then A3 and F#3 on the lower staff). Every span releases the tune note D5 to the pedal so the broken chord can sound.

#### 15.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 1 | 1.5 | right | D4, with F#4 D5 held -> D4; D5 released | release held note to pedal | The released note is the melody (D5 of `<fis d'>2`). The tune is meant to ring under the finger. | Keep D5 and F#4 down. The left hand takes D4, A3 and F#3, with A1 kept by the pedal. |
| 5 | 1.5 | right | D4, with A4 D5 held -> D4; D5 released | release held note to pedal | Same: D5 of `<a d'>2` is the tune. | Same as bar 1. The left hand takes D4, A3 and F#3. |
| 9 | 1.5 | right | D4, with F#4 D5 held -> D4; D5 released | release held note to pedal | Same as bar 1 (`<fis d'>2`). | Same as bar 1. |
| 13 | 1.5 | right | D4, with A4 D5 held -> D4; D5 released | release held note to pedal | Same as bar 5 (`<a d'>2`). | Same as bar 5. |

#### 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 1 | 2 | right | A3, with F#4 D5 held -> A3; D5 released | release held note to pedal | The released note is the tune, D5. | At beat 2 the left hand holds nothing. Give it A3 and F#3, the notes the source puts on the lower staff (`\m`). D5 stays under the finger. |
| 5 | 2 | right | A3, with A4 D5 held -> A3; D5 released | release held note to pedal | Same: D5 is the tune. | Left hand takes A3 and F#3. |
| 9 | 2 | right | A3, with F#4 D5 held -> A3; D5 released | release held note to pedal | Same. | Same as bar 1. |
| 13 | 2 | right | A3, with A4 D5 held -> A3; D5 released | release held note to pedal | Same. | Same as bar 5. |

#### 20.1 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 1 | 2 | right | A3, with F#4 D5 held -> A3; D5 released | release held note to pedal | The released note is the tune, D5. | Left hand takes A3 and F#3. |
| 5 | 2 | right | A3, with A4 D5 held -> A3; D5 released | release held note to pedal | Same. | Same. |
| 9 | 2 | right | A3, with F#4 D5 held -> A3; D5 released | release held note to pedal | Same. | Same. |
| 13 | 2 | right | A3, with A4 D5 held -> A3; D5 released | release held note to pedal | Same. | Same. |

#### 22.6 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 1 | 2 | right | A3, with F#4 D5 held -> A3; D5 released | release held note to pedal | The released note is the tune, D5. | Left hand takes A3 and F#3. |
| 5 | 2 | right | A3, with A4 D5 held -> A3; D5 released | release held note to pedal | Same. | Same. |
| 9 | 2 | right | A3, with F#4 D5 held -> A3; D5 released | release held note to pedal | Same. | Same. |
| 13 | 2 | right | A3, with A4 D5 held -> A3; D5 released | release held note to pedal | Same. | Same. |

### Brahms, Waltz Op. 39 No. 15

None at any span.

### Chopin, Prelude Op. 28 No. 15

None at any span.

### Chopin, Prelude Op. 28 No. 20

#### 15.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 | 3 | right | Db3 Eb3 G3 C4 Eb4 -> Db3 G3 C4 Eb4, with Db3 sounded a sixteenth early | drop doubled octave, lowest note early | Dropping the doubled Eb3 is fine. The early Db3 is not. It lands on the Db-major chord of beat 2 and shifts the attack of a slow chorale chord. Db3 is also the seventh of the Eb7, which must be heard with the chord. | Drop Eb3, then roll the quarter-note chord from the bottom, Db3 first. At this Largo tempo a quick roll sounds natural. |
| 3 | 3 | right | Ab3 C4 G4 with Ab3 early | lowest note early | Ab3 is the third of the F-minor chord. Played early it sounds against the C7 chord of beat 2 (Ab against G3), and it breaks the chord rhythm. | Roll the slow quarter chord Ab3 C4 G4 from the bottom. G4, the top note, stays. |

#### 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 2 | 3 | right | Db3 Eb3 G3 C4 Eb4 with Db3 early (no note dropped) | lowest note early | Same as the 15.0 cm row: Db3 lands on the previous Db-major chord and the chorale loses its steady attack. | Roll the chord from the bottom. Dropping Eb3, which doubles Eb4, makes it easier. |

### Rachmaninoff, Prelude Op. 3 No. 2

This section rests on two facts from the source.

- **Bars 3 to 12.** The right hand holds `cs2` (C#3, a half note) or `gs,1~` (G#3, a whole note) while playing the offbeat eighth-note chords. These are marked `--` (tenuto) and `ppp`. The left hand's bass octaves are `< cs cs' >2` or `< gs, gs' >1~`.
- **Beats 3 and 4.** In bars 3 to 6, 9, 10 and 12 the quarter notes on beats 3 and 4 are staccato in both hands (`a'4-.`, `gs-.` and `< a' a' >4_.`, `< gs gs' >_.`). The chord at beat 3.5 or 4.5 starts as that staccato note is ending, so no note is held. A teacher plays it as written and lets the staccato note go. The report's "still held" column treats the full written quarter as held.

#### 15.0 cm

**Right-hand rolls (45 rows).**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 3 | 1.5, 2, 2.5, 3.5, 4.5 | right | each chord rolled, keeping all its notes (for example C#4 G#4 C#5 with C#3 held) | roll | These are eighth-note chords at ppp in a quiet offbeat texture, and a roll does not help. At 1.5, 2 and 2.5 the C#3 stays held under the finger, so the thumb-to-C#5 stretch is still there. At 3.5 and 4.5 nothing is held, so no change is needed. The left hand does not roll, so the hands are treated differently. | At 1.5, 2 and 2.5, release C#3 to the pedal (a half note under one harmony, as the report does at 18.0 cm) and drop the lower doubled note (C#4 from C#4 G#4 C#5). At 3.5 and 4.5, only drop the doubled lower octave note and play the chord together. |
| 4 | 1.5, 2, 2.5, 3.5, 4.5 | right | same | roll | Same reasons as bar 3. | Same as bar 3. |
| 5 | 1.5, 2, 2.5, 3.5, 4.5 | right | same | roll | Same reasons as bar 3. | Same as bar 3. |
| 6 | 1.5, 2, 2.5, 3.5, 4.5 | right | same | roll | Same reasons as bar 3. | Same as bar 3. |
| 7 | 1.5, 2, 2.5, 3, 3.5, 4, 4.5 | right | same, with G#3 (whole note) held | roll | A roll leaves the held G#3 in place, and the chords are eighths. | Release G#3 to the pedal once, at 1.5 (one harmony, a tied whole note), then drop the doubled lower note in each chord. |
| 8 | 1 | right | E4 B4 E5, with G#3 held -> rolled | roll | Rolls an eighth chord. G#3 is the tied end of the bar-7 whole note and is still held. | Release G#3 to the pedal and drop E4, as bar 8 beat 1.5 does. |
| 9 | 3.5, 4.5 | right | rolled | roll | Same as bar 3 at 3.5 and 4.5 (staccato A3 and G#3). | Drop the doubled lower note only. |
| 10 | 1.5, 2, 2.5, 3.5, 4.5 | right | rolled | roll | Same as bar 3. | Same as bar 3. |
| 11 | 1.5, 2, 2.5, 3, 3.5, 4, 4.5 | right | rolled, with C#3 (whole note) held | roll | A roll leaves the held C#3 in place, and the chords are eighths. | Release C#3 to the pedal once at 1.5, then drop doubled lower notes. |
| 12 | 1, 3.5, 4.5 | right | rolled | roll | Beat 1: the tied C#3 is still held. Beats 3.5 and 4.5: the held G3 and G#3 are staccato quarters. | Beat 1: release C#3 to the pedal. Beats 3.5 and 4.5: drop the doubled lower note only. |

**Left-hand releases of staccato bass notes (14 rows).**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 3 | 3.5, 4.5 | left | F#3 C4 F#4 -> F#3 C4, with A1 released; D#3 F#3 D#4 -> D#3 F#3, with G#1 released | drop doubled octave, release held note to pedal | The pedal would hold the staccato `a'4_.` and `gs_.` bass for a full quarter. That changes the written staccato. The release is not needed, because the note is already ending. | Keep only the drop (F#4 and D#4). Lift the bass as written. |
| 4 | 3.5, 4.5 | left | same pattern, A1 and G#1 released | same | Same. | Drop only. |
| 5 | 3.5, 4.5 | left | F#3 A3 F#4 -> F#3 A3, C2 released; same pattern with B1 released | same | Same (staccato `< c' c' >4_.` and `< b b' >_.`). | Drop only. |
| 6 | 3.5, 4.5 | left | A#3 C#4 A#4 -> A#3 C#4, E2 released; same with D#2 | same | Same (staccato `< e' e' >` and `< ds ds' >`). | Drop only. |
| 9 | 3.5, 4.5 | left | F#3 C4 F#4 -> F#3 C4, A1 released; D#3 F#3 D#4 -> D#3 F#3, G#1 released | same | Same. | Drop only. |
| 10 | 3.5, 4.5 | left | same as bar 9 | same | Same. | Drop only. |
| 12 | 3.5, 4.5 | left | E3 C#4, G2 released; D#3 F#3 C4, G#2 released | release held note to pedal | Same (staccato `fss4-.` and `gs-.`). No change is needed here, because both chords fit once the staccato note has ended. | Play both chords as written. |

#### 18.0 cm

Every change below releases a staccato quarter note to the pedal. The chord (D4 A4 D5, for example) fits without the release.

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 3 | 3.5, 4.5 | right and left | right: D4 A4 D5 with A3 released; C4 F#4 C5 with G#3 released. Left: A1 and A2 released; G#1 and G#2 released | release held note to pedal | Each released note is a staccato quarter (`a'4-.`, `gs-.`, `< a' a' >4_.`, `< gs gs' >_.`) that is already ending when the chord is struck. The pedal would turn it into a full-length quarter. No change is needed. | Play as written. |
| 4 | 3.5, 4.5 | right and left | same as bar 3 | same | Same. | Play as written. |
| 5 | 3.5, 4.5 | right and left | right: E4 A4 E5, C4 released; D#4 A4 D#5, B3 released. Left: C2 and C3; B1 and B2 | same | Same (staccato C and B). | Play as written. |
| 6 | 3.5, 4.5 | right and left | right: G#4 C#5 G#5, E4 released; G4 C#5 G5, D#4 released. Left: E2 and E3; D#2 and D#3 | same | Same. | Play as written. |
| 9 | 3.5, 4.5 | right and left | same as bar 3 | same | Same. | Play as written. |
| 10 | 3.5, 4.5 | right and left | right: E4 A4 E5 at 3.5; C4 F#4 C5 at 4.5. Left: A1 and A2; G#1 and G#2 | same | Same. | Play as written. |
| 12 | 3.5 (right and left), 4.5 (left) | right and left | right A3 E4 A4, G3 released; left E3 C#4, G2 released; left D#3 F#3 C4, G#2 released | same | Same (staccato G and G#). | Play as written. |

That is 27 rows: bars 3, 4, 5, 6, 9 and 10 give four rows each (3.5 and 4.5, right and left), and bar 12 gives three.

#### 20.1 cm

The same staccato releases are rejected for the same reason. This is 26 rows: bars 3, 4, 5, 6, 9 and 10 at beats 3.5 and 4.5, right and left (24 rows), plus bar 12 beat 3.5 left (E3 C#4, G2 released) and bar 12 beat 4.5 left (D#3 F#3 C4, G#2 released). At this span the bar 12 right-hand rows are not changed.

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 3, 4, 9 | 3.5, 4.5 | right and left | A3, G#3, A1 A2 and G#1 G#2 released | release held note to pedal | Staccato quarters are already ending. | Play as written. |
| 5, 6 | 3.5, 4.5 | right and left | C4, B3, E4, D#4 and the matching bass octaves released | release held note to pedal | Same. | Play as written. |
| 10 | 3.5, 4.5 | right and left | A3, G#3 and bass octaves released | release held note to pedal | Same. | Play as written. |
| 12 | 3.5, 4.5 | left | G2, G#2 released | release held note to pedal | Same. | Play as written. |

#### 22.6 cm

Seventeen rows are rejected for the same reason: staccato notes released that were already ending.

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 3 | 3.5 (right and left), 4.5 (left) | right and left | A3 released; A1 and A2 released; G#1 and G#2 released | release held note to pedal | Staccato quarters are already ending. | Play as written. |
| 4 | 3.5 (right and left), 4.5 (left) | right and left | same | same | Same. | Play as written. |
| 5 | 3.5, 4.5 | left | C2 and C3; B1 and B2 released | same | Same. | Play as written. |
| 6 | 3.5, 4.5 | left | E2 and E3; D#2 and D#3 released | same | Same. | Play as written. |
| 9 | 3.5 (right and left), 4.5 (left) | right and left | same as bar 3 | same | Same. | Play as written. |
| 10 | 3.5 (right and left), 4.5 (left) | right and left | same as bar 3 | same | Same. | Play as written. |
| 12 | 3.5 | left | G2 released | same | Same. | Play as written. |

## Accepted with comments

- **Brahms Op. 118, bars 2 and 10 (roll of F#4 A5 at 15.0, 18.0 and 20.1 cm).** The source already prints `\arpeggio` on this half-note tenth. Accepted as written.
- **Brahms Op. 118, other changes.**
  - Pedal releases of inner notes (F#4 at 1/9 beat 2.5, A4 at 5/13 beat 2, A4 at 18.0 and 20.1 cm), the left-hand bass releases (E2 at 8 beat 2.5 and 16 beat 2, G#2 at 15 beat 1.5, A2 at 15 beat 2.5) and A3 at 15 beat 3.5 sit under one harmony, so they are accepted.
  - The dropped doubled octaves (E4, A3, G#3, A4) always leave the same note sounding. Bar 15 keeps B#4 and E5.
  - The pedal must stay down for the written length of each released note.
- **Brahms Op. 39, 15.0, 18.0 and 20.1 cm.** The left-hand tenths drop the top note, which the right hand plays an octave higher (C5, B4, F5, G5). Root and fifth stay in the left hand, and the third or seventh stays in the right. This suits a waltz better than a roll. Bars 5, 6, 13, 14 and 7, 15 are treated alike.
- **Chopin Raindrop, bars 3 and 7 (15.0 and 18.0 cm) and bar 9 beat 4.** Releasing Ab3 and the inner Bb4 keeps them in the pedal. This prelude is played with the pedal down, and the harmony is steady across these beats. In bar 9 beat 4, dropping F4 (the third) is fine because the tune note F5 doubles it.
- **Chopin Op. 28 No. 20, 15.0 cm.**
  - The left-hand drops of the doubled bass octave (C3, F2, G2 and so on) are accepted. The bass stays on the low note, and the chord is complete in the right hand.
  - Bars 6 and 10 beat 2 move C4 up to C5. The French sixth (Ab C D F#) stays complete, but the shifted C sits a second below the tune note D5.
  - The pedal release of Db3 at bar 2 beat 3.75 is accepted.
  - The 15.0 cm drops in bars 1 to 13 keep the top note (the tune) and the triad in every chord.
- **Rachmaninoff, beat 1.5 releases (15.0 to 22.6 cm).** At beat 1.5 of bars 3 to 7, 10 and 11 (and bar 13 beat 1.5, right hand, at 15.0 cm), releasing the half-note or whole-note C#3 (right hand) or the bass octave (left hand) is accepted. The harmony does not change over the written length. The accepted drops of doubled octaves at 15.0 cm in both hands also leave a complete triad and keep the top notes.

## Summary

The engine never used "hand off". At Brahms Op. 118 bars 1, 5, 9 and 13 (beat 2 or 2.5) the left hand was free, and handing it A3 and F#3 would have kept the tune.

REJECTED: 148
REJECTED at 15.0 cm: 65
REJECTED at 18.0 cm: 32
REJECTED at 20.1 cm: 30
REJECTED at 22.6 cm: 21
REJECTED in Brahms Op. 118: 16
REJECTED in Brahms Op. 39: 0
REJECTED in Chopin Op. 28 No. 15: 0
REJECTED in Chopin Op. 28 No. 20: 3
REJECTED in Rachmaninoff Op. 3 No. 2: 129
