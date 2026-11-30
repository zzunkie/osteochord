/** The built-in excerpts in public/samples/. Fetched by path at runtime. */
export type Sample = {
  file: string;
  title: string;
  composer: string;
  bars: string;
};

export const SAMPLES: readonly Sample[] = [
  {
    file: 'brahms-op39-no15.xml',
    title: 'Waltz in A-flat major, Op. 39 No. 15',
    composer: 'Johannes Brahms',
    bars: 'bars 1–16',
  },
  {
    file: 'chopin-op28-no15.xml',
    title: 'Prelude in D-flat major, Op. 28 No. 15 ("Raindrop")',
    composer: 'Frédéric Chopin',
    bars: 'bars 1–12',
  },
  {
    file: 'rachmaninoff-op3-no2.xml',
    title: 'Prelude in C-sharp minor, Op. 3 No. 2',
    composer: 'Sergei Rachmaninoff',
    bars: 'bars 1–13',
  },
  {
    file: 'chopin-op28-no20.xml',
    title: 'Prelude in C minor, Op. 28 No. 20',
    composer: 'Frédéric Chopin',
    bars: 'the whole prelude',
  },
  {
    file: 'brahms-op118-no2.xml',
    title: 'Intermezzo in A major, Op. 118 No. 2',
    composer: 'Johannes Brahms',
    bars: 'pickup and bars 1–16',
  },
];

/**
 * The Brahms waltz opens first. At 20.1 cm, the average span of women in the
 * study, six of its left-hand chords are tenths that are too wide (beat 3 of
 * bars 5, 6, 7, 13, 14 and 15).
 */
export const DEFAULT_SAMPLE = SAMPLES[0]!;

/** URL of a sample, relative to where the app is served. */
export function sampleUrl(sample: Sample, base: string): string {
  return `${base.endsWith('/') ? base : `${base}/`}samples/${sample.file}`;
}
