# Holdout review

The voicing-reviewer (`.kiro/agents/voicing-reviewer.json`, with its prompt updated for the two run-20 changes below) judged every change in `docs/review/holdout-report.md` against the LilyPond sources in `docs/sources/holdout/`: 162 changed chords at 18.0 cm and 131 at 20.1 cm, in the same 20 Mutopia pieces as runs 18 and 19. This is a measurement: nothing in the engine was changed because of it. The engine was changed before it, for the two faults the run-19 measurement found (see the note at the top of `holdout-report.md`). The run-19 measurement is kept in `holdout-review-run19.md` and `holdout-report-run19.md`, the run-18 one in `holdout-review-run18.md` and `holdout-report-run18.md`.

## How it was run

- The reviewer ran as a sub-agent of the Kiro CLI session (the `voicing-reviewer` agent, with its tools as configured), in four runs at once, one request per group of pieces (Beethoven; Brahms, Schubert and Tchaikovsky; Scriabin, Grieg, Kuhlau, Mozart and Chopin; Joplin). A request named the report, the pieces and where the sources are, said the report was current, and asked for the reply in the agent's usual format. It carried no expected result. Before the runs, the Result block at the top of the report was replaced with "pending", so the earlier counts were not in the report. The replies below are copied unchanged, except that the headings are one level lower.
- The reviewer is read-only. In each run it read the report and the sources; none regenerated a report. The shell was refused in all four runs, so none could read the MIDI files.
- Two of the four runs say they opened the first lines of `docs/review/holdout-review.md` (the run-19 review, which was still in place under that name while they ran), so their verdicts may not be fully independent of it: the Beethoven run read the first 80 lines, the Joplin run the opening lines of its batch. The Scriabin run read `src/engine/rewriter.ts` to see why the engine chose two moves.
- Bars and beats are the report's. The reviewer found each passage by its notes where the MIDI file's bar count differs from the printed score (pickups, repeats). The Beethoven run notes that the 779 pickup in the sources README (0.5) differs from the LilyPond `\partial 8*5` (2.5 quarter notes); the one 779 row it rejects sits two beats earlier than the printed position.

## Result

| Span | Pieces | Chords out of reach | Chords rewritten | Accepted | Rejected | Still too wide, left as written |
|---|---|---|---|---|---|---|
| 18.0 cm | 20 | 228 | 162 (run 19: 154, run 18: 165) | 134 (125, 147) | 28 (29, 18) | 7 (16, 0) |
| 20.1 cm | 20 | 191 | 131 (run 19: 127, run 18: 136) | 114 (111, 127) | 17 (16, 9) | 3 (8, 0) |

"Out of reach" counts chords too wide for the span, held notes included. A chord the engine rewrites is counted once per hand. Accepted is every rewritten chord the reviewer did not reject, with or without a comment. Chords that are only a stretch (2,327 at 18.0 cm, 50 at 20.1 cm) are left as written. "Still too wide, left as written" are chords the engine does not change: no move fits them without letting go of the right hand's melody or giving up a note the rules keep. The reviewer judges changes, so these 10 chords are in no count of accepted or rejected rows.

Rejected rows by piece (18.0 cm / 20.1 cm): Beethoven 994 14 (10 / 4), Scriabin Op. 2 No. 1 (1029) 8 (4 / 4), Beethoven 1161 8 (4 / 4), Beethoven 939 5 (3 / 2), Joplin Magnetic Rag (441) 4 (2 / 2), Beethoven 295 3 (3 / 0), Scriabin Op. 59 No. 2 (445) 2 (1 / 1), Beethoven 779 1 (1 / 0). The other 12 pieces have none: seven have no change at either span (758, 2032, 2080, 1888, 234, 511, 614), and five have changes the reviewer accepts all (909, 2164, 1023, 1543, 496).

Main reasons for rejection:

