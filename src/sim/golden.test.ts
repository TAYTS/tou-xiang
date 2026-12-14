// Golden record of the game rules for fixed seeds: the whole route and everything that
// happens in two scripted runs. A refactor must leave the files in __golden__/ as they
// are. Regenerate them (vitest -u) only for an intended gameplay change.

import { expect, test } from 'vitest';
import { createSim } from './step';
import { crash, dodge } from './testBot';
import { generateRoute } from './track';
import { STEP_DT, type FrameState, type Input } from './types';

const SEEDS = [1, 7, 42, 1234, 987654321];

/** One line per event, with the step it happened on, then the final state. */
function run(seed: number, bot: (state: FrameState) => Input): string[] {
  const sim = createSim(seed, seed + 1);
  const log: string[] = [];
  let step = 0;
  while (step < 300 / STEP_DT) {
    sim.step(bot(sim.state), STEP_DT);
    step++;
    for (const event of sim.events) log.push(`${step} ${JSON.stringify(event)}`);
    const { status } = sim.state.player;
    if (status === 'fallen' || status === 'arrived') break;
  }
  const { time, distance, routeLength, player } = sim.state;
  log.push(
    `end ${JSON.stringify({
      step,
      time,
      distance,
      routeLength,
      lane: player.lane,
      sticks: player.sticks,
      status: player.status,
    })}`,
  );
  return log;
}

test.each(SEEDS)('seed %i: route and runs are unchanged', async (seed) => {
  const route = generateRoute(seed);
  const record = [
    `length ${route.length}`,
    `chunks ${route.chunks.map((c) => c.id).join(' ')}`,
    ...route.placements.map((p) => `at ${p.distance} ${JSON.stringify(p.placement)}`),
    'dodge',
    ...run(seed, dodge),
    'crash',
    ...run(seed, crash),
  ];
  await expect(`${record.join('\n')}\n`).toMatchFileSnapshot(`./__golden__/seed-${seed}.txt`);
});
