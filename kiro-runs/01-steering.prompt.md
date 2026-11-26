Read docs/product-brief.md and docs/research/hand-span.md. They describe OsteoChord, a web app we are building for the Kiroween 2026 hackathon (Frankenstein category).

Create the project's steering files in .kiro/steering/ so that every later Kiro session follows the same product and engineering decisions:

- product.md: what OsteoChord is, who it is for, the core user flow, and the tone of all UI copy (plain, warm English for piano learners and teachers; no medical claims).
- tech.md: the stack and conventions from the brief (Vite, React, TypeScript, static site, no server, scores never leave the browser, Vitest and fast-check), plus how to run the tests.
- structure.md: the folder layout you propose, keeping the reach model and the rewrite engine as pure TypeScript modules with no UI dependencies.
- music-engine.md: the reach model and the correctness properties from the brief, and the rule that every numeric threshold must come from docs/research/hand-span.md with its source, never invented.

Use front matter where it helps (inclusion: always for product, tech and structure; music-engine.md should be included when files under the engine folders are in context). Keep each file short and specific. Do not write application code yet.
