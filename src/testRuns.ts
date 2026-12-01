/**
 * Run counts for property-based tests.
 *
 * Each test passes the count it runs at by default, `runs(500)`. Setting the
 * environment variable `FC_RUNS` replaces every such count, so one command can
 * run all the properties at a much larger number (`npm run test:long`).
 * Test code only: nothing in the app imports this file.
 */

/** The run count for a property: `FC_RUNS` when it is a positive whole number, else `normal`. */
export function runs(normal: number): number {
  const wanted = Number(process.env.FC_RUNS);
  return Number.isInteger(wanted) && wanted > 0 ? wanted : normal;
}
