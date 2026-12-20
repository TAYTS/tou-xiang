import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { compressModels } from './vite-compress-models.ts';
import { sharePages, siteTags } from './vite-share-pages.ts';

export default defineConfig({
  plugins: [svelte(), siteTags(), sharePages(), compressModels()],
  build: {
    // three.js alone is over Vite's default 500 kB warning.
    chunkSizeWarningLimit: 800,
  },
  // Components are tested in the browser build of Svelte, not the server one.
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: {
    include: ['src/**/*.test.ts', 'size-budget.test.ts'],
    // Otherwise tests read stylesheets as empty strings.
    css: true,
  },
});
