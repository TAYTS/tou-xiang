// The game proper: everything that needs three.js. main.ts loads this once the page is up.

import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { mount } from 'svelte';
import { createGame } from './game';
import { attachInput } from './input';
import { createBridge, type UiBridge } from './ui/bridge.svelte';
import App from './ui/components/App.svelte';
import type { LoadProgress } from './ui/loadProgress';

/** `files` holds the models main.ts is already downloading, by address. */
export function boot(
  progress: LoadProgress,
  files: ReadonlyMap<string, Promise<ArrayBuffer>>,
  /** Hands main.ts the function that gets the bar's fraction from now on. */
  followBar: (onFraction: (fraction: number) => void) => void,
): void {
  // Vercel Web Analytics: no cookies. Only in the production build; the script exists only on Vercel.
  if (import.meta.env.PROD) inject({ mode: 'production' });
  // Vercel Speed Insights: Web Vitals, also only in the production build. Its observers are buffered, so starting here still records FCP and LCP.
  if (import.meta.env.PROD) injectSpeedInsights();

  const bridge = createBridge();
  takeOverScreens(bridge, progress.fraction);
  followBar((fraction) => (bridge.write.loadFraction = fraction));
  const game = createGame(document.querySelector<HTMLCanvasElement>('#game')!, bridge);

  window.addEventListener('resize', game.resize);
  attachInput(game.onAction);

  // For browser checks in development; not part of the build.
  if (import.meta.env.DEV) Object.assign(window, { debugState: () => game.state });

  game.start(progress, files);
}

/** Replaces index.html's static title with the Svelte screens in the same frame, looking the same. */
function takeOverScreens(bridge: UiBridge, fraction: number): void {
  const app = document.getElementById('app')!;
  const blink = app.querySelector('.hint')?.getAnimations()[0]?.currentTime ?? null;
  bridge.write.loadFraction = fraction;
  app.replaceChildren();
  mount(App, {
    target: app,
    props: {
      view: bridge.view,
      onRetry: () => bridge.onRetry(),
      onToggleMute: () => bridge.onToggleMute(),
    },
  });
  // The hint blinks; carry its phase over so it does not jump.
  const next = app.querySelector('.hint')?.getAnimations()[0];
  if (next && blink !== null) next.currentTime = blink;
}
