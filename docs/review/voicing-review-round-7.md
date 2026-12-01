# Voicing review

I reviewed `docs/review/change-report.md` as it stood. Its summary table matched the tables below it, so I did not regenerate it. I checked all 362 rows against the LilyPond sources: 276 at 15.0 cm, 37 at 18.0 cm, 30 at 20.1 cm and 19 at 22.6 cm. By piece, that is 48 in Op. 118 No. 2, 26 in Op. 39 No. 15, 13 in the Raindrop, 87 in Op. 28 No. 20 and 188 in Op. 3 No. 2. Rows with the same decision are grouped below, with every bar and beat listed. I found nothing to reject.

## Rejected changes

### Brahms, Intermezzo Op. 118 No. 2
- 15.0 cm: None
- 18.0 cm: None
- 20.1 cm: None
- 22.6 cm: None

### Brahms, Waltz Op. 39 No. 15
- 15.0 cm: None
- 18.0 cm: None
- 20.1 cm: None
- 22.6 cm: no changes in the report

### Chopin, Prelude Op. 28 No. 15 (Raindrop)
- 15.0 cm: None
- 18.0 cm: None
- 20.1 cm: None
- 22.6 cm: no changes in the report

### Chopin, Prelude Op. 28 No. 20
- 15.0 cm: None
- 18.0 cm: None
- 20.1 cm: no changes in the report
- 22.6 cm: no changes in the report

### Rachmaninoff, Prelude Op. 3 No. 2
- 15.0 cm: None
- 18.0 cm: None
- 20.1 cm: None
- 22.6 cm: None

## Accepted with comments

**Brahms Op. 118 No. 2**
- **Rolls, bars 2 and 10 beat 1** (15.0, 18.0, 20.1 cm). The source writes `<fis a'>2\arpeggio` in both bars, so F#4–A5 is already an arpeggio. The roll adds nothing the composer did not mark.
- **Pedal releases in bars 1, 5, 9 and 13.** These are 1|1.5, 1|2, 1|2.5, 5|1.5, 5|2, 5|2.5, 9|1.5, 9|2, 9|2.5, 13|1.5, 13|2 and 13|2.5, at the spans where the report lists them. The D-major broken chord (D4, A3, F#3) and the held D5, F#4 and A4 are all D-major tones, so the pedal blurs nothing. The pedal must be down before the first release.
- **Free left hand.** The report reads the A3 and F#3 as right hand. The source puts them in the upper-staff voice `UpBottom`, with `\m` moving them to the lower staff, so that matches the source. At 1|2 and 1|2.5, and at 5|2.5, 9|2, 9|2.5 and 13|2.5 where listed, the left hand starts and holds nothing. I would write those two notes for the left hand and drop the pedal release. The release is still playable, so I did not reject it.
- **Left-hand E2 released to pedal** (8|2.5 and 16|2, 15.0 cm only). The bass E2 is a half note under an E3 inner line. Letting go of the bass and catching it with the pedal is how a teacher would play it.

**Chopin Op. 28 No. 20**
- **Lowest note early** (2|3 at 15.0 and 18.0 cm, 3|3 at 15.0 cm). The source changes the pedal on every beat (`\sustainOff\sustainOn` in `playLH`, then "simile"). A note taken early and held only by the pedal is cut off if the pedal is changed on beat 3 as printed. In 2|3 that note, Db3, is the seventh of the Eb chord. The student needs a written pedal instruction, or a quick roll, which suits a slow Largo (quarter = 42) chord. The right hand must also lift the previous chord a sixteenth early.
- **Octave shift, bars 6 and 10 beat 2** (C4 up to C5, 15.0 and 18.0 cm). The harmony stays intact: Ab bass, C, D and F#. The C5 now sits directly under the D5 melody, so mark it "lighter".
- **Final chord, 13|1** (15.0 cm). C4 is dropped from a fermata chord, which leaves C3, G3, Eb4, G4 and C5. A slow roll would keep all four right-hand notes and is the better choice here.
- **Octave drops.** All 15.0 cm octave drops are accepted: 1|1, 1|2, 1|3, 1|4, 2|1, 2|2, 2|3, 2|4, 3|1, 3|2, 3|4, 4|1, 4|2, 4|3, 4|4, 5 to 12 on every listed beat, and 13|1. In each one the dropped note still sounds an octave away in the same chord or the other hand. The top note of the right hand and the lowest note of the left hand are kept. The third and seventh remain.
- **Pedal release, 2|3.75.** The pedal release of Db3 is also accepted.

**Raindrop, bars 3 and 7** (15.0 and 18.0 cm: 3|1.75, 3|2, 3|2.5, 3|4 and 7|1.75, 7|2, 7|2.5, 7|4)
- The Ab3 and Bb4 pedal releases depend on a pedal held through the bar, as is normal here. The repeated Ab4 "raindrop" is kept at 1.75 and at beat 4.
- The source gives these notes to the left hand (`\csrh` and `\cslh`), so the hand is correct. The right hand is busy with the melody, so no hand-off is possible.
- **Bar 9 beat 4.** Dropping F4 is fine because the melody F5 is the third of Db7. The left hand keeps Db3 and B3 (Cb), the root and the seventh.

**Rachmaninoff Op. 3 No. 2**
- **18.0 to 22.6 cm.** Every row is a pedal release of C#1, C#2, C#3, E1, E2, E3, G#1 or G#2, at 3|1.5, 4|1.5, 5|1.5, 6|1.5, 7|1.5, 10|1.5, 11|1.5, 11|2 (22.6 cm only) and 13|2. No hand can hold C#1 while the same hand plays E3–E4, even at 22.6 cm. These rows write down the pedal the piece needs, and the pedal must be down at those moments. They are consistent across bars 3, 4, 5, 10 and 11.
- **15.0 cm.** The octave drops keep the interlocking right-hand and left-hand chords complete. Examples are RH G#4 C#5 with LH E3 G#3 at 3|1.5, and RH A4 D5 with LH F#3 C4 at 3|3.5. The same chords get the same treatment in bars 3 to 12. The F##/G in bar 12 beat 3 is kept in the left hand.
- **13|1.5** (15.0 cm). The right hand plays E3 and C#4 and releases C#3. This is fine.

**Brahms Op. 39 No. 15**
- The drops are Db4 (3|2 and 11|2), F4 (5|2, 6|2, 13|2 and 14|2), C4 (5|3, 6|3, 13|3 and 14|3), G4 (7|1 and 15|1) and B3 (7|3 and 15|3). Each doubles a note that still sounds, and bars 3 and 11, 5 and 13, 6 and 14, and 7 and 15 are treated identically. In every case the third (C or B) is still present in the other hand's chord.

REJECTED at 15.0 cm: 0
REJECTED at 18.0 cm: 0
REJECTED at 20.1 cm: 0
REJECTED at 22.6 cm: 0
REJECTED in Brahms Op. 118 No. 2: 0
REJECTED in Brahms Op. 39 No. 15: 0
REJECTED in Chopin Op. 28 No. 15 (Raindrop): 0
REJECTED in Chopin Op. 28 No. 20: 0
REJECTED in Rachmaninoff Op. 3 No. 2: 0
REJECTED: 0
