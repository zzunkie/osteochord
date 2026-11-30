/**
 * Bundles the server and the code it imports from src/score/ and src/reach/
 * (with @modelcontextprotocol/sdk, zod, @xmldom/xmldom, @tonejs/midi) into one
 * file, so an installed power needs no npm install.
 *
 *   node powers/musicxml-checks/server/build.mjs [outfile]
 *
 * Run it from the OsteoChord repo after changing src/score/sampleCheck.ts,
 * src/reach/ or anything in server/src/, and commit the output.
 */

import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export async function buildServer(outfile = here('./musicxml-checks.mjs')) {
  await build({
    entryPoints: [here('./src/index.ts')],
    outfile,
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'esm',
    // Some bundled CommonJS packages call require() for Node built-ins.
    banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" },
    logLevel: 'warning',
  });
  return outfile;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = await buildServer(process.argv[2]);
  console.log(`built ${out}`);
}
