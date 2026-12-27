import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { PROGRAM_NAMES, markOf, mediaNames } from './tools/media';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const mark = markOf(here('./public'));

export default defineConfig(({ command }) => ({
  plugins: [react(), mediaNames(mark)],
  define: command === 'build' ? { __MEDIA__: JSON.stringify(mark) } : {},
  resolve: { alias: { '@shared': here('./shared') } },
  build: { target: 'es2022', sourcemap: true, rolldownOptions: { output: PROGRAM_NAMES } },
  test: { testTimeout: 20_000, exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**', 'workshop/**'] },
}));
