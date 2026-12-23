import { defineConfig, devices } from '@playwright/test';

/**
 * From the front page to the programme, against the backend on this machine with invented partners:
 *
 *   tools/local.sh start && npm run e2e
 *
 * The film plays at eight times its speed (`?rate=`, only on localhost): without a graphics card one picture takes half a second.
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 240_000,
  workers: 1,
  reporter: 'list',
  outputDir: '/tmp/object-lesson-e2e',
  use: { baseURL: 'http://localhost:5189', trace: 'off', actionTimeout: 20_000 },
  webServer: { command: 'npx vite build --logLevel warn && npx vite preview --port 5189 --strictPort', url: 'http://localhost:5189', reuseExistingServer: false, timeout: 90_000 },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } }],
});
