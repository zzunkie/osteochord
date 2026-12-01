Bring the repository's documents in line with the current results, without changing any code.

1. README.md still quotes run 19's holdout numbers and review round 9. Update it to the current files: docs/review/holdout-report.md (run 20: at 18.0 cm 162 rewritten, 134 accepted, 28 rejected; at 20.1 cm 131 rewritten, 114 accepted, 17 rejected) and docs/review/voicing-review.md (round 10, 0 of 373 rejected).
2. design.md and tasks.md say 52 properties ran at 30,000; docs/review/long-property-run.md now says 54. Make every document agree with long-property-run.md.
3. Search the README, the steering files, the spec and docs/review/*.md (not the review rounds themselves) for any other number that no longer matches the current reports, and fix it.
4. docs/review/voicing-review.md (round 10) says the shell was refused, so the reviewer did not run `npm run report`. Run 18 showed the agent can run it headless. Run the voicing-reviewer once more the way that works, with a request that names no expected result, and check that it regenerated docs/review/change-report.md. Save its review as docs/review/voicing-review-round-11.md and as docs/review/voicing-review.md, and say in your report how you invoked it and whether it ran `npm run report`.

Run the full suite and `npm run build`. Do not start a dev server or a browser. Commit nothing. Report every file you changed and the round-11 result.
