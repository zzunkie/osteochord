# Holdout review

The voicing-reviewer (`.kiro/agents/voicing-reviewer.json`, with the teacher rules made permanent in run 19) judged every change in `docs/review/holdout-report.md` (as it was in run 19, now `holdout-report-run19.md`) against the LilyPond sources in `docs/sources/holdout/`: 154 changed chords at 18.0 cm and 127 at 20.1 cm, in the same 20 Mutopia pieces as run 18. This is a measurement: nothing in the engine was changed because of it. The run-18 measurement, with the engine before the teacher rules, is kept in `holdout-review-run18.md` and `holdout-report-run18.md`.

## How it was run

- The reviewer ran headless (`kiro-cli chat --agent voicing-reviewer --no-interactive --trust-workspace "<request>"`), in four runs at once, one request per group of pieces (Beethoven; Brahms, Schubert and Tchaikovsky; Scriabin, Grieg, Kuhlau, Mozart and Chopin; Joplin). A request named the report, the pieces and where the sources are, said the report was current, and asked for the reply in the agent's usual format. It carried no expected result. Before the runs, the Result block at the top of the report was replaced with "pending", so the run-18 counts were not in front of the reviewer. The replies below are copied unchanged, except that the headings are one level lower.
- The reviewer is read-only. In each run it read the report and the sources; it did not regenerate any report. After the runs the report was generated once more, which added only the "Still too wide after the rewrite" lines (no change rows differ).
- Bars and beats are the report's. The reviewer found each passage by its notes where the MIDI file's bar count differs from the printed score (pickups, repeats).

## Result

| Span | Pieces | Chords out of reach | Chords rewritten | Accepted | Rejected | Still too wide, left as written |
|---|---|---|---|---|---|---|
| 18.0 cm | 20 | 228 | 154 (run 18: 165) | 125 (147) | 29 (18) | 16 (0) |
| 20.1 cm | 20 | 191 | 127 (run 18: 136) | 111 (127) | 16 (9) | 8 (0) |

"Out of reach" counts chords too wide for the span, held notes included. A chord the engine rewrites is counted once per hand. Accepted is every rewritten chord the reviewer did not reject, with or without a comment. Chords that are only a stretch (2,327 at 18.0 cm, 50 at 20.1 cm) are left as written. "Still too wide, left as written" are chords the engine no longer changes: in run 18 each of them let go of the right hand's melody to the pedal, which the teacher rules forbid, and here the left hand could not take the notes under the melody. They are listed in the report under each span. The reviewer judges changes, so these 24 chords are in no count of accepted or rejected rows.

Rejected rows by piece (18.0 cm / 20.1 cm): Scriabin Op. 2 No. 1 (1029) 14 (9 / 5), Beethoven 994 10 (8 / 2), Beethoven 1161 8 (4 / 4), Joplin Magnetic Rag (441) 4 (2 / 2), Beethoven 939 3 (2 / 1), Beethoven 295 2 (2 / 0), Scriabin Op. 59 No. 2 (445) 2 (1 / 1), Schubert Moments musicaux No. 3 (1023) 2 (1 / 1). The other 12 pieces have none: seven have no change at either span (758, 2032, 2080, 1888, 234, 511, 614), and five have changes the reviewer accepts all (909, 779, 2164, 1543, 496).

Main reasons for rejection:

