import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@shared': here('./shared') } },
  build: { target: 'es2022', sourcemap: true },
  test: { testTimeout: 20_000, exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**', 'workshop/**'] },
});
