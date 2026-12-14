import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Fail if the port is taken rather than moving to another one.
  server: { port: 5173, strictPort: true },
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
