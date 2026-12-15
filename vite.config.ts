import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    // three.js alone is over Vite's default 500 kB warning.
    chunkSizeWarningLimit: 800,
  },
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    // Otherwise tests read stylesheets as empty strings.
    css: true,
  },
});
