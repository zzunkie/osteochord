Review finding on the reach model (src/reach/reachModel.ts and src/reach/geometry.ts). Please fix it, keep all existing tests passing, and update the score-xray spec documents where they describe the reach limits.

The problem: CONVENTIONAL_JUST_REACHABLE_CM (octave 17.0, ninth 19.3, tenth 21.6) is declared but never used. assessChord compares the user's raw span with the flat white-key table, and whiteKeySpan subtracts 1 so that C4-C5 maps to 16.5 cm. That makes an octave look reachable for any span of 16.5 cm or more, but the paper says a span of 17.0 cm is needed just to reach an octave on the outer edge. docs/research/hand-span.md says the white-key table is measured from the outside edges of the keys and "does not equate to comfortable playing", so it should not be the reach test.

What we want instead:
- Compute the physical center-to-center distance between the lowest and highest key of the chord on the chosen keyboard, from real key positions (white key width = octave width / 7; place black keys at their real positions between white keys).
- Just-reachable: required span = center distance + an edge allowance calibrated so that, on the conventional keyboard, an octave requires exactly 17.0 cm, a ninth 19.3 cm and a tenth 21.6 cm (fit the allowance to these three points and document the fit and its error).
- Comfortable: use the paper's statement that about 19.3 cm (7.6 in) is needed to move in from the outer edge of the white keys for octaves; derive a comfort allowance the same way, so that an octave is comfortable from 19.3 cm. Document that fast octave passages need about 21.6 cm, but do not use that for single chords.
- Reduced-size keyboards scale the key positions; the allowances stay in physical cm.
- Add example tests that pin the calibration: on the conventional keyboard an octave is unreachable at 16.9 cm and reachable at 17.0 cm, a white-key ninth at 19.2 and 19.3, a white-key tenth at 21.5 and 21.6; and an octave is comfortable at 19.3 cm and strained at 19.2 cm. Keep the property tests.

Also do task 1 of .kiro/specs/score-xray/tasks.md (.gitignore) and mark it done. Do not start other tasks.
