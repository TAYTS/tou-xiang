// Test helper: plays the game from FrameState alone, as a player would.

import { HIT_DEPTH_M } from './tuning';
import {
  STEP_DT,
  type FrameState,
  type Input,
  type Lane,
  type ObstacleView,
  type Sim,
  type SimEvent,
} from './types';

const LANES: readonly Lane[] = [0, 1, 2];
const NONE: readonly Lane[] = [];
/** How long the bot takes to react to a warning, like a person. */
const REACT_S = 0.25;

function toward(from: Lane, to: Lane): Input {
  return to < from ? 'left' : to > from ? 'right' : null;
}

/** The lanes the bot believes will be blocked when it gets there, from what is on screen. */
function threat(o: ObstacleView): readonly Lane[] {
  const seen = o.phaseT >= REACT_S;
  switch (o.kind) {
    case 'firecracker':
      return (o.phase === 'fuse' && seen) || o.phase === 'blast' ? o.lanes : NONE;
    case 'dancer':
      // The shout and arrow say where the dancer will end up.
      return (o.phase === 'shout' && seen) || o.phase === 'slide' ? [o.toLane!] : o.lanes;
    case 'lion':
      return o.phase === 'locked' && seen ? o.lanes : NONE; // swaying: wait
    default:
      return o.lanes;
  }
}

/** Steers to the nearest open lane of the next row not yet passed. */
export function dodge({ player, obstacles, distance }: FrameState): Input {
  if (player.laneT < 1) return null;
  let end = -Infinity;
  const blocked = new Set<Lane>();
  for (const o of obstacles) {
    const half = HIT_DEPTH_M[o.kind] / 2;
    if (o.distance + half < distance) continue;
    if (end !== -Infinity && o.distance - half > end) break;
    end = Math.max(end, o.distance + half);
    for (const lane of threat(o)) blocked.add(lane);
  }
  const open = LANES.filter((lane) => !blocked.has(lane));
  open.sort((a, b) => Math.abs(a - player.lane) - Math.abs(b - player.lane));
  return open.length > 0 ? toward(player.lane, open[0]!) : null;
}

/** Steers into the next obstacle. */
export function crash({ player, obstacles, distance }: FrameState): Input {
  if (player.laneT < 1) return null;
  const next = obstacles.find((o) => o.distance > distance);
  return next ? toward(player.lane, next.lanes[0]!) : null;
}

/** Runs until the game ends (or 5 minutes) and returns every event. */
export function play(sim: Sim, bot: (state: FrameState) => Input): SimEvent[] {
  const log: SimEvent[] = [];
  for (let i = 0; i < 300 / STEP_DT; i++) {
    sim.step(bot(sim.state), STEP_DT);
    log.push(...sim.events);
    const { status } = sim.state.player;
    if (status === 'fallen' || status === 'arrived') break;
  }
  return log;
}
