# Score sources

LilyPond sources from the Mutopia Project, used as the ground truth for the sample excerpts in `public/samples/`. The samples are transcribed from these files, not written from memory.

| File | Work | Mutopia ID | Source edition | License |
|---|---|---|---|---|
| chopin-op28-no15/ (sec1.ly, with includes) | Chopin, Prelude in D-flat major, Op. 28 No. 15 ("Raindrop"), typeset by Magnus Lewis-Smith | 471 | Edition Peters | Public Domain |
| chopin-op28-no20.ly | Chopin, Prelude in C minor, Op. 28 No. 20 | 472 | Edition Peters | Public Domain |
| brahms-op118-no2.ly | Brahms, Intermezzo in A major, Op. 118 No. 2 | 535 | N. Simrock, 1892 | Public Domain |
| rachmaninoff-op3-no2.ly | Rachmaninoff, Prelude in C-sharp minor, Op. 3 No. 2 | 2033 | Bosworth & Co. 1896; Universal Edition 1910 | CC BY-SA 4.0 |

Mutopia pages: https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=471 , ?id=472 , ?id=535 , ?id=2033. The Rachmaninoff sample excerpt is an adaptation of a CC BY-SA 4.0 work and is shared under the same license.

The `.mid` files are the MIDI renderings Mutopia publishes from the same LilyPond sources (same licenses). They are the reference for checking that a transcribed sample has the right pitches and timing.

The Raindrop source is split into files: `chopin_prelude_op28_no15.ly` is the main file and includes `header.ly`, `defs.ly` and the three sections. `sec1.ly` holds bars 1–27; the sample `chopin-op28-no15.xml` is bars 1–12. Notes the left-hand voice writes on the upper staff (`\csrh`) are on staff 1 in the sample, as printed, and the reference MIDI has them on its upper track too. Note heads the source hides because another voice already plays them (`\ohh`) are left out. The reference MIDI plays grace notes just before their main note and writes the 7-in-2 run of bar 4 to the nearest tick; the sample check allows for both (`src/score/sampleCheck.ts`).

## Piano sounds

`public/samples/audio/salamander/` holds the piano sounds the player uses (`src/audio/player.ts`, through Tone.js): 30 MP3 files, A, C, D# and F# in octaves 1 to 7 plus A0 and C8. Tone.js stretches them to the keys between.

- Instrument: Salamander Grand Piano V3 (Yamaha C5), recorded by Alexander Holm. License: Creative Commons Attribution 3.0 (CC BY 3.0), https://creativecommons.org/licenses/by/3.0/
- Instrument page: https://sfzinstruments.github.io/pianos/salamander/
- The MP3 files are the set Tone.js publishes for its own examples, https://tonejs.github.io/audio/salamander/ , copied unchanged.
- Attribution to show in the app: "Piano sounds: Salamander Grand Piano by Alexander Holm, CC BY 3.0."
