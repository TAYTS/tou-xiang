// The game proper: everything that needs three.js. main.ts loads this once the page is up.

import { createGame } from './game';
import { attachInput } from './input';
import type { LoadProgress } from './ui/loadProgress';

/** `files` holds the models main.ts is already downloading, by address. */
export function boot(
  progress: LoadProgress,
  files: ReadonlyMap<string, Promise<ArrayBuffer>>,
): void {
  const game = createGame(
    document.querySelector<HTMLCanvasElement>('#game')!,
    document.querySelector<HTMLElement>('#ui')!,
  );

  window.addEventListener('resize', game.resize);
  attachInput(game.onAction);

  // For browser checks in development; not part of the build.
  if (import.meta.env.DEV) Object.assign(window, { debugState: () => game.state });

  game.start(progress, files);
}
