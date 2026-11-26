The property test "Property 2 — melody and bass preservation > the highest RH note is preserved when it fits alone" in src/engine/rewriter.test.ts fails intermittently. fast-check found this counterexample:

  Counterexample: [[48,58,70],14,"conventional"]   (seed 1046221645, path "356:2:11:11")

That is a right-hand chord C3, B-flat3, B-flat4 for a hand with a 14 cm span on the conventional keyboard: the rewrite does not keep the highest right-hand note (the melody), which the product brief says must be kept.

Find the root cause in the rewrite engine, fix the engine (not the property), and add the counterexample as a fixed regression example test next to the property. Then run the whole test suite several times to make sure no property fails intermittently; if another property fails, fix its root cause the same way and report what it was. Do not start other spec tasks.