| Reason | Rows (18.0 / 20.1) | Where | Changed since run 19? |
|---|---|---|---|
| An octave shift breaks an inner or bass line, or puts a note a second or a close third from the bass or the melody | 21 (14 / 7) | Beethoven 1161 bars 98, 99; 994 bars 25, 29, 71, 75, 127, 131 (18.0) and 135, 139 (20.1); 939 bar 27 beats 5.5, 6.5; 295 bars 11, 61 | No: the rows are the same as in run 19, which counted 29 (19 / 10) for this reason; the 1029 rows among them (bars 4, 6, 14, 29, 31 beat 3) are accepted with comments now. |
| An inner note moved up past the struck top note, under a held melody, lands on a key the melody strikes a sixteenth later | 6 (3 / 3) | Scriabin 1029 bars 6, 14, 31 beat 1.5 (G#4 to G#5, A#4 to A#5) | Yes, new. Run 19 left these notes out and accepted that with a comment. The octave-shift search now allows a shift up to the held melody (fault 1), and it allows landing on a key the same hand strikes again with a note that lasts as long (the Chopin Op. 28 No. 20 rule). The reviewer finds the extra attack changes the tune's rhythm and asks for the omit. |
| An inner note under a held melody is left out where moving it up an octave would keep it | 2 (1 / 1) | Scriabin 1029 bar 22 beat 1.5 | The row is the same as in run 19. The shift the reviewer asks for (B3 to B4) is still not tried here: the MIDI file has a grace-note B4 0.115 beat before beat 2, which counts as a key struck again while the shifted note is held. Bars 36 and 37, the other two rows of fault 1, are now octave shifts and the reviewer accepts them. |
| A hand-off from under the held melody on a grace note | 4 (2 / 2) | Joplin 441 bars 50, 66 beat 4.885 | Changed, still rejected: the left hand now lets go of G3 only (run 19: G3, C4 and D#4). The reviewer rejects the hand-off itself: the "held melody" is the echo D#6 still sounding when the MIDI file puts the grace note, which the reviewer reads as a timing artifact. Scriabin 1029 bar 8, the other row of fault 2, is now an octave shift and the reviewer accepts it with a comment. |
| A hand-off from under the held melody takes the first of two repeated notes and leaves the second too wide | 1 (1 / 0) | Beethoven 295 bar 53 beat 2.667 (the report lists beat 2.833 as still too wide) | Changed (no release now); the second note was left too wide in run 19 as well. |
| A note left out is the first note of a scale | 2 (2 / 0) | Beethoven 994 bars 135, 139 | No: same rows as run 19. |
| A held note released to the pedal smears a staccato scale | 4 (2 / 2) | Beethoven 994 bars 135, 139 beat 1.5 | No: same rows as run 19, which accepted them. |
| A drop of an octave double is cut from a line, or is not needed before the roll | 4 (2 / 2) | Beethoven 939 bar 27 beat 3 (2); Scriabin 445 bar 60 (2) | No: same rows as run 19. Run 19 rejected the 445 ones and accepted the 939 ones. |
| A grace note in the MIDI file is read as a chord note of the beat before | 1 (1 / 0) | Beethoven 779 bar 79 beat 2.948 | No: the row is the same as in run 19. The Schubert 1023 bar 72 rows, rejected for this reason in run 19, are accepted now. |

Of the 45 rejected rows, 11 are on chords the engine now changes differently from run 19 (Scriabin 1029 bars 6, 14, 31: 6; Joplin 441 bars 50, 66: 4; Beethoven 295 bar 53: 1). The other 34 are on rows identical to run 19, where run 19's reviewer rejected 37: the difference is the spread between two reviews of the same rows: this review accepts 1029's bar 4, 6, 14, 29 and 31 beat-3 shifts and Schubert 1023 bar 72, and rejects the Beethoven 939 drops at bar 27 beat 3, 779 bar 79 and the 994 releases at bars 135 and 139, which run 19 accepted.

## Batch: Beethoven: Mutopia 295, 939, 909, 1161, 779, 994

I reviewed `docs/review/holdout-report.md` (not regenerated) for Mutopia 295, 939, 909, 1161, 779 and 994 (Beethoven). That is 5, 13, 8, 4, 1 and 17 changed rows at 18.0 cm, and 0, 11, 8, 4, 0 and 11 at 20.1 cm, 82 rows in all. I checked every row against its LilyPond file in `docs/sources/holdout/`. In 939 (3/2, absolute pitches) I counted the bars by hand and matched each row by notes and by the report's held-note columns. In 295 I checked the rows against the relative-pitch source the same way.

I could not run shell commands, so I read files only. After forming most verdicts I opened the first 80 lines of `docs/review/holdout-review.md`. For 1161 I read the earlier rows before settling. I did not read the rest of that file.

Beat numbering note for 779: the source has `\partial 8*5`, which is 2.5 quarter notes, but `docs/sources/holdout/README.md` lists 0.5. The 779 row sits two beats earlier than the printed position. I found it by its notes.

### Rejected changes

#### 295 Pathétique, Adagio cantabile

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 11 | 2.5 | right | G#4 A#5 -> G#5 A#5 (Ab4 Bb5 -> Ab5 Bb5) | octave shift | Source line in `topsecondary`: `es, as es bes' as c as d`, i.e. Eb4 Ab4 Eb4 Bb4 Ab4 C5 Ab4 D5. The shifted Ab5 leaps a seventh up from C5 and a seventh down to D5, and sounds a major second under the Bb5 melody struck at the same instant. The left hand starts F2 F3 here, so it cannot take the note. | Leave out this one Ab4 sixteenth. Ab already sounds at 1.25 and 2.0, and F2 F3 carries the harmony. Or play it as written, a hair after the melody note. |
| 53 | 2.667 | right | G#3 (held A#4) -> L.H. takes G#3 | hand off | The figure is `d[( as)_. as_.]`: D4 at 2.5, then Ab3 at 2.667 and 2.833, both under the held Bb4. The engine moves only the first Ab3 and leaves the second as written (the report lists bar 53 beat 2.833 as still too wide). The bar cannot be played, and bars 3 and 31 got a clean fix. | The left hand takes both Ab3 repeats (2.667 and 2.833), as it takes the single Ab3 at 2.75 in bars 3 and 31. |
| 61 | 2.5 | right | G#4 A#5 -> G#5 A#5 | octave shift | Same as bar 11. In the triplet version the figure is `as[( c) c] as[( d) d]`. | Same as bar 11. |

**20.1 cm:** None.

#### 939 Prelude WoO 55 (3/2; bar and beat counted from the source by hand)

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 27 | 3 | left | F2 G#3 -> F2 (G#3 dropped) | drop doubled octave | The left hand has `aes2` (Ab3, half note) over `f,2` (F2), and Ab3 is the upper line `ees' d' c' bes \| aes2 \| f bes aes`. The right hand's Ab4 (`aes'8`) lasts only an eighth, so Ab sounds on beat 3 and then disappears for the next 3 beats, while Fm needs its minor third. The descending line Bb3 Ab3 is cut. | Roll the F2-Ab3 half-note tenth, bottom first. The right hand is busy, so it cannot take the note. |
| 27 | 5.5 | left | G#2 A#3 -> G#2 A#2 | octave shift | Ab2 and Bb2 form a major second in the bottom octave. The upper left-hand line `f bes aes` (F3 Bb3 Ab3) is turned upside down. | Keep Bb3. Break the ninth quickly with the bass first, or give Bb3 and Ab3 to the right hand, which holds only D4 here (`d'2`). |
| 27 | 6.5 | left | F2 G#3 -> F2 G#2 | octave shift | F2 and Ab2 are a close minor third in the lowest octave. Ab3 should step to the G3 of bar 28 (a rolled chord), but Ab2 would leap up a seventh to it. | Break the tenth with F2 first. Or give Ab3 to the right hand, which holds D4. Or leave out this passing eighth. |

**20.1 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 27 | 3 | left | F2 G#3 -> F2 | drop doubled octave | Same as at 18.0. | Same as at 18.0. |
| 27 | 6.5 | left | F2 G#3 -> F2 G#2 | octave shift | Same as at 18.0. | Same as at 18.0. |

#### 909 Op. 90, Nicht zu geschwind

None at either span.

#### 1161 Op. 78, Allegro vivace

The left hand has `<< { <fis b>8 <gis b>4 <gis b>8 ais! } \\ { dis,8 cis,8.( dis,16) e,8 fis,8 } >>`: a bass note under a dyad. The right hand plays the tune `fis' e'8. dis'16 cis' fis'` and is busy.

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 98 | 2.5 | left | D#2 F#3 B3 -> D#2 F#2 B2 | octave shift ×2 | The light staccato afterbeat dyad becomes a bass triad with a close minor third (D#2-F#2) in the bottom octave. | Keep the dyad where Beethoven wrote it. Play the bass a hair early with the pedal, or break the chord, bass first. |
| 99 | 1 | left | C#2 G#3 B3 -> C#2 G#2 B2 | octave shift ×2 | G#2-B2 is a muddy third just above the bass. | As in bar 98. |
| 99 | 2 | left | E2 G#3 B3 -> E2 G#2 B2 | octave shift ×2 | A low root-position triad (E2-G#2 is a third at about 82 and 104 Hz) replaces the afterbeat dyad. | As in bar 98. |
| 99 | 2.5 | left | F#2 A#3 -> F#2 A#2 | octave shift | F#2-A#2 is a third at about 92 and 116 Hz, which is muddy and heavy. | As in bar 98. |

**20.1 cm:** the same four rows (bars 98 beat 2.5; 99 beats 1, 2 and 2.5) are rejected for the same reasons, with the same alternative.

#### 779 Op. 10 No. 1, Prestissimo

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 79 | 2.948 | right | F5 (held E4 G4 A4 C5) -> release E4 to pedal | release held note to pedal | The source is the grace run `\grace { a'32[ c'' f''] } a''2\fp` in the second section. The preceding quarters are `<e' g'>` (E4 G4) and `c''` (C5). The held list is the MIDI's grace notes starting just before the barline, while those quarters are still sounding. A pianist lets the chord go as the run starts, so no stretch exists. The pedal would carry E4 into the F-A-C of the run and the F chord below it (`<f a c' f'>\arpeggio`). | Leave it as written. Release the E4 G4 C5 quarters a little early, or play the grace notes on the beat. |

**20.1 cm:** No changes.

#### 994 Op. 10 No. 2, Presto

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 25 | 1 | left | C2 D3 -> C2 D2 | octave shift | The source has voice 1 `d\staccato[ c b, a,]` (D3 C3 B2 A2, a falling scale) over `c,2~` (C2). The shift puts D2 a second above C2 in the lowest octave and turns the scale into D2 then C3. The right hand plays `<f g>` there and is busy. | Play C2 a hair early with the pedal. It is the same C as the previous bar's bass. Or break the ninth, bass first. |
| 29 | 1 | left | C2 D3 -> C2 D2 | octave shift | Same figure as bar 25 (the second `d c b, a,`). | Same as bar 25. |
| 71 | 1 | left | D3 E4 -> D3 E3 | octave shift | Voice 1 is `e'[ d' cis' b] a[ cis' b a]` over `d2~` (D3). E3 sits a second above D3, and the scale E4 D4 C#4 B3 becomes E3 then D4. The right hand has G5 A5. | Strike D3 a hair early with the pedal (it is tied for 4 beats). Or break the ninth, bass first. |
| 75 | 1 | left | D3 E4 -> D3 E3 | octave shift | Same as bar 71 (second pass of the figure). | Same as bar 71. |
| 127 | 1 | left | F2 G3 -> F2 G2 | octave shift | `g\staccato[ f e d]` is a falling scale over `f,2~`. G2 sits a second above F2 in the bottom octave, and the scale then jumps from G2 up to F3. | Play F2 a hair early with the pedal. Or break the ninth, bass first. |
| 131 | 1 | left | F2 G3 -> F2 G2 | octave shift | Same as bar 127. | Same as bar 127. |
| 135 | 1 | left | F2 G4 -> F2 | omit | G4 is the first note of the scale `g' f' e' d'`. Without it the scale starts on F4. F2 and G4 are two octaves and a second apart, so no hand can play them together. | Play F2 a hair early or as a quick grace with the pedal, then G4 on the beat. |
| 135 | 1.5 | left | F4 (held F2) -> F2 released to pedal | release held note to pedal | F2 is tied for 4 beats (`f,2~ f,2`). Holding it with the pedal from beat 1.5 also holds the staccato scale `f' e' d' \| c' e' d' c'`, so F4 E4 D4 C4 sound together for about 3.5 beats at forte. | Let F2 stop. Shorten it and keep the staccato scale clean, since F4 already carries the F. |
| 139 | 1 | left | F2 G4 -> F2 | omit | Same as bar 135 (the second `g' f' e' d'`). | Same as bar 135. |
| 139 | 1.5 | left | F4 (held F2) -> F2 released to pedal | release held note to pedal | Same as bar 135: the pedal smears the scale `f' e' d' \| c' e' d' c'` over the tied F2. | Same as bar 135. |

**20.1 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 135 | 1 | left | F2 G4 -> F2 G3 | octave shift | G3 is a ninth up from F2 and then leaps up to F4. The falling scale G4 F4 E4 D4 is broken. | As in bar 135 at 18.0. |
| 135 | 1.5 | left | F4 (held F2) -> F2 released to pedal | release held note to pedal | Same as at 18.0: the tied F2 is held in the pedal through the scale. | As at 18.0. |
| 139 | 1 | left | F2 G4 -> F2 G3 | octave shift | Same as bar 135. | Same as bar 135. |
| 139 | 1.5 | left | F4 (held F2) -> F2 released to pedal | release held note to pedal | Same as bar 135. | Same as bar 135. |

### Accepted with comments

- **295 bars 3 and 31, beat 2.75 (18.0 cm):** The left hand holds F3 (the eighth struck at 2.5) and takes Ab3 as the last sixteenth. It is only a minor third with F3, and the right hand keeps Bb4. Accepted as an ordinary two-hand voicing.
- **939 bars 4 and 37, beat 3 (both spans):** The left hand rests (`r2`) and takes Ab3 for a dotted quarter. Clean.
- **939 bar 17, beat 4.5 (18.0 cm):** The left hand holds F#3 (`fis4`) and takes C4 under the held D5. Accepted. The next eighth, Bb3 at beat 5 under D5, stays unplayable at both spans. A teacher would also give that Bb3 to the left hand, beside its G3.
- **939 bar 17, beat 5.5; bar 26, beat 1.5; bar 27, beat 6 (20.1 cm):** Releasing Bb3, F4 and Bb3 to the pedal affects only the last eighth of an inner note. Accepted.
- **939 bar 28, beat 1 (both spans):** The roll of the Eb2-G3 half-note tenth is accepted.
- **939 bar 33, beat 6.5 and bar 34, beat 1 (both spans):** The right hand rests (`r2`, then `r8`) and takes Bb3 then Ab3, so the line stays together. The thumb should hold Ab3 under the figure in bar 34.
- **939 bar 42, beat 1.5 (18.0 cm):** Releasing Db4 to the pedal is accepted. Use light pedal, because the melody Eb5 Db5 C5 passes over it.
- **939 bars 27 and 44, drop F4/G#3:** The 44/1 drop (Ab3 above Ab2) is accepted. The 27/3 drop is rejected above.
- **909, all 16 rows (bars 3, 27, 72, 96, 142, 166, 278, 280):** The left hand rests at beat 1.75, so B3 goes to a free hand. The left hand must jump from its bass octave to B3 and back within a sixteenth, so mark the fingering. At bar 280 the left hand also holds C#3 (a seventh below B3), so that row is a fitting two-hand dyad rather than a free hand.
- **994, bars 133, 134, 137 and 138, beats 1.5 (both spans):** Releasing F2 to the pedal is accepted. Only chord tones F4 and C4 follow. Ask for a light flick so the staccato stays crisp.
- **994, bars 134, 137 and 138, beat 1 (both spans):** Dropping F4 over F2 is accepted. F sounds on the beat, and the figure keeps its rhythm.

### Summary

Counts are rejected report rows of these six pieces only.

REJECTED: 31
REJECTED at 18.0 cm: 21
REJECTED at 20.1 cm: 10
REJECTED in 295: 3
REJECTED in 939: 5
REJECTED in 909: 0
REJECTED in 1161: 8
REJECTED in 779: 1
REJECTED in 994: 14

## Batch: Brahms, Schubert, Tchaikovsky: Mutopia 2164, 1023, 758, 2032, 2080

I reviewed `docs/review/holdout-report.md` for Mutopia 2164 (Brahms), 1023 and 758 (Schubert), and 2032 and 2080 (Tchaikovsky), at 18.0 and 20.1 cm. The report has 4 change rows for these pieces: Brahms bar 24 and Schubert 1023 bar 72, each at both spans. I checked all four against `docs/sources/holdout/2164-brahms-waltz-no-10.ly` and `docs/sources/holdout/1023-schubert-moments-musicaux-no-3-in-f-minor.ly`. Mutopia 758, 2032 and 2080 report "No changes: every chord fits" at both spans, so there was nothing to review. The report was not regenerated, as you asked. The shell was refused, so I could not open the MIDI files. I used the report's note names and found each passage in the LilyPond source by counting bars.

### Rejected changes

#### Brahms Waltz No. 10 (2164)

**18.0 cm:** None
**20.1 cm:** None

#### Schubert Moments Musicaux No. 3 (1023)

**18.0 cm:** None
**20.1 cm:** None

#### Schubert Ungarische Melodie (758), Tchaikovsky Morning Prayer (2032), Tchaikovsky Old French Song (2080)

None. The report lists no changes for these pieces at either span.

### Accepted with comments

**Brahms 2164, bar 24 beat 1, right hand, B3 G4 D5, roll (18.0 and 20.1 cm).**
- The source reads `<b g' d'>2 <g' b>4 | % 24`. The chord is a G major triad on a half note, and the left hand strikes `<g,, g'>` (G1 G2) on the same beat.
- B3 to D5 is a tenth (21.2 cm centre to centre), too wide at both spans. The interval itself is too wide, so dropping the doubled G4 would not help.
- The left hand starts a note on beat 1, so a hand-off is not allowed. An octave shift or an omission would break the melody D5, the third B or the root.
- A roll fits here. The chord is a sustained half note in the closing cadence of the first part, and it is not a fast or marching texture. The waltz is marked quarter = 160, and a roll of about 80 ms across three notes is short.
- Student marking: the roll puts the top note D5 slightly after the beat. Tell the student to roll quickly and arrive on D5 together with the bass G1.
- The same decision applies at both spans, so the two rows are consistent.

**Schubert 1023, bar 72 beat 2.943, right hand, D5 struck while A3 F4 are held, release A3 to the pedal (18.0 and 20.1 cm).**
- Bar 72 is `<a f'>4 <a f'>` in the right-hand staff. Counting bars from the two opening rests gives the last bar as 78, which matches the report.
- The note struck at 2.943 is the grace note `\grace d'16` that opens bar 73 (`\grace d'16 \stemUp c8 c16 ^( d c8 a )`). The report places it a sixteenth before the barline.
- A3 to D5 is an eleventh, too wide with A3 still under the finger. Releasing only A3 leaves F4 to D5, a sixth.
- A3 is the right hand's lowest note and not its melody, so the melody rule does not apply. The harmony is F major, and the left hand keeps F and C. The pedal keeps A3 sounding for its full length, and the next beat re-strikes A3.
- In practice this is a quarter-note chord whose A3 is let go about a sixteenth early for the grace note. A teacher would write the same thing.
- Student marking: pedal through the grace note, and lift the thumb off A3 as the grace note is played.
- Both spans get the same treatment, so the two rows are consistent.

**Limits of this review:** I could not check whether the A3 and C5 on bar 73 beat 1 fit at 20.1 cm, because I could not read the MIDI. The report does not flag that chord, so I treated it as fitting. It is not a change row.

### Summary

REJECTED at 18.0 cm: 0
REJECTED at 20.1 cm: 0
REJECTED in 2164: 0
REJECTED in 1023: 0
REJECTED in 758: 0
REJECTED in 2032: 0
REJECTED in 2080: 0
REJECTED: 0

## Batch: Scriabin, Grieg, Kuhlau, Mozart, Chopin: Mutopia 1029, 445, 1888, 234, 614, 511

I reviewed `docs/review/holdout-report.md` for Scriabin 1029 and 445, Grieg 1888, Kuhlau 234, Mozart 614 and Chopin 511, at 18.0 and 20.1 cm. I checked 82 change rows against the LilyPond sources in `docs/sources/holdout/`: 1029 has 47 at 18.0 and 33 at 20.1, and 445 has 1 at each span. Grieg, Kuhlau, Mozart and Chopin have no change rows at either span, so there was nothing to judge. I rejected 10 rows: 4 repeated change types in the Scriabin Etude and the final chord of the Scriabin Prelude, each at both spans. I did not run any command. I read `src/engine/rewriter.ts` to check why the engine chose two of the moves.

### Rejected changes

#### Scriabin, Etude Op. 2 No. 1 (1029), 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 6 | 1.5 | right | G#4 B4 (B5 held) -> B4 G#5 | octave shift | Source, upper voice 1: `b'8. gis16 gis4 e`. The melody is B5 (dotted eighth), then G#5 on 1.75. The shifted G#5 sounds from 1.5, so the tune's G#5 on 1.75 lands on a key already down. That adds an extra G#5 attack and pre-empts the step B5 to G#5. The engine allows it because the melody re-strikes the key with a note that lasts as long. Musically it changes the tune's rhythm. | Leave out G#4. The left hand still holds D#3 G#3, so G# is not lost. Play B4 under the held B5. |
| 14 | 1.5 | right | A#4 C#5 (C#6 held) -> C#5 A#5 | octave shift | Same fault. Source: `des'8. bes16 bes4 ges`. The melody is C#6, then A#5 on 1.75. The shifted A#5 sounds from 1.5 and the melody's A#5 re-strikes it. | Leave out A#4. The left hand holds F3 A#3, so A# is not lost. Play C#5 under the held C#6. |
| 22 | 1.5 | right | B3 A4 (D5 held) -> A4 | omit | B3 (Cb) is the seventh of the Db7 chord: C#3 and F3 in the left hand, plus B3 and G#4/A4. The engine read D as the root because the melody D5 (Ebb) counted as a chord note. D5 is an appoggiatura that resolves to C#5 on beat 2. The same chord keeps its B on beats 1, 2, 2.5 and 3, so only this eighth loses it, leaving A4 and D5. | Shift B3 to B4 as on beats 1 and 2, giving A4 B4 under D5. The grace-note B before beat 2 (voice 3, `\acciaccatura ces8`) is just re-struck after a slightly early lift. |
| 31 | 1.5 | right | G#4 B4 (B5 held) -> B4 G#5 | octave shift | Repeat of bar 6 (`b'8. gis16 gis4 e`). Same fault. | Same as bar 6: leave out G#4. |

#### Scriabin, Etude Op. 2 No. 1 (1029), 20.1 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 6 | 1.5 | right | G#4 B4 (B5 held) -> B4 G#5 | octave shift | Same as at 18.0. | Leave out G#4. |
| 14 | 1.5 | right | A#4 C#5 (C#6 held) -> C#5 A#5 | octave shift | Same as at 18.0. | Leave out A#4. |
| 22 | 1.5 | right | B3 A4 (D5 held) -> A4 | omit | Same as at 18.0. The seventh of Db7 disappears for one eighth. | Shift B3 to B4. |
| 31 | 1.5 | right | G#4 B4 (B5 held) -> B4 G#5 | octave shift | Same as at 18.0. | Leave out G#4. |

#### Scriabin, Prelude Op. 59 No. 2 (445), 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 60 | 1 | left | C1 C2 A#2 E3 A#3 -> C1 C2 A#2 (rolled) | drop doubled octave (A#3), drop doubled octave (E3), roll | This is the final chord, `\acciaccatura <c,, c'> <c c' bes' e bes'>2. ~`, a dotted half tied over the next bar. It is sustained, so a roll on its own makes it playable. The two drops were not needed, because C1 C2 A#2 is still far too wide and still needs the roll. A#3 and E3 give the last chord its weight. | Roll all five notes from C1 up with the pedal and keep E3 and A#3. |

#### Scriabin, Prelude Op. 59 No. 2 (445), 20.1 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 60 | 1 | left | C1 C2 A#2 E3 A#3 -> C1 C2 A#2 (rolled) | drop doubled octave, drop doubled octave, roll | Same as at 18.0. | Roll all five notes. |

#### Grieg (1888), Kuhlau (234), Mozart (614), Chopin (511)

| Bar | Beat | Hand | Change | Move | Why | Instead |
|---|---|---|---|---|---|---|
| None | | | | | The report lists no changes at 18.0 or 20.1 cm. | |

### Accepted with comments

All of these are in Scriabin 1029 unless stated. I accept the rows and would mark the points for the student.

- **Bars 1, 2, 26, 27 beat 1 (left), dropping G#3 or F#3.** The source marks these chords `\arpeggio`. Rolling them and keeping every note is just as good, and the roll would let the student keep the top note.
- **Bars 4 and 29 beat 1, bar 29 beat 3 (left), octave shifts C#4 to C#3 and C4 to C3.** The third and seventh are kept and the bass is untouched. The voice order changes, so mark it.
- **Bars 6 and 31 beat 3, bar 14 beat 3 (left), D#4 to D#3 and F4 to F3.** The moved note now sits a major second above the held C#3 or D#3. It also turns a repeated tenor note into an octave jump. Omitting the D#4 or F4 is the alternative, since it is a non-chord tone. The 20.1 cm row for bar 14 beat 3 is the same.
- **Bars 5, 7, 9, 11, 13, 15, 30 and 32 (left), release of a held bass note to the pedal.** The bass is a LH pedal point, and the released note is never the right hand's melody. Tell the student to lift the pedal at the next bass change.
- **Bars 19, 21 beat 1.885 and 36 (right), release of an inner note to the pedal.** These release an inner note, not the melody, so they are fine.
- **Bar 8 beats 2 to 3.5 (right), F#3 to F#4.** F#4 now sits directly under the melody G#4. It is the seventh and cannot be left out, and the left hand is not free.
- **Bars 17, 19, 20, 34, 36 and 37 (right), inner note up an octave.** Examples are D#4 to D#5 and C#4 to C#5. The melody is kept and the harmony is unchanged. The new second under the top note (for example C#5 under D#5) is close but acceptable.
- **Bar 21 (right).**
  - The beat 1.5 chord (C#4 C5 under D#5) is left as written, although the beat 2 chord is identical and gets a shift. The student still meets a ninth at 18.0.
  - The beat 2 shift puts C#5 directly after the grace note C#5 (1.885) and next to C5 and D#5, which makes a cluster.
  - Bar 22 beat 2 re-strikes B4 right after the grace-note B4 in the same way.
- **Report wording.** The per-piece text says "every chord fits" for Grieg, Kuhlau, Mozart and Chopin. The summary table counts 124, 4, 12 and 4 stretch chords at 18.0. These are within edge of reach and are not rewritten by design.

### Summary

REJECTED at 18.0 cm: 5
REJECTED at 20.1 cm: 5
REJECTED in 1029 Scriabin: 8
REJECTED in 445 Scriabin: 2
REJECTED in 1888 Grieg: 0
REJECTED in 234 Kuhlau: 0
REJECTED in 614 Mozart: 0
REJECTED in 511 Chopin: 0
REJECTED: 10

Files read: `docs/review/holdout-report.md` (the Scriabin 1029 and 445 sections and the pieces after them), `docs/sources/holdout/README.md`, `1029-scriabin-etude.ly` (bars cited by their `% bar` markers), `445-scriabin-prelude.ly` (last two bars of the `lower` staff), and `src/engine/rewriter.ts`. The read tool gave no line numbers, so I cite bars instead.

## Batch: Joplin: Mutopia 1543, 496, 441

I reviewed `docs/review/holdout-report.md` for Joplin's Wall Street Rag (Mutopia 1543), Eugenia (496) and Magnetic Rag (441) at 18.0 and 20.1 cm. That is 125 change rows: 1543 has 32 at 18.0 and 31 at 20.1, 496 has 3 and 1, and 441 has 29 and 29. I read the three LilyPond sources in `docs/sources/holdout/` and placed each row by its notes.

- **Wall Street Rag:** report bar equals the `%N` comment in the source.
- **Magnetic Rag:** the MIDI is unfolded and the 1-beat pickup is the `\partial 4` chord at `%22`. Report bar equals source `%N` + 14 on the first pass of the B strain (%23–%38) and + 30 on the second pass. In the Des section (`%67`–`%84`), + 52 on the first pass and + 68 on the second. In the last section (`%102`–`%109`), + 81. I verified this by the notes of every Magnetic Rag row.
- **Eugenia:** it has no bar comments. I placed the rows by their notes, and the limits are below.
- **Reading limits:** I could not read the MIDI files and I did not regenerate the report.
- **Earlier review:** while checking the file list I opened `docs/review/holdout-review.md` and saw the Joplin batch's opening lines, so my verdicts may not be fully independent of them. I had reached my verdicts from the sources before that.

### Rejected changes

#### Mutopia 1543, Wall Street Rag

**18.0 cm:** None

**20.1 cm:** None

#### Mutopia 496, Eugenia

**18.0 cm:** None

**20.1 cm:** None

#### Mutopia 441, Magnetic Rag

**18.0 cm**

| Bar | Beat | Hand | Change (original -> rewritten) | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 50 | 4.885 | right | RH A#4 (Bb4), with C5 and D#6 still held -> left hand plays A#4, releases G3 to the pedal, keeps C4 D#4; right hand keeps D#6 | hand off + L.H. releases G3 | Source `%36`–`%37`: `<<{s2 r8 g8 ees'4} \\ {ees,4 d8 c ~ c2}>> | \acciaccatura { bes16[ c] }d8 c bes a …`. The A#4 is the first grace note `bes16` of bar `%37`. MIDI plays it just before beat 5, while the written `ees'4` (Eb6) is still sounding, so the "held melody" is a timing artifact. The right hand lifts Eb6 as it drops to the grace notes, as it does in `%28`–`%29`, which the report leaves alone. The left hand is not free either. It holds the beat-4 chord G3 C4 D#4 (`<g c ees>`). It would have to drop G3 and put a grace note on A#4 a tenth of a beat before it leaps to D2 D3 (`<d d,>` at the start of `%37`). The ornament moves to the wrong hand and the left-hand bass leap is endangered. | Leave as written. The right hand lets go of Eb6 on its way down and plays Bb4–C5 into D5. If the student cannot manage the grace notes, leave out the Bb4 and play C5 into D5. |
| 66 | 4.885 | right | Same chord as bar 50, second pass of the B strain (`%36` into `%37`) | hand off + L.H. releases G3 | Same as bar 50 beat 4.885. | Same as bar 50 beat 4.885. |

**20.1 cm**

| Bar | Beat | Hand | Change (original -> rewritten) | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 50 | 4.885 | right | Same row as at 18.0 cm | hand off + L.H. releases G3 | As at 18.0 cm. | As at 18.0 cm. |
| 66 | 4.885 | right | Same row as at 18.0 cm | hand off + L.H. releases G3 | As at 18.0 cm. | As at 18.0 cm. |

### Accepted with comments

**Wall Street Rag (1543), left hand, both spans unless noted.** All of these are the same stride pattern. A bass note or octave is written as a quarter, and the off-beat chord follows an eighth later. The hand cannot hold the bass and play the chord, and the pedal carries it. Hands match the source: every left-hand row is in the lower staff, every right-hand row in the upper. The repeated bars are treated alike.

- **Bars 23, 27 and 31 (beats 1.5 and 2.5); bars 24 and 32 (1.5, 2.5); bars 25 and 33 (1.5); bar 28 beat 2.5; bar 33 beat 2.5.**
  - These release the notated bass (E2 E3, D#2 D#3, D2 D3, G1 G2, C2 C3, E2).
  - The rows that release both notes need it. For example, D3 under C4 D4 F4 would still be a minor tenth.
  - Bar 23 beat 1.5 and bars 27 and 31 beat 1.5 release only E2 and keep E3 under G3 C4 E4. That octave fits at 18.0 cm but is an edge case. Tell the student to let go of E3 too.
  - Bar 33 beat 2.5 shows only G3 as struck because the `<e g>` E3 coincides with the held E3 in the MIDI.
- **Bar 38 beat 2 (C2 struck, G3 released).**
  - Source `%38` is `g'4~g8` over `c,8[ g] c,4`.
  - Releasing the upper tied G3 for the bass leap to C2 loses nothing. The right hand also holds the tied C5 E4 and plays G at beat 2.5.
- **Bars 39, 43 and 47 (beat 1, drop A3; beats 1.5 and 2.5, release F2 or C2); bar 40 beat 2.5; bar 42 beats 1.5 and 2.5.**
  - A3 is a copy of the right hand's A4 struck on the same beat (`<f a>16`). The F harmony keeps its third.
  - The A third drops out for only a sixteenth (beat 1.25, where the right hand plays `<g bf>`) until the left hand's chord at beat 1.5. That is acceptable.
  - Bar 42 beat 2.5 keeps the dominant-seventh C3 E3 A#3 intact.
  - Bars 39, 43 and 47 get identical treatment, and bars 44 and 48 are correctly left alone.
- **Bar 42 beat 1.25 (right hand), both spans.**
  - Source `%42`: the right hand has the tied inner pair `<c a>4~` (A3 C4) and plays `r16 <f' a>[ <e a> <d a'>]` above it. A3 and C4 are inner notes, so there is no melody problem.
  - Both must be released, because C4 would still be a tenth or more below A5.
  - Mark the pedal.
- **Bar 50, beats 1.5 and 1.75 (right hand), both spans.**
  - The tied A-major triad `<a e cs>4~` is released C#4 first, then E4, under the figure `<cs e>`, `<cs a'>`.
  - Releasing them in sequence is what a pianist does. The melody notes on top stay.
- **Bar 50 beat 2.5 (left hand, 18.0 cm only).** Release G2 under E3 A3 (`<a e>`). Same stride pattern.
- **Bar 70 beat 2.75 (right hand), both spans.** The hand leaps to E6 (`e'16`). Releasing the inner A#4 is harmless. Bb is still in the left hand's C7 chord (`<bf c e>`).

**Eugenia (496).**

- **Bar 54 beat 1 (left hand), both spans.**
  - The left hand's `<bes d bes,>` is Bb2 Bb3 D4. The right hand strikes the same D4 on the same beat (voice 2 `d4~d16`), together with Bb4.
  - Dropping the left hand's D4 removes a unison. The third stays.
- **Bars 67 and 99 beat 1.5 (right hand), 18.0 cm only.**
  - Releasing Ab4 from the dotted-quarter pair `<ces aes>4.` (the report's G#4 B4) under Bb5 is fine. The left hand strikes Ab2 Ab3 at the same moment, so the root is kept.
  - The two rows match each other, in the trio's copy of the phrase.
  - I could not line the left-hand notes up exactly with the source. I judged on the report's columns and the right-hand texture, which I did match.

**Magnetic Rag (441).**

- **Bars 38, 40, 42, 46, 48 and 50, beat 4, and the repeats at bars 54, 56, 58, 62, 64 and 66.**
  - These are the right hand's tied inner notes F#4, G4 and C5, released to the pedal when the hand strikes A5, A#5 or D#6.
  - The held note is below the struck note, so the "melody never released" rule does not apply.
  - The notes belong to the harmony of the bar (D7, G, Cm), so the pedal does not clash.
  - The first and second passes are treated alike.
- **Bar 68 beat 4 (left hand).**
  - Source `%39`: A3 and D#4 (`<a ees'>2`) are released as F2 F3 is struck. They are the third and seventh of the F7, and the pedal keeps them sounding to the end of the bar.
  - Alternatively the student could roll the bass up to them.
- **Bars 119, 127, 135 and 143 (beats 2 and 4) and bars 120 and 136 (beat 4).**
  - These release the bass note of the half-note octave (Bb2, Gb2, Db2) under an off-beat chord.
  - Bars 128 and 144 correctly differ from 120 and 136, because `%76` is written differently.
- **Bars 184 (beats 3 and 4) and 185 (beat 1), right hand.**
  - The source writes the lower voice in the right-hand staff (`ees8 d4. f,4 <f f,>` in `%103`), with `s1` spacers in the left-hand staff, and the same lower voice goes to the left hand on its repeat (`%107`).
  - The left hand is free at these beats, and it plays the notes it plays when the passage returns: F4 on beat 3, then F3 F4, then Bb3 F4. This is an ordinary two-hand voicing.
  - The right hand keeps the melody (D6, C6 and Bb5).
- **Bar 189 beat 2 (left hand).** Releasing Bb2 under the chromatic line Ab4 G4 Gb4 (`aes'(g ges)`) over the held Bb octave is correct. Pedal it.

### Summary

REJECTED at 18.0 cm: 2
REJECTED at 20.1 cm: 2
REJECTED in 1543 Wall Street Rag: 0
REJECTED in 496 Eugenia: 0
REJECTED in 441 Magnetic Rag: 4
REJECTED: 4
