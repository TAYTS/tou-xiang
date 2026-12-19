// Dev-only shortcut to the ending (`?end`, `?end=0..3`). The caller guards it with
// import.meta.env.DEV, so none of it is in the production build. It plays the sim ahead with
// the test bot, drawing no frames, and loses sticks on purpose by steering into obstacles.

import { createSim } from './sim/step';
import { crash, dodge } from './sim/testBot';
import { STEP_DT, type FrameState, type Input, type Sim } from './sim/types';

/** Metres left to the temple when the normal loop takes over: about 4 s at top speed. */
const RUNWAY_M = 60;
/** Streets tried before giving up on one where the bot loses exactly the planned sticks. */
const MAX_SEEDS = 50;

export type Sticks = 0 | 1 | 2 | 3;

/** `?end` -> 3, `?end=0..3` -> that many sticks, anything else (or no flag) -> null. */
export function parseEndFlag(search: string): Sticks | null {
  const params = new URLSearchParams(search);
  if (!params.has('end')) return null;
  const value = params.get('end');
  if (value === '' || value === null) return 3;
  return value === '0' || value === '1' || value === '2' || value === '3'
    ? (Number(value) as Sticks)
    : null;
}

interface EndingRun {
  readonly sim: Sim;
  /** The input to feed every step from here on: it keeps the runner on the plan. */
  readonly input: (state: FrameState) => Input;
}

/**
 * Plays a street ahead until the runner stands `RUNWAY_M` before the temple with `sticks` left.
 * With 0 it stops once one stick is left and steady, and `input` then steers into the next
 * obstacle. Null if this street does not work out.
 */
function tryRun(seed: number, fortuneSeed: number, sticks: Sticks): EndingRun | null {
  const sim = createSim(seed, fortuneSeed);
  const { state } = sim;
  const { player } = state;
  const goal = sticks === 0 ? 1 : sticks;
  const limit = Math.ceil(state.routeLength / 8 / STEP_DT); // the route takes over 70 s
  for (let i = 0; i < limit; i++) {
    const losing = player.sticks > goal;
    if (sticks === 0) {
      if (player.sticks === goal && player.status === 'running') break;
    } else if (!losing && state.distance >= state.routeLength - RUNWAY_M) break;
    sim.step(losing ? crash(state) : dodge(state), STEP_DT);
    if (player.status === 'fallen' || player.status === 'arrived') return null;
  }
  const ok = player.sticks === goal && state.distance < state.routeLength - RUNWAY_M / 2;
  return ok ? { sim, input: sticks === 0 ? crash : dodge } : null;
}

/**
 * A street already played up to the ending's approach for `sticks`. The streets are tried in a
 * fixed order (seed 1, 2, ...), so the same flag gives the same street; `fortuneSeed` only
 * picks the blessing line. Null, never a throw, if none of the first `MAX_SEEDS` works.
 */
export function createEndingRun(sticks: Sticks, fortuneSeed: number): EndingRun | null {
  for (let seed = 1; seed <= MAX_SEEDS; seed++) {
    const run = tryRun(seed, fortuneSeed, sticks);
    if (run) return run;
  }
  return null;
}