| Reason | Rows (18.0 / 20.1) | Where | New in run 19? |
|---|---|---|---|
| An octave shift breaks an inner or bass line, or puts a note a second or a close third from the bass or the melody | 29 (19 / 10) | Beethoven 1161 bars 98, 99; 994 bars 25, 29, 71, 75, 127, 131, 135, 139; 939 bar 27; 295 bars 11, 61; Scriabin 1029 bars 4, 6, 14, 29, 31 | No: the rows are the same as in run 18, which rejected 17 rows for this reason (in 994, 1029, 939 and 295) and accepted the 1161 rows and 1029 bars 4 and 29. |
| An inner note under a held melody is left out where moving it up an octave would keep it | 5 (3 / 2) | Scriabin 1029 bars 22, 36, 37 | Yes: run 18 let go of the melody here. The octave-shift search keeps a shifted note below the highest note the hand strikes, not below the held melody, so the shift the reviewer asks for is not tried. |
| A hand-off from under the held melody lets the left hand go of more than it needs | 5 (3 / 2) | Scriabin 1029 bar 8 beat 3 (the left hand could take F#3 and keep G#2 E3); Joplin 441 bars 50 and 66 beat 4.885 (a grace note, after which the left hand lets go of its whole beat-4 chord) | Yes: run 18 let go of the melody here. The move makes the left hand free (it lets go of everything it holds), as the hand-off rule asks. |
| A note left out is the first note of a scale | 2 (2 / 0) | Beethoven 994 bars 135, 139 | No: same rows as run 18, which counted them with the octave shifts. |
| The roll the final chord needed anyway makes the two drops before it pointless | 2 (1 / 1) | Scriabin 445 bar 60 | No: as in run 18. |
| A grace note in the MIDI file is read as a chord note of the beat before | 2 (1 / 1) | Schubert 1023 bar 72 | No: as in run 18. |

Of the 45 rejected rows, 10 are on chords the engine now changes differently from run 18 (the two new reasons). The other 35 are on rows identical to run 18, where run 18's reviewer rejected 23: the difference (Beethoven 1161 bars 98-99, more of 1029's octave shifts, two 994 omits) is the spread between two reviews of the same rows. The Joplin 441 bar 184 rows that run 18 rejected (a held note released where the free left hand could take a note) are now hand-offs from under the melody, and this review accepts them.

## Batch: Beethoven: Mutopia 295, 939, 909, 1161, 779, 994

I reviewed `docs/review/holdout-report.md` for Mutopia 295, 939, 909, 1161, 779 and 994 (Beethoven) at 18.0 and 20.1 cm. That is 5, 13, 8, 4, 1 and 17 changes at 18.0 cm, and 0, 11, 8, 4, 0 and 11 at 20.1 cm, so 82 rows in all. I checked each row against the LilyPond source where I could find the bar. In 939 (WoO 55, 3/2 time, many overlapping voices) I could not match every report bar to a source line, so my verdicts on its rows rest on the report's columns and the musical context. That includes both of its rejected rows (bar 27).

### Rejected changes

#### 295 Pathétique, Adagio cantabile

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 11 | 2.5 | right | G#4 A#5 -> G#5 A#5 | octave shift | The inner sixteenth-note line (`es, as es bes' as c as d`) lands a second under the melody Bb5. The tune has just sounded Ab5 on beat 2, so the line now repeats the melody's own note. The rewrite also leaves the inner voice's register. The left hand starts F2 F3 here, so it cannot take the note. | Leave out that one inner Ab4 sixteenth, since the pedal still carries Ab from the previous beat. Alternatively, play it as written with a small break between the two notes. |
| 61 | 2.5 | right | G#4 A#5 -> G#5 A#5 | octave shift | Same bar as bar 11 (triplet version), same problem. | Same as bar 11. |

**20.1 cm:** None.

#### 939 Prelude WoO 55

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 27 | 5.5 | left | G#2 A#3 -> G#2 A#2 | octave shift | G#2 and A#2 form a major second in the second octave, which is mud. A#3 is also the Bb root of the harmony, and its upward line is lost. The right hand holds D4, so it cannot take the note. | Keep A#3 where it is and break the minor ninth quickly, bass first. If that is too awkward, play G#2 early with the pedal. |
| 27 | 6.5 | left | F2 G#3 -> F2 G#2 | octave shift | F2 and G#2 are a close minor third at about 87 and 104 Hz, which is muddy. The right hand holds D4, so it cannot take the note. | Break the tenth (F2, then G#3), or play F2 slightly early with the pedal. |

**20.1 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 27 | 6.5 | left | F2 G#3 -> F2 G#2 | octave shift | Same as at 18.0 cm. | Same as at 18.0 cm. |

#### 909 Op. 90, Nicht zu geschwind

None at either span.

#### 1161 Op. 78, Allegro vivace

