Do task 2 of .kiro/specs/score-xray/tasks.md (the three sample MusicXML excerpts), with one change: the task text describes the music from memory and some of it is wrong (for example, the Rachmaninoff opening is not a C#4-E#4-C#5 tenth). Do not compose or recall notes. Transcribe the excerpts from the LilyPond sources in docs/sources/ (see docs/sources/README.md for licenses):

- public/samples/rachmaninoff-op3-no2.xml: the first 13 bars of docs/sources/rachmaninoff-op3-no2.ly
- public/samples/chopin-op28-no20.xml: the whole piece from docs/sources/chopin-op28-no20.ly
- public/samples/brahms-op118-no2.xml: the first 16 bars of docs/sources/brahms-op118-no2.ly

Keep pitches, durations, staves, key and time signatures exactly as in the source; dynamics and articulations are optional. Put work title, composer, source edition, Mutopia ID and license in the MusicXML header (the Rachmaninoff excerpt is CC BY-SA 4.0). Then write a small test that parses each file and checks it is well-formed MusicXML with two staves and the expected number of measures; also add a check that compares the pitches of the first two measures of each file against values you read from the .ly source. Update the task text in tasks.md to match what was actually done and mark task 2 done. Do not start other tasks.
