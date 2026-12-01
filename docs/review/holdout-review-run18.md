# Holdout review

The voicing-reviewer (`.kiro/agents/voicing-reviewer.json`) judged every change in `docs/review/holdout-report.md` (as it was in run 18, now `holdout-report-run18.md`) against the LilyPond sources in `docs/sources/holdout/`: 165 changed chords at 18.0 cm and 136 at 20.1 cm, in 20 Mutopia pieces. This is a measurement: the engine was not changed because of it.

## How it was run

- The reviewer ran headless (`kiro-cli chat --agent voicing-reviewer --no-interactive --trust-workspace "<request>"`), in five runs at once, one request per group of pieces (the Beethoven pieces; Brahms, Schubert, Satie and Tchaikovsky; Scriabin, Grieg, Kuhlau and Chopin; Mozart; Joplin). A request named the report, the pieces, and where the sources are, and asked for the reply in the agent's usual format. It carried no expected result. The replies below are copied unchanged, except that the headings are one level lower.
- The reviewer is read-only. In each run it read the report and the sources; it did not regenerate any report.
- The first run also judged Satie's Gymnopédie No. 2 and Mozart's K. 331 variation 4, and its reply showed that in those two pieces a staff is not a hand. They were replaced and are described in the appendix; none of their rows is counted.
- Bars and beats are the report's. The reviewer found each passage by its notes where the MIDI file's bar count differs from the printed score (pickups, repeats).

## Result

| Span | Pieces | Chords out of reach | Chords rewritten | Accepted | Rejected |
|---|---|---|---|---|---|
| 18.0 cm | 20 | 228 | 165 | 147 | 18 |
| 20.1 cm | 20 | 191 | 136 | 127 | 9 |

"Out of reach" counts chords too wide for the span, held notes included. A chord the engine rewrites is counted once per hand. Accepted is every rewritten chord the reviewer did not reject, with or without a comment. Chords that are only a stretch (2,327 at 18.0 cm, 50 at 20.1 cm) are left as written.

Rejected rows by piece (18.0 cm / 20.1 cm): Beethoven 994 8 (6 / 2), Beethoven 939 5 (3 / 2), Scriabin Op. 2 No. 1 (1029) 4 (3 / 1), Joplin Magnetic Rag (441) 4 (2 / 2), Beethoven 295 2 (2 / 0), Scriabin Op. 59 No. 2 (445) 2 (1 / 1), Schubert Moments musicaux No. 3 (1023) 2 (1 / 1). The other 13 pieces have none: seven have no change at either span (758, 2032, 2080, 1888, 234, 511, 614), and six have changes the reviewer accepts all (909, 1161, 779, 2164, 1543, 496).

Main reasons for rejection:

| Reason | Rows | Where |
|---|---|---|
| An octave shift breaks an inner or bass line, or puts a note a second from the bass or the melody | 17 (13 / 4) | Beethoven 994 bars 25, 29, 71, 75, 127, 131, 135, 139; Scriabin 1029 bars 6, 14, 31; Beethoven 939 bar 27; Beethoven 295 bars 11, 61 |
| A held note is released to the pedal where the free left hand could take a note instead (hand-off was possible and was not used) | 4 (2 / 2) | Joplin 441 bar 184, beats 3 and 3.5 |
| A note is dropped as a "doubled" note although the other copy is a short note, and the neighbouring bar gets a roll | 2 (1 / 1) | Beethoven 939 bar 27 beat 3 |
| The roll that the final chord needed anyway makes the two drops before it pointless | 2 (1 / 1) | Scriabin 445 bar 60 |
| A grace note in the MIDI file is read as a chord note of the previous beat | 2 (1 / 1) | Schubert 1023 bar 72 |

## Batch: Beethoven: Mutopia 295, 939, 909, 1161, 779, 994

I reviewed `docs/review/holdout-report.md` for Mutopia 295, 939, 909, 1161, 779 and 994 (the Beethoven pieces), at 18.0 and 20.1 cm. That is 52 rows at 18.0 cm and 37 rows at 20.1 cm, 89 in all, each checked against its LilyPond source in `docs/sources/holdout/`. Bar numbers are the report's. I found each passage by its notes. The report was current, so I did not run `npm run report`. A shell command I tried was refused, so I read the files directly.

### Rejected changes