The source texture is voice 1 `<fis b>8 <gis b>4 <gis b>8 ais!` over voice 2 `dis,8 cis,8.( dis,16) e,8 fis,`. The left hand is a bass note under a held dyad (`<fis b>`, `<gis b>`, `<ais!>`).

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 98 | 2.5 | left | D#2 F#3 B3 -> D#2 F#2 B2 | octave shift x2 | The dyad drops into close thirds at about 77 to 123 Hz. The line also moves from the dyad's own register. The right hand starts F#4, so it is busy. | Keep the dyad where Beethoven wrote it. Take the bass note a hair early with the pedal, or spread it quickly. |
| 99 | 1 | left | C#2 G#3 B3 -> C#2 G#2 B2 | octave shift x2 | G#2 and B2 form a muddy third. B2 also sits close to C#2. | As in bar 98. |
| 99 | 2 | left | E2 G#3 B3 -> E2 G#2 B2 | octave shift x2 | A root-position triad at E2 is muddy. | As in bar 98. |
| 99 | 2.5 | left | F#2 A#3 -> F#2 A#2 | octave shift | F#2 and A#2 form a muddy third. | As in bar 98. |

**20.1 cm:** the same four rows, with the same reasons and the same alternative (bar 98 beat 2.5; bar 99 beats 1, 2 and 2.5).

#### 779 Op. 10 No. 1, Prestissimo

None at either span.

#### 994 Op. 10 No. 2, Presto

The left-hand voice-1 line is a scale that runs under a held bass note.

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 25 | 1 | left | C2 D3 -> C2 D2 | octave shift | The line `d c b, a,` begins an octave low. D2 sits against C2 as a second in the bass. | Play C2 slightly early with the pedal and D3 on the beat. |
| 29 | 1 | left | C2 D3 -> C2 D2 | octave shift | Same as bar 25. | Same as bar 25. |
| 71 | 1 | left | D3 E4 -> D3 E3 | octave shift | The line `e' d' cis' b a cis' b a` is broken by E3 followed by D4. D3 and E3 form a second. | Play D3 early with the pedal and E4 on the beat. |
| 75 | 1 | left | D3 E4 -> D3 E3 | octave shift | Same as bar 71. | Same as bar 71. |
| 127 | 1 | left | F2 G3 -> F2 G2 | octave shift | The scale `g f e d` loses its first note to the bass register. F2 and G2 form a second. | Play F2 early with the pedal and G3 on the beat. |
| 131 | 1 | left | F2 G3 -> F2 G2 | octave shift | Same as bar 127. | Same as bar 127. |
| 135 | 1 | left | F2 G4 -> F2 | omit | G4 starts the scale `g' f' e' d'`, and dropping it leaves a hole on the beat. | Play F2 early with the pedal, then G4 on the beat. |
| 139 | 1 | left | F2 G4 -> F2 | omit | Same as bar 135. | Same as bar 135. |

**20.1 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 135 | 1 | left | F2 G4 -> F2 G3 | octave shift | The scale now starts a seventh below F4, and G3 sits above F2 only as a ninth. The line is broken. | Play F2 early with the pedal and G4 on the beat. |
| 139 | 1 | left | F2 G4 -> F2 G3 | octave shift | Same as bar 135. | Same as bar 135. |

### Accepted with comments

- **295, bars 3, 31 and 53 (18.0 cm).** The left hand takes Ab3 and lets go of F3. Releasing F3 is not needed, because F3 with Ab3 is a plain third. The left hand does hold F3 here, so this is not a strictly free hand. It is an ordinary left-hand voicing, so I accept it. The three bars are treated the same.
- **909, bars 3, 27, 72, 96, 142, 166 and 278 (both spans), and bar 280.** The left hand is resting on the sixteenth (`<cis, cis>8 r <dis, dis>`), so it takes the inner B3. Bar 280 also releases C#3 to the pedal, which is harmless. All of these are consistent. A teacher might also just leave that B3 out.
- **939.** I accept these at both spans unless noted:
  - the hand-offs in bars 4, 33, 34 and 37;
  - bar 17 beat 4.5 at 18.0 cm, which also drops an unneeded F#3 release;
  - the right-hand releases of an inner note to the pedal (bar 17 beat 5.5, bar 26 beat 1.5, and bar 42 beat 1.5 at 18.0 cm);
  - the doubled-octave drops in bars 27 beat 3 and 44;
  - the roll in bar 28 (the chord is sustained).
- **939, bar 27 beat 6 (20.1 cm).** Releasing A#3 to the pedal under the new bass G2 is fine.
- **779, bar 79 beat 2.948 (18.0 cm).** The held-note release is accepted. F5 is the last grace note of `\grace { a'32[ c'' f''] } a''2`. The held E4 only has a few hundredths of a beat left, so the pedal cannot smear it into the F harmony.
- **994, bars 133, 134, 135, 137, 138 and 139, both spans.** The F2 releases at beat 1.5 and the F4 doubled-octave drops at beat 1 are accepted. F4 is struck again at beat 1.5, so the pattern survives and the pedal carries F2. The bars are treated alike.

