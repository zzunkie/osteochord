Create a spec named "score-xray" for the next feature of OsteoChord, building on the existing reach model (src/reach) and rewrite engine (src/engine) and following the steering files.

The feature covers the whole user flow from the product brief (docs/product-brief.md, sections "What the app does" 1 to 6):
- entering the hand span and keyboard size,
- loading a built-in sample or the user's own MusicXML or MIDI file and turning it into the engine's per-hand moments (staff 1 = right hand, staff 2 = left hand; a single staff is split at middle C and the user is told),
- rendering the score with OpenSheetMusicDisplay and marking unreachable (red) and strained (amber) chords,
- the skeleton hand view over a keyboard that shows the strain for the current chord,
- the rewrite ("stitch") step with per-change reasons and undo,
- playback of the original and rewritten versions,
- export of the rewritten score as MusicXML and MIDI.

Write requirements in EARS form, a design that names the modules and data flow, and an ordered task list. Include tasks for three short public-domain sample excerpts written out as MusicXML by us. Add a task to create a .gitignore for node_modules and build output as the first task. Stop after the spec documents; do not implement the tasks in this session.
