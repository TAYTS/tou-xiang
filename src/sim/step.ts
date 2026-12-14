// The game loop of the rules: createSim(...).step(input, dt).

import { createObstacles, findHit, type Obstacle } from './obstacles';
import { createPlayer, hitPlayer, stepPlayer } from './player';
import { createRng, randomInt } from './rng';
import { generateRoute } from './track';
import { BLESSINGS_PER_TIER, SPEED_RAMP_S, START_SPEED, TOP_SPEED } from './tuning';
import type { CreateSim, FrameState, Mutable, SimEvent } from './types';

function speedAt(time: number): number {
  return Math.min(TOP_SPEED, START_SPEED + ((TOP_SPEED - START_SPEED) * time) / SPEED_RAMP_S);
}

export const createSim: CreateSim = (seed, fortuneSeed) => {
  const route = generateRoute(seed);
  const fortuneRng = createRng(fortuneSeed);
  const obstacles = createObstacles(route.placements);
  const player = createPlayer();
  const events: SimEvent[] = [];
  const state: Mutable<FrameState> = {
    time: 0,
    distance: 0,
    prevDistance: 0,
    speed: START_SPEED,
    routeLength: route.length,
    player,
    obstacles: obstacles.live,
  };
  obstacles.update(0, START_SPEED, 0, events);

  function drawFortune(): void {
    const tier = player.sticks;
    const blessing = tier === 0 ? 0 : 1 + randomInt(fortuneRng, BLESSINGS_PER_TIER[tier]);
    events.push({ type: 'fortune_draw', tier, blessing });
  }

  function hit(obstacle: Obstacle): void {
    obstacle.spent = true;
    hitPlayer(player);
    const sticksLeft = player.sticks as 0 | 1 | 2;
    events.push({ type: 'stick_snap', sticksLeft, by: obstacle.kind, obstacleId: obstacle.id });
    if (player.status === 'fallen') {
      state.speed = 0;
      events.push({ type: 'fall', obstacleId: obstacle.id });
      drawFortune();
    } else {
      events.push({ type: 'banner', key: obstacle.kind });
    }
  }

  return {
    state,
    events,
    step(input, dt) {
      if (events.length > 0) events.length = 0;
      state.prevDistance = state.distance;
      if (player.status === 'fallen' || player.status === 'arrived') return;

      state.time += dt;
      state.speed = speedAt(state.time);
      state.distance = Math.min(route.length, state.distance + state.speed * dt);
      stepPlayer(player, input, dt);
      obstacles.update(state.distance, state.speed, dt, events);

      if (player.status === 'running') {
        const obstacle = findHit(obstacles.live, player.lane, state.prevDistance, state.distance);
        if (obstacle) hit(obstacle);
      }

      // hit() may just have ended the run.
      if (state.distance >= route.length && (player.status as string) !== 'fallen') {
        player.status = 'arrived';
        player.invulnerableLeft = 0;
        state.speed = 0;
        events.push({ type: 'reach_temple', sticksLeft: player.sticks as 1 | 2 | 3 });
        drawFortune();
      }
    },
  };
};
