Execute tasks 3 to 9 of .kiro/specs/score-xray/tasks.md, in order, following the steering files and design.md. Include the optional property-test sub-tasks (4.2, 6.1, 7.1). Mark each task done in tasks.md as you finish it, and run the test suite after each task.

Guidance from review:
- The MusicXML parser must handle what the three files in public/samples/ actually contain: several voices per staff with <backup>/<forward>, chords, ties, a pickup (implicit) measure in the Rachmaninoff excerpt, and grace notes (ignore grace notes for reach). Add tests that parse all three samples and check the number of measures and moments per hand.
- For the exporter, patch the original MusicXML document (add, move or remove only the notes the rewrite touched, and add a short <words> direction with the reason) rather than regenerating the whole score, so the original layout, clefs, slurs and dynamics survive. The round-trip property should check that re-parsing the exported file gives the rewritten moments.
- For audio, use Tone.js with the Salamander Grand Piano samples (CC BY 3.0) and note the attribution in docs/sources/README.md. Keep the player behind a small interface so tests can use a fake.
- Keep src/reach and src/engine free of browser APIs.

Do not start task 10 or any UI work in this session. When you finish, list anything in the spec you had to change and why.
