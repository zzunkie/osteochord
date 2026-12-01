# Score sources

LilyPond sources from the Mutopia Project, used as the ground truth for the sample excerpts in `public/samples/`. Kiro transcribed the samples from these files, and `src/score/samples.test.ts` checks each one against the Mutopia MIDI next to it.

| File | Work | Mutopia ID | Source edition | License |
|---|---|---|---|---|
| brahms-op39-no15.ly | Brahms, Waltz in A-flat major, Op. 39 No. 15, typeset by Brian D. Rude | 794 | Ed. R. Joseffy | Public Domain |
| chopin-op28-no15/ (sec1.ly, with includes) | Chopin, Prelude in D-flat major, Op. 28 No. 15 ("Raindrop"), typeset by Magnus Lewis-Smith | 471 | Edition Peters | Public Domain |
| chopin-op28-no20.ly | Chopin, Prelude in C minor, Op. 28 No. 20 | 472 | Edition Peters | Public Domain |
| brahms-op118-no2.ly | Brahms, Intermezzo in A major, Op. 118 No. 2 | 535 | N. Simrock, 1892 | Public Domain |
| rachmaninoff-op3-no2.ly | Rachmaninoff, Prelude in C-sharp minor, Op. 3 No. 2 | 2033 | Bosworth & Co. 1896; Universal Edition 1910 | CC BY-SA 4.0 |

Mutopia pages: https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=471 , ?id=472 , ?id=535 , ?id=794 , ?id=2033. The Rachmaninoff sample excerpt is an adaptation of a CC BY-SA 4.0 work and is shared under the same license.

The `.mid` files are the MIDI renderings Mutopia publishes from the same LilyPond sources (same licenses). They are the reference for checking that a transcribed sample has the right pitches and timing.

The Raindrop source is split into files: `chopin_prelude_op28_no15.ly` is the main file and includes `header.ly`, `defs.ly` and the three sections. `sec1.ly` holds bars 1–27; the sample `chopin-op28-no15.xml` is bars 1–12. Notes the left-hand voice writes on the upper staff (`\csrh`) are printed on staff 1 in the sample but stay in left-hand voices (5 to 8), so the app reads them as left hand: the app gives each note the hand of its voice's home staff (`src/score/musicXmlModel.ts`). Voice 8 (the `bf2` of bars 3 and 7) has only that one note on staff 1, so its rests are written on staff 2, unprinted, as notation programs do. The reference MIDI has the `\csrh` notes on its upper track, as printed; the sample check compares per printed staff. Note heads the source hides because another voice already plays them (`\ohh`) are left out. The reference MIDI plays grace notes just before their main note and writes the 7-in-2 run of bar 4 to the nearest tick; the sample check allows for both (`src/score/sampleCheck.ts`).

## Staccato marks

The Rachmaninoff sample carries the staccato marks of its source: the quarter notes of beats 3 and 4 in bars 3, 4, 5, 6, 9, 10 and 12 (`a'4-.`, `gs-.` in the right hand, `< a' a' >4_.`, `< gs gs' >_.` in the left; 14 marks in each hand, 42 notes). The engine counts a staccato note as under the finger for half its written length, so the chord on the next eighth does not have to reach it (`src/engine/timing.ts`, `src/score/staccato.test.ts`). The other samples have no staccato mark inside the bars they cover.

## Hands and staves in the other samples

- Brahms Op. 118 No. 2: the upper staff's second voice (`UpBottom`) goes down to the lower staff for A3 and F-sharp 3 in bars 1, 5, 9 and 13 (`\m`). The sample keeps them in voice 2 on staff 2, so the app reads them as right hand, as the source writes them. Many pianists take them with the left hand, which is free there.
- Rachmaninoff Op. 3 No. 2: the source changes staff 92 times, all from bar 36 on. Bars 1 to 13 have none.
- Chopin Op. 28 No. 20 and Brahms Op. 39 No. 15: the sources have no staff changes.

The Brahms waltz sample `brahms-op39-no15.xml` is bars 1 to 16, transcribed from `brahms-op39-no15.ly` and checked note for note against `brahms-op39-no15.mid`. Its reference MIDI writes the 3/4 time signature twice at tick 0 (once per track); the MIDI reader counts it once.

## Piano sounds

`public/samples/audio/salamander/` holds the piano sounds the player uses (`src/audio/player.ts`, through Tone.js): 30 MP3 files, A, C, D# and F# in octaves 1 to 7 plus A0 and C8. Tone.js stretches them to the keys between.

- Instrument: Salamander Grand Piano V3 (Yamaha C5), recorded by Alexander Holm. License: Creative Commons Attribution 3.0 (CC BY 3.0), https://creativecommons.org/licenses/by/3.0/
- Instrument page: https://sfzinstruments.github.io/pianos/salamander/
- The MP3 files are the set Tone.js publishes for its own examples, https://tonejs.github.io/audio/salamander/ , copied unchanged.
- Attribution to show in the app: "Piano sounds: Salamander Grand Piano by Alexander Holm, CC BY 3.0."

The maintainer email addresses in the Mutopia headers of these LilyPond files are left empty here. Everything else in the files is as published by the Mutopia Project.
