---
inclusion:
  - src/reach/**
  - src/engine/**
---

# OsteoChord — reach model and rewrite engine

## Numeric thresholds

**All numeric thresholds must come from `docs/research/hand-span.md` with its source citation. Do not invent or estimate values.**

Source for all numbers below: Boyle, Boyle & Booker, "Pianist hand spans: gender and ethnic differences and implications for piano playing", Proceedings of the 12th Australasian Piano Pedagogy Conference, Melbourne, 2015.

### 1-5 span (thumb to little finger)

| Interval | Just-reachable threshold | Note |
|---|---|---|
| Octave | 17.0 cm | outer edge only, considerable discomfort |
| Ninth | 19.3 cm | outer edge only |
| Tenth | 21.6 cm | outer edge only |

Comfortable fast octaves require a 1-5 span of at least 21.6 cm.

### 2-5 span (index to little finger)

| Interval | Threshold |
|---|---|
| Comfortable sixths / just reach a seventh | 15.2 cm |
| Comfortable seventh | 17.8 cm |

### "Small hand" definition (from the paper)

A 1-5 span under about 21.6 cm, or a 2-5 span under 15.2 cm.

### Keyboard geometry

| Keyboard | Octave width |
|---|---|
| Conventional | 16.5 cm (6.5 in) |
| DS6.0 | 15.2 cm (6.0 in) |
| DS5.5 | 14.1 cm (5.5 in) |

Flat-span-to-white-keys table (conventional keyboard):

| White keys covered | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|
| cm | 11.7 | 14.0 | 16.5 | 18.8 | 21.2 | 23.5 | 25.9 | 28.3 |

The paper notes flat measures "do not equate to comfortable playing". Use the interval-calibrated thresholds above for reachability, not raw centimeters.

## Reach model (`src/reach/`)

- For each hand, two limits from the user's 1-5 span and chosen keyboard size (`computeHandReach`, `assessChord`):
  - **just-reachable**: the chord fits when the span is at least `justReachableSpanCm` (centre-to-centre width plus an allowance calibrated to the 17.0 / 19.3 / 21.6 cm octave, ninth and tenth above).
  - **comfortable**: the chord is comfortable when the span is at least `comfortableSpanCm` (a larger allowance, calibrated to the paper's comfortable octave at 19.3 cm). The limit is the user's span; it is not capped at 19.3 cm.
- Edge of reach: the paper gives spans to 0.1 inch, so a chord at most 0.25 cm (`EDGE_OF_REACH_CM`) beyond the span is "strain" (a stretch), not "too wide".
- Every centimetre value shown or reported goes through `formatCm`: one decimal, half up (2.65 → 2.7).
- A reduced-size keyboard (DS6.0, DS5.5) narrows the keys, so the same interval is fewer centimetres wide.
- A chord is checked together with the notes the same hand struck earlier and still holds with its fingers at that moment (`heldWithFingers` in `src/engine/timing.ts`; a note the score marks staccato is held for half its written length, `fingerBeats`). The problem list, the hand caption and the change report name the held note. Leaps between chords and fast passages are out of scope.
- Hand assignment comes from the score's voices: in MusicXML each note belongs to the hand of its voice's home staff (the staff where the voice has most of its notes and rests), so a cross-staff note keeps its hand. A voice number used on both staves at once is read per staff. MIDI has no voices: track 0 is the right hand and track 1 the left (files OsteoChord wrote name their tracks, and the names decide), and the app says so. A single-staff score, or a MIDI file with one track or more than two, splits at middle C; the app tells the user.

## Rewrite engine (`src/engine/`)

Rewrite only chords that exceed the just-reachable limit, held notes included. `rewriter.ts` tries the moves in this order and stops as soon as the chord fits:

1. **Hand off** — move a note to the other hand when that hand is free at that moment (it starts no note and holds none) and the note is within its reach.
2. **Release a held note to the pedal** — when held notes are what keeps the chord out of reach, let go of the fewest of them as the chord is struck and keep them sounding with the sustain pedal ("Release C3 on beat 2 and hold it with the pedal."). Used only when that alone makes the chord fit, never for a note handed over from the other hand, and never for the right hand's melody (see the teacher rules below). When the held notes are also what stops a doubled note from narrowing the chord (a note inside the grip of a held note), those doubled notes are dropped as if the held notes were already gone, and then the fewest held notes are released ("drop doubled octave, release held note to pedal").
3. **Drop doubled octave** — remove one copy of a note when another copy still sounds at that moment (in this hand, or in the other hand's chord there) and dropping it narrows the chord.
4. **Roll** — arpeggiate a sustained chord (every note at least a half note) whose struck notes are too wide on their own. All notes are kept and the rewrite of that chord ends.
5. **Octave shift**, then 6. **Omit** — one search over shifting notes by an octave and leaving notes out, preferring the fewest pitch classes lost, then the fewest notes left out, then the fewest shifted. The melody (highest note, right hand) and the bass (lowest note, left hand) never move; a shifted note stays below the melody, which is the note the right hand holds above everything it strikes when there is one, so an inner note may go up past the highest struck note as far as the held melody; a shift never crosses the other hand, and never lands on a key struck again while the shifted note is held, unless the same hand strikes it again with a note that lasts to where the shifted note would end (Chopin Op. 28 No. 20 bar 2: Db3 up to Db4, which the melody strikes again on beat 3.75). The third and seventh of the harmony at that moment (both hands and held notes) are never omitted. A note left out whose pitch class still sounds is recorded as a dropped doubled note.

When none of these fits: if the struck notes fit by themselves and only held notes are in the way, the release is tried again after the narrowing moves. When the only release that would help lets go of the right hand's held melody, the **hand off from under the melody** move gives the notes struck under it to the left hand instead, from the lowest up (`handOffUnderHeld`; a `hand-off` with `underHeld`): the left hand must start nothing at that moment, and it must reach the notes it takes together with the notes it keeps holding. It lets go of as few of the notes it struck itself as it needs, for the pedal, the lowest first (a `release-held` with `hand: 'left'`, recorded on the right-hand chord), and of none when the notes it takes fit beside everything it holds. Otherwise the chord is left as it is. Else the **lowest note early** move takes the lowest note just before the beat with the pedal and plays the rest together on the beat, when the chord without its lowest note fits and nothing of that hand sounds in the sixteenth before the beat. Else the chord is rolled.

### Teacher rules (always)

These two rules come from the voicing review (`docs/review/voicing-review-round-7-first-prompt.md`) and hold for every move, in the engine, the reviewer's prompt (`.kiro/agents/voicing-reviewer.json`) and the spec (Requirement 28):

- **A melody note is never let go to the pedal.** The right hand's melody at a moment is its highest note there, struck or still held with a finger. No `release-held` move lets go of it. When the right hand cannot reach the notes it strikes under its held melody, the left hand plays them (the Brahms Op. 118 No. 2 inner voice D4 A3 F#3 under the half-note D5, printed on the bass staff), or the chord is left as written.
- **A lowest note is never taken early while the same hand's previous chord still sounds.** The early note is played a sixteenth before the beat (`EARLY_BASS_BEATS` in `timing.ts`); it is allowed only when every note the hand played before has stopped by then. Otherwise the chord is rolled on the beat (the Chopin Op. 28 No. 20 legato quarter chords in bars 2 and 3).

Each change is recorded with a one-line human-readable reason (`describe.ts`) and can be undone individually. Playback and MIDI export follow the rewrite (`performance.ts`): a rolled chord sounds bottom to top about 40 ms per note, an early lowest note a sixteenth before the beat (never before the hand's previous chord), and a released note keeps sounding for its full length. MusicXML export writes a released note shortened to where the finger lets go, with pedal marks.

## Correctness properties (must be covered by property-based tests)

These are invariants the engine must satisfy for every input, not just examples. Use fast-check generators for random chords, scores and hand spans. The design (`.kiro/specs/score-xray/design.md`) numbers 13 properties; the seven below are Properties 1–9 there, all in `src/engine/rewriter.test.ts`. Properties 10–13 (MusicXML and MIDI round trips, span input validation, problem list completeness) are in `src/score/exporter.test.ts`, `src/components/HandInput.test.tsx`, `src/components/ProblemList.test.tsx` and `src/score/problemBarsProperty.test.ts`. Held notes, the playback schedule and the reach model have further properties in `src/engine/heldNotes.test.ts`, `src/engine/performance.test.ts` and `src/reach/reachModel.test.ts`.

1. **Reach** — after rewriting, no simultaneous chord in either hand exceeds that hand's just-reachable limit, except a chord that is rolled (played across, not held), one whose melody-to-bass interval alone is too wide, and one kept out of reach only by held notes no move can release (a held right-hand melody is one of them). (Property 1)
2. **Melody and bass preservation** — the highest right-hand note and the lowest left-hand note at each moment are unchanged, unless that single interval already exceeds the reach. In a score, the highest note the right hand strikes may go to the left hand only when the right hand still holds a higher note with a finger there, its melody, which it keeps (narrowed in run 19; the counterexample is in design.md, Property 2). (Properties 2 and 3)
3. **Pitch-class conservation** — the set of pitch classes sounding at each moment is unchanged, except for notes the engine explicitly records as omitted. The third and seventh of the chord are never omitted. (Properties 4 and 5)
4. **No-op on fitting scores** — a score where every chord already fits is returned unchanged. (Property 6)
5. **Monotonicity** — a larger hand span never produces more changes than a smaller span on the same score (on scores where no hand holds a note into its own next chord). With held notes, a larger span never leaves more chords too wide, not counting rolled chords and right-hand chords whose own notes fit under a held melody (narrowed in run 19; see design.md, Property 7). (Property 7)
6. **Idempotence** — rewriting twice yields the same result as rewriting once. (Property 8)
7. **Duration invariance** — note durations and total measure lengths are unchanged by any rewrite move; a released held note keeps its full sounding length. (Property 9)

Run counts: the properties in `src/engine/` and `src/reach/` take their count from `runs(n)` in `src/testRuns.ts`; `npm run test:long` runs them at 30,000 each (`FC_RUNS`), recorded in `docs/review/long-property-run.md`.