REJECTED: 23
REJECTED at 18.0 cm: 16
REJECTED at 20.1 cm: 7
REJECTED in 295: 2
REJECTED in 939: 3
REJECTED in 909: 0
REJECTED in 1161: 8
REJECTED in 779: 0
REJECTED in 994: 10

## Batch: Brahms, Schubert, Tchaikovsky: Mutopia 2164, 1023, 758, 2032, 2080

I reviewed `docs/review/holdout-report.md` for Mutopia 2164 (Brahms), 1023 and 758 (Schubert), and 2032 and 2080 (Tchaikovsky), at 18.0 and 20.1 cm. The report has 4 changed rows for these pieces: Brahms bar 24 beat 1 and Schubert 1023 bar 72 beat 2.943, each at both spans. 758, 2032 and 2080 have no changes at either span ("No changes: every chord fits"), so there was nothing to judge. I checked the other rows against `2164-brahms-waltz-no-10.ly` and `1023-schubert-moments-musicaux-no-3-in-f-minor.ly`. I could not read the MIDI files, so I located the Schubert row by its notes. I did not regenerate the report.

### Rejected changes

#### 2164 Brahms, Waltz No. 10, Op. 39

**18.0 cm:** None

**20.1 cm:** None

#### 1023 Schubert, Moments Musicaux No. 3

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 72 | 2.943 | right | D5 struck with A3 F4 still held -> D5 with F4 held, A3 released to the pedal | release held note to pedal | The D5 is the grace note `\grace d'16 c8` at the start of bar 73. The MIDI plays it a sixteenth early, so it lands 0.057 beat before the end of the written chord `<a f'>4` in bar 72. The hand lifts that chord as it plays the grace note, so A3 is never held under D5 and the A3-to-D5 stretch does not exist in performance. The pedal release is not needed. It also adds a note to the student's copy that the composer did not write. | Play as written. Take the grace D5 as the chord is released. No marking. |

**20.1 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 72 | 2.943 | right | D5 struck with A3 F4 still held -> D5 with F4 held, A3 released to the pedal | release held note to pedal | Same row as at 18.0 cm. The grace D5 of bar 73 only looks like a stretch because of its early MIDI timing. | Play as written. |

### Accepted with comments

- **2164 Brahms, bar 24 beat 1, right hand, 18.0 and 20.1 cm.** The change rolls B3 G4 D5, which is the chord `<b g' d'>2`. It is a half note and the only sustained chord of this size in the piece. The span from B3 to D5 is a tenth, which is too wide at both spans. The left hand strikes G1 G2 on the same beat and holds nothing, so a hand-off is not possible. No note is lost, and the roll leaves the harmony and melody as written. Mark it so the student starts the roll slightly before the beat and lands D5 on the beat. The rolled D5 would otherwise sound about 80 ms late, which matters at the printed tempo of 160. The bar 31 repeat of this cadence is `<b g'>2`, a sixth that fits, so there is no inconsistency.

### Summary

REJECTED at 18.0 cm: 1
REJECTED at 20.1 cm: 1
REJECTED in 2164 Brahms: 0
REJECTED in 1023 Schubert: 2
REJECTED in 758 Schubert: 0
REJECTED in 2032 Tchaikovsky: 0
REJECTED in 2080 Tchaikovsky: 0
REJECTED: 2

## Batch: Scriabin, Grieg, Kuhlau, Mozart, Chopin: Mutopia 1029, 445, 1888, 234, 614, 511

I reviewed `docs/review/holdout-report.md` for Mutopia 1029 (Scriabin Etude Op. 2 No. 1), 445 (Scriabin Prelude Op. 59 No. 2), 1888 (Grieg), 234 (Kuhlau), 614 (Mozart) and 511 (Chopin), at 18.0 and 20.1 cm. That is 39 + 29 changes in 1029, 1 + 1 in 445, and none in the other four pieces. I read all 70 rows against the LilyPond sources. I did not regenerate the report, and I could not read the MIDI files.

### Rejected changes

