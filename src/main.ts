// Boot: finds the page elements, connects the browser's events and starts the game.

import { createGame } from './game';
import { attachInput } from './input';

const game = createGame(
  document.querySelector<HTMLCanvasElement>('#game')!,
  document.querySelector<HTMLElement>('#ui')!,
);

window.addEventListener('resize', game.resize);
attachInput(game.onAction);

// For browser checks in development; not part of the build.
if (import.meta.env.DEV) Object.assign(window, { debugState: () => game.state });

game.start();
