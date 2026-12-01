import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('centimetre values are shown through formatCm', () => {
  // `toFixed(1)` rounds 2.65 to "2.6" (the binary value is just under 2.65); formatCm rounds half up to "2.7".
  // The score label, the problem list, the hand caption and the report must all agree, so none may round itself.
  it('no source file of the app or the report script rounds a value to one decimal with toFixed', () => {
    const files = [...sourceFiles(join(ROOT, 'src')), ...sourceFiles(join(ROOT, 'scripts'))];
    const offenders = files
      .map(f => f.replace(`${ROOT}/`, ''))
      .filter(f => f !== 'src/reach/reachModel.ts') // formatCm itself
      .filter(f => /\.toFixed\(\s*1\s*\)/.test(readFileSync(join(ROOT, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});
