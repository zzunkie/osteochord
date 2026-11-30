The Playwright MCP server is configured for this workspace in .kiro/settings/mcp.json (added with `kiro-cli mcp add`, since agent writes to that file are denied). First confirm that its browser tools are available in this session; if they are not, stop and say so. Then use them to check the app the way a first-time visitor sees it.

1. Start the dev server in the background (`npm run dev -- --port 5174 --strictPort`). Follow the browser rule in .kiro/steering/tech.md: use only the browser the Playwright MCP server starts.
2. With the Playwright MCP tools, open http://localhost:5174 at 1440x900, then at 1024x768 and at 390x844. At each size, take a screenshot, read the console messages, and check:
   - Within one second of loading, with the default 18.0 cm span and the Rachmaninoff sample, red and amber chords are visible in the score and the skeleton hand shows cracks and a "cm short" label.
   - No text overlaps, is clipped, or is smaller than 14 px; the score, keyboard and lists do not cover one another; there is no horizontal page scroll.
   - Keyboard only: Tab reaches the span input, keyboard size, sample buttons, file open, Stitch, playback and every item in the problem and change lists, each with a visible focus ring; Enter on a problem item moves the hand to that chord.
   - Press Stitch: the summary line appears, stitch marks appear above changed chords, the hand over a changed chord is relaxed (no cracks), and undoing one change from the list restores that chord.
   - Change the span to 21.6 cm and to 15.0 cm and confirm the number of problems moves in the right direction.
   - Play the original for a few seconds and confirm the highlighted chord and the hand advance.
3. Fix every problem you find, then repeat the check until it passes at all three sizes. Save the final screenshots to docs/screenshots/ (desktop.png, tablet.png, phone.png, after-stitch.png).
4. Stop the dev server. Report what you checked, what you fixed, and anything still wrong.

Known issue from a manual check at 1280x800 after Stitch: stitch glyphs from score systems that are scrolled out of view are drawn over the top edge of the keyboard panel. Clip the score's overlays to the score area.
