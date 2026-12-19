import { defineConfig } from 'vitest/config';
import { compressModels } from './vite-compress-models.ts';

export default defineConfig({
  plugins: [compressModels()],
  build: {
    // three.js alone is over Vite's default 500 kB warning.
    chunkSizeWarningLimit: 800,
  },
  test: {
    include: ['src/**/*.test.ts', 'size-budget.test.ts'],
    // Otherwise tests read stylesheets as empty strings.
    css: true,
  },
});
