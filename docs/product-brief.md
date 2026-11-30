# OsteoChord: product brief

This brief is the starting input for Kiro. Kiro turns it into steering, specs, hooks and code. The hand span facts it relies on are in `docs/research/hand-span.md`.

## The problem

The piano keyboard has one size, and hands do not. In a study of 473 adult pianists, the average thumb-to-little-finger span was 20.1 cm for women and 22.6 cm for men, and 54.2% of the women measured under 20.3 cm. A pianist needs about 17.0 cm just to reach an octave on the outer edge of the keys, 19.3 cm for a ninth and 21.6 cm for a tenth, and around 21.6 cm to play fast octaves without tension. Much of the repertoire from Beethoven onward is written for hands larger than most players have. Pianists with small hands either avoid that music, strain to play it (a known risk for pain and injury), or rewrite the score by hand, which the study describes as "significant modifications to the score" for composers like Brahms and Ravel.

Rewriting a chord so it fits a hand without losing the music takes musical training: which note can move to the other hand, which doubled octave can go, which note can roll. Learners and many teachers do not know how, and nothing they can open in a browser does it for their own hand.

## Who it is for

- Adult and teenage piano learners whose hands are under about 21.6 cm, most of them women, who want to play the pieces they love.
- Piano teachers who adapt scores for students with small or still-growing hands.

## What the app does

1. **Measure your hand.** Enter your thumb-to-little-finger span in centimeters, with a short guide on how to measure it with a ruler. Optionally choose a reduced-size keyboard (6.0 in or 5.5 in octave) if you own one.
2. **Bring a score.** Open one of the built-in sample pieces or your own MusicXML or MIDI file. The score is rendered on screen and can be played back.
3. **X-ray the score.** A skeleton hand plays along over a piano keyboard. Wherever a chord in one hand is wider than that hand can reach, the bones strain and crack and the chord is marked on the score: red for unreachable, amber for reachable only with strain. A summary lists every problem bar.
4. **Stitch it back together.** Press one button and the app rewrites only the problem chords so they fit the hand, using the moves a teacher would use, in this order of preference: hand a note over to the other hand when it is free and within reach, drop a doubled octave, roll the chord (arpeggiate), move an inner note by an octave, and as a last resort leave out a note that is not the melody, the bass or a chord-defining tone (third or seventh). Every change is shown as a stitch on the score with a one-line reason, and can be undone one by one.
5. **Hear and compare.** Play the original and the rewritten version back to back. The skeleton hand plays the rewritten version without cracking.
6. **Take it to the piano.** Download the rewritten score as MusicXML (opens in MuseScore and other notation apps) and as MIDI, or print it.

## Reach model

- Keyboard geometry: a conventional octave is 16.5 cm (7 white keys); reduced-size keyboards scale this.
- The reach limits come from the study's calibration of span against intervals on the outer edge of the white keys (octave 17.0 cm, ninth 19.3 cm, tenth 21.6 cm), extended to every interval through the physical width of the keys involved. Two limits are computed per hand: "just reachable" and "comfortable".
- Only simultaneous notes in one hand are checked in the first version. Leaps between chords and fast passages are out of scope.
- Which notes belong to which hand comes from the score's voices, so a left-hand note printed on the upper staff stays left hand. A MIDI file has no voices, so its first track is the right hand and its second the left, and the app says so. If the score has one staff, the app splits it at middle C and says so.

## Correctness properties

The rewrite engine is the heart of the product and must be proved with property-based tests, not only examples. At least:

- After rewriting, no simultaneous chord in either hand exceeds that hand's reach limit.
- The highest note of the right hand (the melody) and the lowest note of the left hand (the bass) at each moment are kept, unless that alone is wider than the reach.
- The set of pitch classes sounding at each moment stays the same, except for notes the engine explicitly reports as left out, and the third and seventh of the chord are never left out.
- A score that already fits is returned unchanged.
- A larger hand never produces more changes than a smaller hand for the same score.
- Rewriting twice gives the same result as rewriting once.
- Durations and the total length of every measure are unchanged.

## Data

- Sample pieces are short excerpts (8 to 16 bars) of public-domain works with wide chords, written out by us as MusicXML: for example the opening of Rachmaninoff's Prelude in C-sharp minor, Op. 3 No. 2, Chopin's Prelude in C minor, Op. 28 No. 20, and a Brahms intermezzo. No copyrighted editions.
- Hand span thresholds come only from `docs/research/hand-span.md`, with the source shown in the app.

## Experience and design

- This is a Frankenstein entry: it stitches together music notation, human hand anatomy and a voicing solver. The stitch is also the core interaction: a rewritten chord is literally sewn across the two hands.
- The skeleton hand over the keys is the main visual. It must be anatomically plausible and clearly readable, not a cartoon, and it should make the reach problem obvious in one glance.
- Dark, clinical "X-ray room" look with high contrast. No jump scares.
- Every visual state has a text equivalent (a list of problem bars and changes). Keyboard accessible; respects reduced motion.
- Works on a laptop and a tablet; a phone can view results.

## Technology

- Vite, React and TypeScript; a static site with no server and no accounts. Scores never leave the browser.
- MusicXML rendering with OpenSheetMusicDisplay; MIDI parsing with a small, well-known library; audio with Web Audio and a free piano sample set.
- The skeleton hand can be SVG or WebGL; choose what gives the best result in the time available.
- Vitest and fast-check for tests.
