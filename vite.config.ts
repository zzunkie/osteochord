import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** GitHub Pages serves the site from https://zzunkie.github.io/osteochord/. */
const PAGES_BASE = '/osteochord/';

export default defineConfig(({ command, isPreview }) => ({
  // The build and its preview use the Pages sub-path; the dev server and the tests use the site root.
  base: command === 'build' || isPreview ? PAGES_BASE : '/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'powers/**/*.test.ts'],
  },
})) as ReturnType<typeof defineConfig>;
