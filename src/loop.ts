// The frame loop: the fixed 1/120 s step, its accumulator and interpolation alpha, and
// pausing when the page is hidden.

import { STEP_DT } from './sim/types';

/** Longest frame the game catches up on, seconds, so a stall cannot cause a huge jump. */
const MAX_FRAME_S = 0.1;

interface LoopHandlers {
  /** Does time pass for the sim? */
  running(): boolean;
  /** May a hidden page pause the game now? */
  canPause(): boolean;
  /** One step of STEP_DT. */
  step(): void;
  /** Once per frame, after its steps; `frameS` is the frame time in seconds. */
  frame(frameS: number): void;
  setPaused(paused: boolean): void;
}

interface Loop {
  readonly paused: boolean;
  /** How far the time has got from the last step to the next one, 0..1. */
  readonly alpha: number;
  start(): void;
  resume(): void;
  /** Drops the time not yet stepped. */
  reset(): void;
}

export function createLoop(handlers: LoopHandlers): Loop {
  let paused = false;
  let frameId = 0;
  let lastTime = -1; // -1: no previous frame yet
  let accumulator = 0;

  function frame(now: number): void {
    frameId = requestAnimationFrame(frame);
    const frameS = lastTime < 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_FRAME_S);
    lastTime = now;
    if (handlers.running()) accumulator += frameS;
    while (accumulator >= STEP_DT) {
      handlers.step();
      accumulator -= STEP_DT;
    }
    handlers.frame(frameS);
  }

  function pause(): void {
    if (paused || !handlers.canPause()) return;
    paused = true;
    handlers.setPaused(true);
    cancelAnimationFrame(frameId);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  return {
    get paused() {
      return paused;
    },
    get alpha() {
      return accumulator / STEP_DT;
    },
    start() {
      frameId = requestAnimationFrame(frame);
    },
    resume() {
      paused = false;
      handlers.setPaused(false);
      lastTime = -1;
      frameId = requestAnimationFrame(frame);
    },
    reset() {
      accumulator = 0;
    },
  };
}