#### Scriabin, Etude Op. 2 No. 1 (1029), 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 4 | 1 | left | G#2 F#3 C#4 -> G#2 C#3 F#3 | octave shift | The source already marks this chord `\arpeggio`, so a roll is written. The shift turns the top of the F#3-C#4 pattern into a low C#3 under F#3 on this one chord, and the next beats play F#3 C#4 again. | Roll the chord as marked and keep all three notes. |
| 6 | 3 | left | C#3 D#4 -> C#3 D#3 | octave shift | D#4 is a note of the left-hand running line (`e dis cisis dis dis gis,`), repeated from beat 2.5. Dropping it an octave breaks the line, and the right hand is busy, so there is no hand-off. | Take C#3 with a quick spread just before D#4, or leave it as a small stretch. |
| 8 | 3 | right | F#3 C4 (G#4 held) -> C4 (G#4 held); left hand takes F#3 | hand off + two releases | The left hand holds G#2 (half note) and E3 (`e4`). G#2 E3 F#3 spans a minor seventh, which fits at 18.0 cm. Letting go of both notes to the pedal is more than needed and cuts the left hand's own E3. | Hand F#3 to the left hand and keep G#2 and E3 under the fingers. |
| 14 | 3 | left | D#3 F4 -> D#3 F3 | octave shift | F4 is the repeated `f f` of the left-hand line (`ges f e f f bes,`). F3 breaks the line. | Same as bar 6, beat 3. |
| 22 | 1.5 | right | B3 A4 (D5 held) -> A4 (D5 held) | omit | B3 is the drone of the `<ces aes'>` figure. B3 goes up to B4 on beats 1, 2 and 3 of this bar, but is left out here, so the figure loses its second eighth. Moving B3 up to B4 gives A4 B4 D5, which fits and keeps every note. | Move B3 up to B4 as on the neighbouring beats. |
| 29 | 1 | left | G#2 F#3 C#4 -> G#2 C#3 F#3 | octave shift | Same chord as bar 4, beat 1 (`\arpeggio` marked). | Roll the chord as marked. |
| 31 | 3 | left | C#3 D#4 -> C#3 D#3 | octave shift | Same as bar 6, beat 3. | Same as bar 6, beat 3. |
| 36 | 3.5 | right | C#4 F#4 A4 (E5 held) -> F#4 A4 (E5 held) | omit | C#4, the fifth, is lost with no other C# sounding. Moving C#4 up to C#5 gives F#4 A4 C#5 E5, which fits and keeps every note. | Move C#4 up to C#5 under the held E5. |
| 37 | 1.5 | right | C#4 F#4 (D#5 held) -> F#4 (D#5 held) | omit | This is the same figure that got C#4 -> C#5 at beat 1 of this bar. At beat 1.5 the C# is dropped instead, so the inner line changes shape from one eighth to the next. F#4 C#5 D#5 fits. | Move C#4 up to C#5, as at beat 1. |

#### Scriabin, Etude Op. 2 No. 1 (1029), 20.1 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 4 | 1 | left | G#2 F#3 C#4 -> G#2 C#3 F#3 | octave shift | As at 18.0 cm. | Roll as marked. |
| 14 | 3 | left | D#3 F4 -> D#3 F3 | octave shift | As at 18.0 cm. | As at 18.0 cm. |
| 22 | 1.5 | right | B3 A4 (D5 held) -> A4 (D5 held) | omit | As at 18.0 cm. | B3 up to B4. |
| 29 | 1 | left | G#2 F#3 C#4 -> G#2 C#3 F#3 | octave shift | As at 18.0 cm. | Roll as marked. |
| 36 | 3.5 | right | C#4 F#4 A4 (E5 held) -> F#4 A4 (E5 held) | omit | As at 18.0 cm. | C#4 up to C#5. |

#### Scriabin, Prelude Op. 59 No. 2 (445), 18.0 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 60 | 1 | left | C1 C2 A#2 E3 A#3 -> C1 C2 A#2 (rolled) | drop doubled octave ×2 + roll | The last chord is a tied dotted half (`<c c' bes' e bes'>2. ~`) and the roll alone makes it playable. The two drops are not needed. They also remove E3, the third of the C7 chord, from the left hand. E4 in the right hand still sounds, but the left-hand chord is thinner. | Roll all five notes, bottom to top, and drop nothing. |

#### Scriabin, Prelude Op. 59 No. 2 (445), 20.1 cm

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 60 | 1 | left | C1 C2 A#2 E3 A#3 -> C1 C2 A#2 (rolled) | drop doubled octave ×2 + roll | As at 18.0 cm. | Roll all five notes. |

