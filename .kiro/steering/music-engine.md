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

- For each hand, compute two limits from the user's 1-5 span and chosen keyboard size:
  - **just-reachable**: the widest interval the user can physically cover (outer-edge, with strain).
  - **comfortable**: the widest interval reachable without tension.
- Scale thresholds proportionally when the user selects a reduced-size keyboard.
- Only simultaneous notes within one hand are checked in v1. Leaps between chords and fast passages are out of scope.
- Hand assignment comes from the score's voices: in MusicXML each note belongs to the hand of its voice's home staff (the staff where the voice has most of its notes and rests), so a cross-staff note keeps its hand. A voice number used on both staves at once is read per staff. MIDI has no voices: track 0 is the right hand and track 1 the left, and the app says so. A single-staff score splits at middle C; the app tells the user.

## Rewrite engine (`src/engine/`)

Rewrite only chords that exceed the just-reachable limit. Apply moves in this order, stopping as soon as the chord fits:

1. **Hand off** — move a note to the other hand when it is free at that moment and within that hand's reach.
2. **Drop doubled octave** — remove one copy of a note that appears in two octaves.
3. **Roll** — arpeggiate the chord (mark it, do not omit notes).
4. **Octave shift** — move an inner note by an octave to bring the chord within reach.
5. **Omit** — remove a note that is not the melody (highest note, right hand), the bass (lowest note, left hand), the third of the chord, or the seventh of the chord.

Each change is recorded with a one-line human-readable reason and can be undone individually.

## Correctness properties (must be covered by property-based tests)

These are invariants the engine must satisfy for every input, not just examples. Use fast-check generators for random chords and hand spans.

1. **Reach** — after rewriting, no simultaneous chord in either hand exceeds that hand's just-reachable limit.
2. **Melody and bass preservation** — the highest right-hand note and the lowest left-hand note at each moment are unchanged, unless that single interval already exceeds the reach.
3. **Pitch-class conservation** — the set of pitch classes sounding at each moment is unchanged, except for notes the engine explicitly records as omitted. The third and seventh of the chord are never omitted.
4. **No-op on fitting scores** — a score where every chord already fits is returned unchanged.
5. **Monotonicity** — a larger hand span never produces more changes than a smaller span on the same score.
6. **Idempotence** — rewriting twice yields the same result as rewriting once.
7. **Duration invariance** — note durations and total measure lengths are unchanged by any rewrite move.