#### 295 Pathétique, Adagio cantabile

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 11 | 2.5 | right | G#4 A#5 -> G#5 A#5 | octave shift | G#4 (Ab4) is the inner sixteenth of voice 2 (`es as es bes' as c as d`), which moves around Ab4 to D5. Raised to Ab5, it sits a minor second under the melody Bb5 and repeats the melody's own Ab5 from beat 2. The inner line leaps up an octave and falls back. The melody `c es as bes` (C5 Eb5 Ab5 Bb5) is untouched, but the top of the texture becomes a cluster. | Leave out this one sixteenth Ab4. The pedal and the Ab5 struck at beat 2 carry the Ab, and the LH holds F2 F3. |
| 61 | 2.5 | right | G#4 A#5 -> G#5 A#5 | octave shift | Same passage as bar 11, written in triplets (`as[( c) c]`). Same cluster under Bb5 and same broken inner line. It repeats the bar 11 treatment, so the problem repeats too. | Same as bar 11. |

**20.1 cm:** None. The report has no changes at this span.

#### 939 Prelude WoO 55

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 27 | 3 | left | F2 G#3 -> F2 | drop doubled octave | LH has `f,2` and `aes2`, both half notes. The "doubling" Ab4 in the RH is `aes'8`, an eighth. After beat 3.5 the Ab (the minor third of the F-minor harmony) sounds in neither hand for the rest of the half note. Bar 28 beat 1 has the same kind of chord, two half notes a minor tenth apart (Eb2 and G3), and the engine rolls it. The two bars are treated differently. | Roll F2-Ab3 as in bar 28. Both notes are half notes in a slow texture. |
| 27 | 5.5 | left | G#2 A#3 -> G#2 A#2 | octave shift | The inner line is F3 - Bb3 - Ab3 - G3 (bar 28 beat 1). Putting Bb3 down to Bb2 breaks it into F3, Bb2, Ab2, G3. The new Bb2 sits a major second above the bass Ab2, which is a cluster at about 100 Hz. | Keep the line. Let the Bb3 (a quarter) be caught by the pedal from beat 6, or omit the inner Bb3 and keep bass and RH. |
| 27 | 6.5 | left | F2 G#3 -> F2 G#2 | octave shift | The inner Ab3 drops to Ab2, a minor third over the bass F2. It leaves the line (Bb3 -> Ab3 -> G3) and muddies the low register. | Omit the passing Ab3, or play F2 slightly early with the pedal. Bar 28 beat 1 then gets G3. |

**20.1 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 27 | 3 | left | F2 G#3 -> F2 | drop doubled octave | Same as 18.0 cm. The interval is the same, so it needs the same roll as bar 28. | Roll, as above. |
| 27 | 6.5 | left | F2 G#3 -> F2 G#2 | octave shift | Same as 18.0 cm. Here the Bb3 was already released to the pedal at beat 6, so the Ab drops under it. The line is then broken twice. | Omit the passing Ab3, or play F2 early with the pedal. |

#### 909 Op. 90, Nicht zu geschwind

18.0 cm: None. 20.1 cm: None.

#### 1161 Op. 78, Allegro vivace

18.0 cm: None. 20.1 cm: None.

#### 779 Op. 10 No. 1, Prestissimo

18.0 cm: None. 20.1 cm: No changes in the report.

#### 994 Op. 10 No. 2, Presto

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 25 | 1 | left | C2 D3 -> C2 D2 | octave shift | D3 is the start of the descending line `d c b, a,`. It goes down an octave and forms a major second with the bass C2, a growl at about 65-73 Hz. The line then starts on a different D from the one Beethoven wrote. | Take C2 just before the beat with the pedal (`c,2~` is tied across two bars) and play D3 on the beat. |
| 29 | 1 | left | C2 D3 -> C2 D2 | octave shift | Same bar as 25 in the repeated 8-bar group. | Same as bar 25. |
| 71 | 1 | left | D3 E4 -> D3 E3 | octave shift | E4 is the first note of `e' d' cis' b`. Moved to E3 it sits a major second above the sustained D3 (`d2` voice). The descending figure becomes E3 then D4, so it now rises. | Take D3 early with the pedal and play E4 on the beat. |
| 75 | 1 | left | D3 E4 -> D3 E3 | octave shift | Same as bar 71. | Same as bar 71. |
| 127 | 1 | left | F2 G3 -> F2 G2 | octave shift | G3 starts `g f e d`. At G2 it makes a second with F2 and breaks the scale. | Take F2 just before the beat with the pedal. Or let the RH thumb play G3 under its Bb3-C4. |
| 131 | 1 | left | F2 G3 -> F2 G2 | octave shift | Same as bar 127. | Same as bar 127. |

