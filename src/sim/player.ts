// Lane, joss sticks and hit state.
//
// Collision lane rule: `lane` switches to the target on the step a change starts,
// not halfway through. `fromLane` and `laneT` only describe the sideways tween
// (LANE_CHANGE_S). So a late swipe dodges at once, and a swipe into an occupied
// lane hits at once.

import { INVULNERABLE_S, LANE_CHANGE_S, MAX_STICKS, START_LANE } from './tuning';
import type { Input, Lane, Mutable, PlayerView } from './types';

const EPSILON = 1e-9;

interface Player extends Mutable<PlayerView> {
  queued: Input; // one change waiting for the current one; latest input wins
}

export function createPlayer(): Player {
  return {
    lane: START_LANE,
    fromLane: START_LANE,
    laneT: 1,
    sticks: MAX_STICKS as Player['sticks'],
    status: 'running',
    invulnerableLeft: 0,
    queued: null,
  };
}

function startChange(player: Player, dir: 'left' | 'right'): void {
  const next = player.lane + (dir === 'left' ? -1 : 1);
  if (next < 0 || next > 2) return;
  player.fromLane = player.lane;
  player.lane = next as Lane;
  player.laneT = 0;
}

export function stepPlayer(player: Player, input: Input, dt: number): void {
  if (player.status === 'invulnerable') {
    player.invulnerableLeft -= dt;
    if (player.invulnerableLeft <= EPSILON) {
      player.invulnerableLeft = 0;
      player.status = 'running';
    }
  }

  if (input !== null) {
    if (player.laneT < 1) player.queued = input;
    else startChange(player, input);
  }

  if (player.laneT < 1) {
    player.laneT += dt / LANE_CHANGE_S;
    if (player.laneT >= 1 - EPSILON) {
      player.laneT = 1;
      const queued = player.queued;
      player.queued = null;
      if (queued !== null) startChange(player, queued);
    }
  }
}

/** Takes one stick. The last one ends the run. */
export function hitPlayer(player: Player): void {
  if (player.status !== 'running') return;
  player.sticks = Math.max(0, player.sticks - 1) as Player['sticks'];
  if (player.sticks === 0) {
    player.status = 'fallen';
    player.queued = null;
  } else {
    player.status = 'invulnerable';
    player.invulnerableLeft = INVULNERABLE_S;
  }
}
