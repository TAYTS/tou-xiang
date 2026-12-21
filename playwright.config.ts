// Browser smoke test of the built game. `npm run test:browser` builds first, then runs this.
// Once per machine: `npx playwright install chromium`.

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // Screenshots and traces go here (gitignored).
  outputDir: './test-results',
  reporter: 'list',
  // Loading the models in software WebGL is slow on a small machine.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    trace: 'retain-on-failure',
    launchOptions: {
      // Headless Chromium has no GPU; these give it software WebGL (SwiftShader) so three.js runs.
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
    {
      name: 'phone',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