#### Grieg (1888), Kuhlau (234), Mozart (614), Chopin (511)

None. These pieces have no changes at either span.

### Accepted with comments

- **Bars 1 and 26 beat 1, bars 2 and 27 beat 1, left hand (drop G#3 / F#3).** The drops are fine, but the source marks `\arpeggio` on all four chords, so a roll that keeps every note would be just as good. I accept them because the dropped note is an octave double.
- **Bars 5, 7, 9, 11, 13, 15, 30 and 32, left hand (bass note to the pedal).** The held bass note is only cut short and still sounds. The teacher should mark the pedal.
- **Bars 6 and 31 beat 1.5, right hand (omit G#4), and bar 14 beat 1.5 (omit A#4).** The left hand still holds the same pitch class, G#3 and B♭3.
- **Bars 8 beat 2, 17 beat 3.5, 20 beat 1, 21 beats 1 and 3, 22 beats 1, 2 and 3, 34 beat 3.5 and 37 beat 1 (inner note up an octave).** All pitch classes stay. Several of these put the moved note a second under the melody, and in bars 21 and 22 the repeated drone note jumps an octave on some eighths only. The student should hear it once before taking it.
- **Bar 29 beat 3, left hand (B#3 down to B#2).** It keeps the third and seventh of G#7. It sits low, in a muddy register, and is not the arpeggio-marked chord, so I accept it.
- **Bars 19 beats 3.333 and 3.667, and bar 21 beat 1.885, right hand (release D#4 / C#4).** Each cuts an inner eighth by well under a beat, so it is inaudible.
- **Bar 36 beat 3.333, right hand (release C#4).** Same reason.

### Summary

REJECTED at 18.0 cm: 10
REJECTED at 20.1 cm: 6
REJECTED in Scriabin Etude Op. 2 No. 1 (1029): 14
REJECTED in Scriabin Prelude Op. 59 No. 2 (445): 2
REJECTED in Grieg (1888): 0
REJECTED in Kuhlau (234): 0
REJECTED in Mozart (614): 0
REJECTED in Chopin (511): 0
REJECTED: 16

## Batch: Joplin: Mutopia 1543, 496, 441

I reviewed `docs/review/holdout-report.md` for Mutopia 1543 (Wall Street Rag), 496 (Eugenia) and 441 (Magnetic Rag) at 18.0 and 20.1 cm. That is 125 changes: 63 in 1543, 4 in 496 and 58 in 441. I read the LilyPond sources and lined up the report's bar numbers with them by notes. Magnetic Rag's MIDI plays the repeats unfolded, so report bar = printed bar + 14 in the first volta, +30 in the second, and so on. I judged the music, not the engine's reasons. I rejected 4 rows, all in Magnetic Rag.

### Rejected changes

#### Mutopia 1543, Wall Street Rag

**18.0 cm:** None

**20.1 cm:** None

#### Mutopia 496, Eugenia

**18.0 cm:** None

**20.1 cm:** None

#### Mutopia 441, Magnetic Rag

**18.0 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 50 | 4.885 | right | A#4 (RH) -> LH plays A#4; LH lets go of G3 C4 D#4 | hand off, then 3 releases (G3, C4, D#4) | The source (printed bar 36, then 37) has `\acciaccatura { bes16[ c] }d8 c bes a`, a grace-note run into the next bar. It sounds 0.115 beat before the barline. The RH is still holding the echo D#6 (`ees'4`) and C5 (`c2`). Four moves for a grace note is not minimal. The LH had just struck its beat-4 chord `<g c ees>`, so it is not free. Cutting that chord short for a 16th-note ornament makes the LH smudge the chord for a gesture that is not part of the tune. | Let the RH lift D#6 about a sixteenth early (it is an echo quarter, and nobody holds its last sixteenth) and play the grace notes Bb4 C5 and D5 with the RH. Leave the LH chord as written. Or leave the grace notes out. |
| 66 | 4.885 | right | Same change as bar 50 (second pass, printed bar 36 into 37) | hand off, then 3 releases | Same texture, same reason. | Same as bar 50. |

**20.1 cm**

| Bar | Beat | Hand | Change | Move | Why a teacher would reject it | What a teacher would do instead |
|---|---|---|---|---|---|---|
| 50 | 4.885 | right | Same as 18.0 cm | hand off, then 3 releases | Same as at 18.0 cm. | Same as at 18.0 cm. |
| 66 | 4.885 | right | Same as 18.0 cm | hand off, then 3 releases | Same as at 18.0 cm. | Same as at 18.0 cm. |

### Accepted with comments

**1543 Wall Street Rag, left-hand releases of the bass to the pedal**
- **Rows:** bars 23, 24, 25, 27, 31, 32 and 33 at beats 1.5 and 2.5, and bar 28 at beat 2.5. Also bars 39 (beat 1.5), 42 (beat 2.5), 43 (beat 1.5) and 47 (beat 1.5), and bar 50 beat 2.5 (18.0 cm only).
- **Texture:** the source writes a quarter-note bass (`<e e,>4`, `<d d,>4`, `<c c,>4`) with the chord on the offbeat.
- **Why I accept:** the bass keeps its full length under the pedal, as a teacher would write it.
- **For the student:** change the pedal on every beat. The bass in bars 24, 32 and 33 is G1 or C2, so release only the lowest note and keep the octave note under the finger. The engine does this.

**1543, other left-hand releases**
- **Bars 39 (beat 2.5), 40 (beat 2.5), 43 (beat 2.5), 47 (beat 2.5) and 42 (beat 1.5):** these are the same oom-pah. The treatment is consistent across the repeats at bars 39, 43 and 47.
- **Bar 38 beat 2:** it releases G3, the tied top note of the LH voice, so C2 can be played. I accept it.
- **Bars 39, 43 and 47 beat 1 (drop A3):** F2 C3 A3 loses A3, and A4 stays in the RH. The third survives.

**1543 Wall Street Rag, right-hand releases**
- **Bar 42, beat 1.25:** it releases A3 and C4, the tied inner chord, under F5 A5. The held notes keep their full length under the pedal.
- **Bar 50, beats 1.5 and 1.75:** it releases C#4, then E4, from the held A-major chord under the 16th-note figure. Only inner notes are released.
- **Bar 70, beat 2.75:** it releases A#4 with 0.25 beat left, which is harmless.

**496 Eugenia**
- **Bar 54, beat 1:** it drops the LH D4, which is a unison with the RH D4. Bb2, Bb3 and the third D all stay.
- **Bars 67 and 99, beat 1.5:** both give the same result. They release Ab4 and keep Cb5 under the melody Bb5. The Ab minor harmony is intact.

**441 Magnetic Rag, echo bars**
- **Rows:** bars 38, 40, 42, 46, 48, 50, 54, 56, 58, 62, 64 and 66, all on beat 4.
- **What they release:** the tied tail of the phrase (F#4, G4 or C5) under the echo A5, A#5 or D#6.
- **Why I accept:** the held note is not the highest note. It is doubled in the LH on the same beat in bars 38, 46, 54 and 62, and its length is kept under the pedal.
- **For the student:** this is the end of the tune's line, so the pedal must be changed cleanly on beat 1 of the next bar.

**441 Magnetic Rag, other rows**
- **Bar 68, beat 4 (second ending, F2 F3 with A3 D#4 released):** this is the F7 chord. The seventh D#4 stays under the pedal.
- **Bars 119, 127, 135 and 143, beats 2 and 4, and bars 120 and 136, beat 4:** these release the lowest bass note under a bass half note. The upper octave note stays under the finger.
- **Bar 189, beat 2 (G#4 over Bb2 Bb3, A#2 released):** the LH's chromatic line stays intact.
- **Bars 184 (beats 3 and 4) and 185 (beat 1):** these hand F4, F3 F4, and A#3 F4 to the LH. In printed bars 103 and 104 the LH is on `s1` (silent), and the bass notes were written on the treble staff. The RH keeps D6 and the upper chord. This is the move a teacher would make.

**Consistency (441)**
- **Bars 42 and 58:** these print the same figure as bars 50 and 66, a grace-note run after an echo D#6 (`acciaccatura {c16[d]}`). They have no row at beat 4.885 in the report. I did not work out why the two passes differ, so I did not count it.

### Summary

REJECTED at 18.0 cm: 2
REJECTED at 20.1 cm: 2
REJECTED in 1543 Wall Street Rag: 0
REJECTED in 496 Eugenia: 0
REJECTED in 441 Magnetic Rag: 4
REJECTED: 4
