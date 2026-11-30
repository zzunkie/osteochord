Execute tasks 10 to 21 of .kiro/specs/score-xray/tasks.md, in order, following the steering files and design.md, including the optional property sub-tasks. Mark each task done in tasks.md and run the tests after each one. Then run `npm run build` and make sure it succeeds.

This is the part judges will see first, so the screen matters as much as the code. Design direction:

- One screen, no routing needed for the main flow. Left: hand span input (cm, with a one-line "how to measure" and a small drawing of the thumb-to-little-finger span), keyboard size, and the three sample pieces plus "Open MusicXML or MIDI". Center: the score rendered by OpenSheetMusicDisplay. Bottom: a piano keyboard spanning the current chord with the skeleton hand over it. Right: the problem list and, after stitching, the list of changes with their reasons.
- Look: a dark X-ray lightbox. Near-black blue background, bones and keys in a cool off-white glow, unreachable in a clear red, strained in amber. High contrast and readable text sizes. No beige, no cards with badges, no numbered "01/02" labels, no jump scares.
- The skeleton hand is the hero. Draw it in SVG as an anatomically plausible right or left hand seen from above: carpal block, five metacarpals and the phalanges of each finger, with joints. Place fingertips on the keys of the selected chord using the real key positions from src/reach/geometry.ts. As the stretch approaches the hand's limit, the gap between thumb and little finger tightens visually; when the chord is unreachable, draw hairline cracks on the bones at the widest gap and show the missing distance in cm ("1.4 cm short"). After stitching, the same chord shows the hand relaxed.
- The score: color the noteheads of unreachable chords red and strained chords amber. Clicking a chord in the score or in the problem list selects it and moves the skeleton hand to it. Stitch marks on the score after rewriting: a small stitch glyph above each changed chord with its reason on hover and in the change list.
- "Stitch" is one primary button. After it runs, show a short summary ("9 chords rewritten, melody and bass kept") and let the user undo single changes from the change list.
- Playback: play original or rewritten, with the playing chord highlighted in the score and the hand following it.
- Every visual has a text equivalent (the problem list and change list are real lists). Full keyboard use, visible focus, and prefers-reduced-motion respected.
- Default state when the page opens: hand span 18.0 cm, the Rachmaninoff sample loaded and assessed, so a visitor sees red chords and a cracked hand within a second, without doing anything.

When you finish, start the dev server once to check that the page loads without console errors, stop it, and report what you could not finish.

Where the one-screen layout above differs from the views and routing in design.md (tasks 16 to 20), follow the layout above and update design.md and tasks.md to match, as you did in run 07.

Also carry over these open items from the last run:
- Show the credits in the app (a small "Sources" section or dialog): the hand span study (Boyle, Boyle & Booker 2015, from docs/research/hand-span.md), the Mutopia sources and licenses from docs/sources/README.md (the Rachmaninoff excerpt is CC BY-SA 4.0), and "Piano sounds: Salamander Grand Piano by Alexander Holm, CC BY 3.0."
- Task 17 accepts .mxl files: support them with a small unzip library, or drop .mxl from the task and the file picker. Choose one and say which.
- The exported MusicXML direction text for a changed chord should be short (for example "roll", "L.H. takes E4", "octave up"); keep the full reason in the app.
- .kiro/steering/structure.md still says the parser wraps OSMD; update it to match what was built.

Browser rule: other programs on this computer run their own browsers and dev servers. Never connect to an existing browser or a remote-debugging port you did not start, and never open or reload pages on servers you did not start. Use port 5174 for the dev server; if it is taken, stop and say so. If you need a browser to check the page, start your own headless instance with a fresh temporary profile on a port you have checked is free, and shut it down afterwards. Add this rule to .kiro/steering/tech.md so later runs follow it.
