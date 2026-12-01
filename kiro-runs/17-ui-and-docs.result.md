# Kiro run 17-ui-and-docs: result

Prompt: `17-ui-and-docs.prompt.md`  
Model: claude-opus-5.5  
Time: 2026-12-01 10:16 KST to 2026-12-01 10:21 KST  
Credits used: 15.2

This is the final message of the run, copied unchanged from the `runFinished` event of its stream-json log. A first attempt (2026-12-01, 09:19 to 09:46 KST) stopped at the monthly usage limit, and this retry overwrote its log; the changes that attempt made were still in the working tree, and this run checked and finished them.

---

All eleven items are done. The full suite passes (30 files, 610 tests) and `npm run build` succeeds. Nothing is committed.

Most of the code, test and doc changes were already uncommitted in the working tree when I started, apparently from an earlier attempt at this run that stopped before its result file was written. I checked each item against the code, ran the tests and the build, and retook all four screenshots. I found nothing in the app or the docs that needed editing.

**Screen**
1. **Right panel heading:** before Stitch it says "Problem bars". After Stitch it says "Every chord fits" with "After stitching, every chord fits your 20.1 cm span without a stretch." when nothing is left out of reach or at full stretch. Otherwise it says "Still a stretch" and lists what remains. The tests cover the waltz at 20.1 cm and the Raindrop prelude at 18 cm.
2. **Summary:** "6 chords rewritten, melody and bass kept." appears once, in the status line under the toolbar. A test checks it is on screen only once.
3. **Save controls:** Download MusicXML, Download MIDI and Print sit in the score toolbar as soon as the stitched version exists. In after-stitch.png they are visible without scrolling.
4. **Open your own file:** an "Open MusicXML or MIDI" button sits next to the score title as well as in the score list. Both buttons come from one shared component.
5. **Span line:** on tablet and phone widths, the top line shows "20.1 cm, conventional keyboard · Change". Change scrolls to the hand settings and puts the cursor in the span field.
6. **Score scrolling:** the score scrolls inside its own area, and a "More of the score below ↓" strip shows when part of it is out of sight.
   - At 1440x900, scrolling the score to the end brings the second system fully into view.
   - On the phone I chose bar 15 (the last system) from the problem list, and its chord appeared above the keyboard.
7. **Note names:** the interface writes A♭2, E♭3 and F♯3. The change report file keeps ASCII.

**Docs**
- The spec, the steering files and README.md match the code. I checked:
  - the move order against `rewriter.ts`;
  - that every file path the docs mention exists;
  - that no "from memory" or "never leave the browser" sentence is left, and the "Checking the page in a browser" section in tech.md is plain instructions.
- tasks.md has tasks 25 to 40 for the work since task 24. Each names its requirement (Requirements 24 to 27 are new) and its tests.
- The kiro-runs table has one line per run. Its credits match each run's result file. Run 17's credits read "not yet recorded" because its result file is made from the log after the run ends.
- I kept one "what it does not check" sentence: "Leaps between chords and fast passages are not [checked]", in README.md and the engine steering file. It comes from your product brief, so someone did ask for it.

**Screenshots:** I retook all four with the Playwright MCP browser on the running dev server, and found no overlapping, cut-off or hidden text. The first capture of after-stitch.png came out showing the page before Stitch, so I retook it. The saved file shows "Every chord fits", the change list with bar 5 selected, and the save controls.

**Console messages:** none were errors or warnings. On each page load there were only Vite's "connecting…" and "connected." and React's suggestion to download its DevTools.

**Left as is:**
- At 1440x900, part of the second system is still below the visible area until you scroll the score. It can be reached by scrolling or with the "More of the score below" strip, which is what item 6 asked for.
- The build warns that the OSMD chunk is over 500 kB. This existed before and doesn't break the build.
- I removed the browser's temporary `.playwright-mcp/` folder and closed the browser. The dev server is still running, as you asked.