**20.1 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 135 | 1 | left | F2 G4 -> F2 G3 | octave shift | G4 starts the staccato scale `g' f' e' d'`. At G3 the scale begins with a leap up to F4 (G3 to F4 is 10 semitones). At 18.0 cm the engine omits this G4 instead. The two spans treat the same note in two ways, and omission is the better one. | Omit G4, as the engine does at 18.0 cm. |
| 139 | 1 | left | F2 G4 -> F2 G3 | octave shift | Same as bar 135. | Omit G4. |

### Accepted with comments

- **295, bars 3, 31, 53 (18.0 cm).** Releasing the melody Bb4 to the pedal while Ab3 is played is what a teacher would write. Lift the pedal at the barline. In bar 53, beat 2.667 is a triplet sixteenth.
- **939, bars 4 and 37 (both spans).** The RH rests on beat 3 and the LH is free, so the LH takes Ab3.
- **939, bars 17, 26, 42.** The releases keep the melody. In bar 17 at 18.0 cm (beats 4.5 to 5.5), the pedal that holds D5 also holds LH F#3 into the G3 on beat 5. Re-pedal at beat 5 and accept the shorter D5. The same smear applies at 20.1 cm over beats 5 to 5.5. Bars 26 and 42 are the same kind of release but have no chord change inside the pedal.
- **939, bar 28 beat 1 (both spans).** Roll the half-note dyad Eb2-G3.
- **939, bar 33 beat 6.5 and bar 34 beat 1 (both spans).** The RH is free and keeps the line Bb3-Ab3. In bar 34 the Ab3 half note stays under the RH figure `c' f' g'`, so mark the thumb hold.
- **939, bar 44 (both spans).** Dropping Ab3 is fine, because the whole-note chord keeps Ab2 for the full length.
- **939, bar 27 beat 6 (20.1 cm).** Releasing Bb3 to the pedal is acceptable.
- **909, 12 rows at 18.0 cm and 10 at 20.1 cm.** All are releases of a melody eighth to the pedal while an inner sixteenth pivot is struck (B3 under C#5, F#5 under G#6, A4 under B5, B4 under C#6). The same figure gets the same treatment in every statement, in bars 3, 27, 72, 96, 142, 166, 192, 236, 278 and 280. The B3-C#5 chord is a black-key ninth and is still too wide at 20.1 cm, so the 20.1 cm rows are needed too. Each pedal is a sixteenth long. Lift it on the next beat.
- **1161, bars 98-99 (both spans).** All four need the octave shifts, because the LH spread runs from D#2 up to B3 (20 semitones) or C#2 up to B3 (21 semitones). The result is a triad in the low register. For bar 98 beat 2.5, D#2 + B2 (leaving out F#) would be cleaner. For bar 99 beat 1, C#2 + B2 (leaving out G#) would be cleaner.
- **779, bar 79 beat 2.948 (18.0 cm).** F5 is the third grace note (`a'32 c'' f''`) before the A5 half note. E4 G4 are not held in practice, so the release only formalises lifting the chord.
- **994, bars 133 to 139 (both spans).** The F2 half note under F4 is two octaves apart, so no hand can play both. The rewrites that release F2 to the pedal on the second eighth, and that leave out the downbeat F4, are what a teacher would write. At 18.0 cm, leaving out G4 in bars 135 and 139 is also acceptable. Keep the pedal shallow, because the notes are marked staccato.

### Batch summary

```
REJECTED: 15
REJECTED at 18.0 cm: 11
REJECTED at 20.1 cm: 4
REJECTED in 295: 2
REJECTED in 939: 5
REJECTED in 909: 0
REJECTED in 1161: 0
REJECTED in 779: 0
REJECTED in 994: 8
```

## Batch: Brahms, Schubert, Tchaikovsky: Mutopia 2164, 1023, 758, 2032

I reviewed `docs/review/holdout-report.md` for Mutopia 2164, 1023, 758, 2032 and 38 at 18.0 and 20.1 cm, and checked each row against the LilyPond source. That is 4 rows in the pieces kept (Brahms 2164: 2, Schubert 1023: 2); the Satie rows are in the appendix. Schubert 758 and Tchaikovsky 2032 have no changes at either span, so there was nothing to check. I did not run `npm run report`, because the report is present and matches the README's description.

### Rejected changes

#### 2164 Brahms

18.0 cm: None
20.1 cm: None

#### 1023 Schubert

##### 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 72 | 2.943 | right | D5 struck while A3 F4 held -> A3 released to the pedal | release held note to pedal | D5 is the grace note `\grace d'16` that starts bar 73 (`\grace d'16 \stemUp c8 c16 ^( d c8 a )`). The MIDI renders it a sixteenth before the barline, while the beat-2 chord `<a f'>4` of bar 72 is still sounding. Played as written, the chord ends as the grace note is struck, so there is no stretch. The grace note is not a note of the chord. | Write nothing. If anything, mark "lift the chord on the grace note". |

##### 20.1 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 72 | 2.943 | right | Same as above (A3 released to the pedal) | release held note to pedal | Same reason: the "problem" comes from how the MIDI renders the grace note. | Write nothing. |

#### 758 Schubert and 2032 Tchaikovsky

None at 18.0 cm. None at 20.1 cm. The report has no changes for either piece.

### Accepted with comments

- **2164 Brahms, bar 24, beat 1, right hand, 18.0 and 20.1 cm.** B3 G4 D5 is rolled. The source is `<b g' d'>2`, a half note closing the first strain of the waltz. The outer tenth B3 to D5 is too wide on its own, so omitting G4 would not help. The left hand starts G1 G2 on this beat, so a hand-off is not free either. A roll on a held half note is what a teacher writes. All three notes stay, and the melody D5 arrives last. Mark it to start on the beat, so the D5 is not late.

### Batch summary

```
REJECTED in 2164 Brahms: 0
REJECTED in 1023 Schubert: 2
REJECTED in 758 Schubert: 0
REJECTED in 2032 Tchaikovsky: 0
REJECTED: 2 (the Satie lines of this batch are in the appendix)
```

## Batch: Scriabin, Grieg, Kuhlau, Chopin: Mutopia 1029, 445, 1888, 234, 511

I reviewed `docs/review/holdout-report.md` for Mutopia 1029, 445, 1888, 234 and 511, at 18.0 and 20.1 cm. That is 81 changes: 1029 has 45 at 18.0 and 34 at 20.1, 445 has 1 at each span, and 1888, 234 and 511 have none. I checked each change against `1029-scriabin-etude.ly` and `445-scriabin-prelude.ly`. I did not run `npm run report`, because the report was present and current.

### Rejected changes

#### 1029 Scriabin, Etude Op. 2 No. 1

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 6 | 3 | left | C#3 D#4 -> C#3 D#3 | octave shift | The source has voice 1 `e8 dis cisis dis dis gis,` over voice 2 `<dis gis>2 cis4`. D#4 is the second `dis` of the tenor line E4 D#4 C##4 D#4 D#4 G#3. Dropping it an octave turns a repeated D#4 into D#3 and then a rise to G#3. It also puts D#3 a second above the new bass C#3, which sounds muddy at that pitch. | Use the engine's own "lowest note early": take C#3 with the pedal just before beat 3 and play D#4 on the beat. Alternatively roll the ninth quickly upward. Keep D#4 where the line has it. |
| 14 | 3 | left | D#3 F4 -> D#3 F3 | octave shift | This is the Bb-minor version of bar 6: `ges f e f f bes,` over `<f bes>2 ees4`. F4 drops to F3, which breaks the line and sets a second (Eb3-F3) low in the bass. | Same as bar 6: bass early with the pedal, or a quick upward roll, with F4 kept. |
| 31 | 3 | left | C#3 D#4 -> C#3 D#3 | octave shift | The same passage as bar 6, in sixteenths: `... dis gis, gis ais`. D#4 is a sixteenth in the inner line. The shift breaks the line and creates the same low second. | Same as bar 6. |

**20.1 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 14 | 3 | left | D#3 F4 -> D#3 F3 | octave shift | Same as bar 14 at 18.0. | Same as bar 14 at 18.0. |

Bars 6 and 31 are not flagged at 20.1, so only bar 14 remains there.

#### 445 Scriabin, Prelude Op. 59 No. 2

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 60 | 1 | left | C1 C2 A#2 E3 A#3 -> C1 C2 A#2 (rolled) | drop doubled octave, drop doubled octave, roll | This is the final chord of the piece, a tied dotted half over two bars (`<c c' bes' e bes'>2. ~`). The chord is still too wide after the two drops (C1 to A#2), so the roll was always needed. The roll keeps every note, which makes the drops of E3 and A#3 unnecessary. They thin the last chord of the piece for nothing. E3 and A#3 are the third and seventh of the C chord, and E3 is kept only as the right hand's E4. | Roll the whole chord from C1 upward: C1 C2 A#2 E3 A#3, with nothing dropped. |

**20.1 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 60 | 1 | left | C1 C2 A#2 E3 A#3 -> C1 C2 A#2 (rolled) | drop doubled octave, drop doubled octave, roll | Same as at 18.0. | Same as at 18.0. |

#### 1888 Grieg, In the Hall of the Mountain King
- 18.0 cm: None. The report lists no changes.
- 20.1 cm: None. The report lists no changes.

#### 234 Kuhlau, Sonatine I Rondo
- 18.0 cm: None. The report lists no changes.
- 20.1 cm: None. The report lists no changes.

#### 511 Chopin, Waltz in B minor Op. 69 No. 2
- 18.0 cm: None. The report lists no changes.
- 20.1 cm: None. The report lists no changes.

Grieg (124 chords at 18.0), Kuhlau (4) and Chopin (4) have chords counted as a stretch. The engine leaves those as written, as designed, so I did not review them.

### Accepted with comments

Every change in 1029 not listed above is accepted. Nothing was handed off or rolled in 1029.

- **Bars 1, 2, 26 and 27, left hand:** dropping the doubled G#3 or F#3 from the arpeggiated bass chord is fine.
- **Bars 4 and 29, beat 1, left hand (C#4 down to C#3):** accepted. The source marks the chord `\arpeggio`, so a roll is also correct.
- **Bar 29, beat 3, left hand (C4 down to C3):** the leading tone B# now sits a third above G#2. It is acceptable at soft dynamics.
- **Bass released to the pedal:**
  - Bars 5, 7, 9, 11, 13, 15, 30 and 32 are accepted. The bass sounds for its full written length.
  - The student must lift the pedal at the next bass note.
  - In bars 7, 15 and 32 the neighbour notes (E4 and D#4 in bar 7) ring together briefly under the pedal.
- **Melody released to the pedal:**
  - The B5 and Db6 dotted eighths in bars 6, 14 and 31 are accepted.
  - The bar 8 beat 2.5 G#4 is accepted.
  - The bar 20 beat 1.5 F5 is accepted.
  - The bar 37 beat 1.5 D#5 is accepted.
  - In bar 21 (beats 1.5 and 3.5) and bar 22 (beats 1.5, 2.5 and 3.5) the pedal carries the melody through the chromatic inner chords. Mark "pedal from the beat, change only at beat 3 in bar 21".
- **Triplets in bars 19 and 36 (three releases within one beat):** accepted. Mark "one pedal for the whole third beat". G5 overlaps F5, and the original is pedalled there as well.
- **Inner note moved up an octave on the struck beat only:**
  - The note falls back at the next eighth: bar 8 beat 2, bars 17 and 20, bar 21 beats 1 and 3, bar 22 beats 1, 2 and 3, and bars 34 and 37.
  - Accepted, because the chord keeps its pitch classes, melody and bass. Mark it for the student.
  - Bar 22 beat 2 makes a whole-tone cluster (A4 B4 C#5). Tell the student to play it lightly.

### Batch summary

```
REJECTED at 18.0 cm: 4
REJECTED at 20.1 cm: 2
REJECTED in 1029: 4
REJECTED in 445: 2
REJECTED in 1888: 0
REJECTED in 234: 0
REJECTED in 511: 0
REJECTED: 6
```

## Batch: Joplin: Mutopia 1543, 496, 441

I reviewed `docs/review/holdout-report.md` for Mutopia 1543 (Wall Street Rag), 496 (Eugenia) and 441 (Magnetic Rag). That is 127 rows: 32 and 31 for 1543 at 18.0 and 20.1 cm, 3 and 1 for 496, and 30 and 30 for 441. I checked each row against the LilyPond sources in `docs/sources/holdout/`. Bars are the report's numbers, not the source's. In Magnetic Rag the MIDI file unfolds the repeats, so report bar = source bar + 14 in the first pass through the B strain, + 30 in the second pass, and + 81 in the coda. I did not run `npm run report`, because the report was present and matched the sources.

### Rejected changes

#### 1543 Joplin, Wall Street Rag

**18.0 cm:** None

**20.1 cm:** None

#### 496 Joplin, Eugenia

**18.0 cm:** None

**20.1 cm:** None

#### 441 Joplin, Magnetic Rag

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 184 | 3 | right | F4 over held F5 A#5 D6 -> F4, with A#5 and D6 released to the pedal | release held note to pedal (x2) | The left hand is free here. The source has `s1` (silence) in the lower staff for source bars 102-104 (report 183-185). The F4 is the lower voice `f,4` in the treble staff, which a pianist plays with the idle left hand. The engine's first move, hand off, would fit this chord, and the engine itself uses it at beat 4. Instead it pedals the top two notes of the tied B♭ chord `<f bes d>~<f bes d>`, which is more than needed. | Give F4 to the left hand. The right hand keeps the tied F5 A#5 D6 and nothing is released. |
| 184 | 3.5 | right | D5 A#5 over held F4 -> D5 A#5, with F4 released to the pedal | release held note to pedal | This is a second pedal release caused by the first. F4 stayed in the right hand only because beat 3 did not hand it to the left. The source chord is `<d' bes'>`. | No change is needed once the left hand has taken F4 at beat 3. |

**20.1 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 184 | 3 | right | F4 over held F5 A#5 D6 -> F4, with A#5 and D6 released to the pedal | release held note to pedal (x2) | Same texture and same reason as at 18.0 cm. | Give F4 to the left hand. |
| 184 | 3.5 | right | D5 A#5 over held F4 -> D5 A#5, with F4 released to the pedal | release held note to pedal | Same as at 18.0 cm. | No change is needed once F4 is in the left hand. |

The sound of these four rows stays correct, because the pedal keeps every released note sounding for its full length. They are rejected because a simpler, standard fix is available.

### Accepted with comments

**1543 Wall Street Rag (both spans unless noted)**

- **Bars 23, 24, 25, 27, 28, 31, 32 and 33.** The engine releases the held bass note or octave to the pedal when the offbeat chord is struck. This is stride playing: the hand jumps from the bass to the chord and the pedal holds the bass. Bars 23/27/31, 24/32 and 25/33 are treated the same each time, and the chords are not changed.
- **Bar 33, beat 2.5.** Only E2 is released. The E3 octave stays held, which is correct.
- **Bar 38, beat 2.** The left hand holds the tied G3 (`g'4~g8`) and plays C2. Pedalling G3 is the only option, since the right hand is holding E4 and C5. Mark the pedal.
- **Bars 39, 43 and 47, beat 1.** A3 is dropped from F2 C3 A3. The third is still in the right hand's A4, but only for a sixteenth. The chord on beat 1.5 puts A3 back. Mark it as an open fifth for one eighth.
- **Bars 39, 43 and 47, beats 1.5 and 2.5, and bar 40, beat 2.5.** F2 or C2 is released to the pedal in the same stride pattern. Accepted.
- **Bar 42, beat 1.25, right hand.** A3 and C4 (the tied `<c a>4~`) are released while F5 A5 is played. Both releases are needed, and the left hand is holding F2, so it is not free.
- **Bar 42, beat 2.5.** C2 is released. Accepted.
- **Bar 50, beats 1.5 and 1.75, right hand.** C#4, then E4, are released from the tied A-E-C# chord. The hand ends on A4 under C#5 A5, and the notes keep sounding.
- **Bar 50, beat 2.5, 18.0 cm only.** G2 is released. Accepted.
- **Bar 70, beat 2.75.** The A#4 (the seventh of C7) is released and still sounds.

**496 Eugenia**

- **Bar 54, beat 1 (both spans).** D4 is dropped from A#2 A#3 D4. The right hand plays the same D4 (`d4~d16`), so this is a unison across hands, not an octave. The reason text says "octave", but the result is right. The third is kept.
- **Bars 67 and 99, beat 1.5 (18.0 cm).** G#4 is released under A#5. B4 (the third of the A♭ minor dyad) stays held, and the left hand plays G#2 G#3. The two bars are treated the same.

**441 Magnetic Rag**

- **Bars 38, 40 and 42, beat 4, and the same bars in later passes (46/48/50, 54/56/58, 62/64/66).** The right hand releases the tied F#4, G4 or C5 to the pedal when it strikes A5, A#5 or D#6. All twelve are treated the same.
- **Bars 50 and 66, beat 4.885.** D#6, the melody note, is released to the pedal when the A#4 grace note comes in. It had almost no length left, so the effect is nearly nothing. Mark that the grace note is played quickly.
- **Bar 68, beat 4.** A3 and D#4 (the third and seventh of F7) are released to the pedal when F2 F3 is struck. Both are needed, because the right hand is holding C5 and is not free. They keep sounding to the end of the bar.
- **Bars 119, 127, 135 and 143, beats 2 and 4, and bars 120 and 136, beat 4.** The bass A#2, F#2 or C#2 is released to the pedal. The matching bars are treated the same.
- **Bar 184, beat 4, and bar 185, beat 1.** The left hand takes F3 F4 and A#3 F4. This is what a pianist would play. The right hand keeps D#5 A5 C6 and D5 A#5, and the melody stays on top. The lower staff is silent in the source, so the left hand is free.
- **Bar 189, beat 2.** A#2 is released under the G#4 of the line `aes'(g ges)`. The right hand is busy, so it cannot take the note.

### Batch summary

```
REJECTED at 18.0 cm: 2
REJECTED at 20.1 cm: 2
REJECTED in 1543 Joplin: 0
REJECTED in 496 Joplin: 0
REJECTED in 441 Joplin: 4
REJECTED: 4
```

## Appendix: two pieces the first run used and then dropped

The first run of this measurement used Satie's Gymnopédie No. 2 (Mutopia 38) and Mozart's Sonata K. 331, variation 4 (Mutopia 618) in place of Tchaikovsky's Old French Song (2080) and the K. 331 theme (614). The reviewer rejected every row of both: 108 of 108 Satie rows (51 at 18.0 cm, 57 at 20.1 cm) and 440 of 440 Mozart rows (220 at each span). Its reasons were about the data, not the engine. In both pieces a staff is not a hand, although neither LilyPond source has a `\change Staff`, so the engine was given the wrong hand for most notes. The two pieces were taken out of the set, the report was generated again without them, and their 548 rows are not counted in any number above. The 18 other pieces' sections of the report are identical to those the reviewer judged.

**Satie, Mutopia 38** (reviewer, first run):

**Satie premise problem.** The holdout README says each staff holds the notes of one hand. That is false for Satie. In `38-satie-gymnopedie-no-2.ly`, `\context Staff = "treble" << \global \clef treble \top \middle >>` puts the melody (`top`) and the chord voice (`r4 <g e b>2`, `middle`) on one staff. Reading track 0 as the right hand therefore gives the right hand the melody and the accompaniment chord together. Bar 5 is an example. G5 is held (`g2.`) while B3 E4 G4 enters on beat 2, which is a 14th. No hand can play that, large or small. In Satie's piece the left hand plays the chord, after the bass note on beat 1 (`bottom`: `g2.`, with pedal). With the chord in the left hand, every chord at both spans spans an octave at most, apart from A3 to C5 in bars 12 and 47, which is a tenth only because C5 is the melody note, and that note belongs to the right hand. All of them already fit at 18.0 cm. The source does not label the hand, so this rests on the music and on the report's own "other hand still held" column. That column shows only the bass note, which the pedal carries.

**Mozart K. 331 variation 4, Mutopia 618** (reviewer, first run):

In the source, the upper staff holds two voices. Voice 1 is the theme in eighth-note thirds (A5 C#6, B5 D6, and so on). Voice 2 is the legato sixteenth figure, a broken third over a repeated E4 (A4 C#5, E4, and so on). The lower staff has only a bass on beat 1 (and a few bass notes in some bars, see the notes on bars 3 and 11 below), with spacer rests (`s`) for the rest of the bar. The report puts both upper voices in the right hand, so a chord such as A4 C#5 A5 C#6 spans more than two octaves. Every row is a fix for that.

This variation is written with crossed hands. The left hand is free for most of the bar, and a teacher gives it the high thirds. The `.ly` file does not mark the crossing. I am relying on the lower staff being empty and on how the piece is normally played.

The engine did the opposite. It handed an inner note of the sixteenth figure to the left hand, then pedalled the theme away. I reject every row. The same failures appear on each, so I group them by move with every bar and beat listed.
