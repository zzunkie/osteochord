Run 05 (task 2, sample excerpts) stopped when the Free plan's monthly credits ran out. public/samples/chopin-op28-no20.xml and public/samples/rachmaninoff-op3-no2.xml were written; brahms-op118-no2.xml, the sample tests and the tasks.md update were not done.

A review of the two written files against the reference MIDI renderings in docs/sources/*.mid (published by Mutopia from the same LilyPond sources) found problems:
- chopin-op28-no20.xml, measure 1: staff 1 has a second voice (G2+B2, one quarter) after `<backup>8</backup>`, followed by `<backup>16</backup>` before staff 2. Voice 2 only advances 4 divisions, so the backup of 16 starts the left hand one beat before the bar line (negative time). Every measure needs consistent voice durations (use `<forward>` to fill a voice).
- rachmaninoff-op3-no2.xml, measure 1: the source starts with `\partial 2` (a two-beat pickup), but the XML writes a full 4/4 bar: staff 1 has A3, G#3 and a half rest (16 divisions), then `<backup>8</backup>`, so the left hand starts on beat 3 instead of with the right hand. The pickup should be an implicit measure of 8 divisions. Later measures were not checked in detail; a rough count over the first 52 beats also gave fewer note onsets in the XML (258) than in the reference MIDI (458), which may be partly caused by this offset.

Please:
1. Write a test utility that reads a sample MusicXML file and the matching reference MIDI, and compares the multiset of (onset in quarter notes, MIDI pitch) for a given number of bars, reporting the first differences. Use it in a test for each sample.
2. Fix the two existing samples until the test passes exactly, transcribing from the .ly sources; write brahms-op118-no2.xml (first 16 bars) the same way.
3. Create an agent hook in .kiro/hooks/ that runs this sample check whenever a file in public/samples/ is saved, so a wrong transcription is caught immediately.
4. Update task 2 in .kiro/specs/score-xray/tasks.md to describe what was actually done and mark it complete.
