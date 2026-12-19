// Obstacles on the route, the live window shown in FrameState, the phases of the moving
// hazards (their triggers and the lion dance) and hit tests.

import type { LionStep, Placement } from './chunks';
import type { RoutePlacement } from './track';
import {
  DANCER_CLEAR_M,
  FIRECRACKER_BLAST_S,
  FIRECRACKER_LEAD_S,
  HIT_DEPTH_M,
  LION_BEAT_S,
  LION_LOCK_S,
  LION_START_S,
  LIVE_AHEAD_M,
  LIVE_BEHIND_M,
  SLIDE_S,
} from './tuning';
import type { Lane, Mutable, ObstacleView, SimEvent } from './types';

const EPSILON = 1e-9;

export interface Obstacle extends Mutable<ObstacleView> {
  spent: boolean; // already hit the player once
  readonly placement: Placement;
  swayS: number; // lion: seconds since the sway started
  beat: number; // lion: drum beats since the sway started
}

// Shared, so a change of cover allocates nothing.
const ONE_LANE: Readonly<Record<Lane, readonly Lane[]>> = { 0: [0], 1: [1], 2: [2] };
const LEFT_PAIR: readonly Lane[] = [0, 1];
const RIGHT_PAIR: readonly Lane[] = [1, 2];

const lionCover = (side: 'left' | 'right'): readonly Lane[] =>
  side === 'left' ? LEFT_PAIR : RIGHT_PAIR;

function startLanes(p: Placement): readonly Lane[] {
  switch (p.kind) {
    case 'firecracker':
      return p.lanes;
    case 'lion':
      return lionCover(p.pattern[0] === 'right' ? 'right' : 'left');
    default:
      return ONE_LANE[p.lane];
  }
}

function createObstacle(id: number, distance: number, p: Placement): Obstacle {
  return {
    id,
    kind: p.kind,
    variant: p.kind === 'child' || p.kind === 'stall' ? p.variant : null,
    lanes: startLanes(p),
    distance,
    phase: 'idle',
    phaseT: 0,
    toLane: p.kind === 'dancer' ? p.toLane : null,
    spent: false,
    placement: p,
    swayS: 0,
    beat: 0,
  };
}

function enter(o: Obstacle, phase: Obstacle['phase']): void {
  o.phase = phase;
  o.phaseT = 0;
}

/** One drum beat: the lion does the pattern's next entry. */
function lionBeat(o: Obstacle, pattern: readonly LionStep[], events: SimEvent[]): void {
  const step = pattern[o.beat % pattern.length]!;
  if (step !== 'shake') o.lanes = lionCover(step);
  const phase = step === 'shake' ? 'shake' : 'sway';
  if (o.phase !== phase) enter(o, phase);
  events.push({ type: 'lion_step', obstacleId: o.id, lanes: o.lanes, step });
}

/** `gap` is the obstacle's distance minus the player's. */
function advance(o: Obstacle, gap: number, speed: number, dt: number, events: SimEvent[]): void {
  o.phaseT += dt;
  const p = o.placement;
  switch (p.kind) {
    case 'firecracker':
      if (o.phase === 'idle' && gap <= (p.warnS + FIRECRACKER_LEAD_S) * speed) {
        enter(o, 'fuse');
        events.push({ type: 'fuse_lit', obstacleId: o.id });
      } else if (o.phase === 'fuse' && o.phaseT >= p.warnS - EPSILON) {
        enter(o, 'blast');
        events.push({ type: 'blast', obstacleId: o.id });
      } else if (o.phase === 'blast' && o.phaseT >= FIRECRACKER_BLAST_S - EPSILON) {
        enter(o, 'smoke');
      }
      break;
    case 'dancer':
      if (o.phase === 'idle' && gap <= (p.warnS + SLIDE_S) * speed + DANCER_CLEAR_M) {
        enter(o, 'shout');
      } else if (o.phase === 'shout' && o.phaseT >= p.warnS - EPSILON) {
        enter(o, 'slide');
        o.lanes = Math.min(p.lane, p.toLane) === 0 ? LEFT_PAIR : RIGHT_PAIR;
      } else if (o.phase === 'slide' && o.phaseT >= SLIDE_S - EPSILON) {
        enter(o, 'done');
        o.lanes = ONE_LANE[p.toLane];
      }
      break;
    case 'lion':
      if (o.phase === 'locked') break;
      if (gap <= LION_LOCK_S * speed) {
        const cover = lionCover(p.lock);
        enter(o, 'locked');
        if (o.lanes !== cover) {
          o.lanes = cover;
          events.push({ type: 'lion_step', obstacleId: o.id, lanes: cover, step: p.lock });
        }
      } else if (o.phase === 'idle') {
        if (gap <= LION_START_S * speed) lionBeat(o, p.pattern, events);
      } else {
        o.swayS += dt;
        if (o.swayS >= (o.beat + 1) * LION_BEAT_S - EPSILON) {
          o.beat++;
          lionBeat(o, p.pattern, events);
        }
      }
      break;
  }
}

interface Obstacles {
  /** Obstacles near the player, by distance. The same array for the whole run. */
  readonly live: readonly Obstacle[];
  /** Moves the live window and the hazards' phases; hazard events go into `events`. */
  update(playerDistance: number, speed: number, dt: number, events: SimEvent[]): void;
}

export function createObstacles(placements: readonly RoutePlacement[]): Obstacles {
  const all = placements.map((p, id) => createObstacle(id, p.distance, p.placement));
  const live: Obstacle[] = [];
  let first = 0; // index in `all` of live[0]
  let end = 0; // index in `all` after the last live one

  return {
    live,
    update(playerDistance, speed, dt, events) {
      let changed = false;
      while (end < all.length && all[end]!.distance <= playerDistance + LIVE_AHEAD_M) {
        end++;
        changed = true;
      }
      while (first < end && all[first]!.distance < playerDistance - LIVE_BEHIND_M) {
        first++;
        changed = true;
      }
      if (changed) {
        // Refill in place, so no array is allocated.
        for (let i = first; i < end; i++) live[i - first] = all[i]!;
        live.length = end - first;
      }
      for (let i = 0; i < live.length; i++) {
        const o = live[i]!;
        advance(o, o.distance - playerDistance, speed, dt, events);
      }
    },
  };
}

/** A firecracker hurts only while it blasts; fuse and smoke can be run through. */
function solid(o: Obstacle): boolean {
  return o.kind !== 'firecracker' || o.phase === 'blast';
}

/** A firecracker is spent for a runner who has passed its middle, so stepping back in is safe. */
function passed(o: Obstacle, from: number): boolean {
  return o.kind === 'firecracker' && from > o.distance;
}

/** The obstacle in `lane` whose hit zone the player touched moving from `from` to `to`. */
export function findHit(
  live: readonly Obstacle[],
  lane: Lane,
  from: number,
  to: number,
): Obstacle | null {
  for (let i = 0; i < live.length; i++) {
    const o = live[i]!;
    const half = HIT_DEPTH_M[o.kind] / 2;
    if (
      !o.spent &&
      o.distance - half <= to &&
      o.distance + half >= from &&
      o.lanes.includes(lane) &&
      solid(o) &&
      !passed(o, from)
    ) {
      return o;
    }
  }
  return null;
}
