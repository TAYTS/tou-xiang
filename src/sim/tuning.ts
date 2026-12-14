// Tunable game-rule constants. This is their only home.

import type { Section } from './chunks';
import type { Lane, ObstacleKind } from './types';

// --- Speed ---

export const START_SPEED = 10; // m/s
export const TOP_SPEED = 15; // m/s; the fairness rule is tested at this speed
/** Seconds to ramp linearly from START_SPEED to TOP_SPEED. */
export const SPEED_RAMP_S = 30;

// --- Player ---

export const START_LANE: Lane = 1;
export const LANE_CHANGE_S = 0.2;
export const MAX_STICKS = 3;
export const INVULNERABLE_S = 1.5;

// --- Hazards ---

/** Length along the street that hits, centred on `at`. */
export const HIT_DEPTH_M: Readonly<Record<ObstacleKind, number>> = {
  child: 1.0,
  parent_child: 1.0,
  stall: 1.0,
  firecracker: 1.6,
  dancer: 1.0,
  lion: 2.0,
};

// Moving hazards.
/** A firecracker's fuse: the warning before the blast. Never less than this. */
export const FIRECRACKER_WARN_S = 0.8;
export const FIRECRACKER_BLAST_S = 0.6;
/**
 * The blast starts this long before the player arrives, so its flash and smoke are on
 * screen while passing. Keep it under FIRECRACKER_BLAST_S, or the blast is over before
 * the player gets there. The fuse starts earlier by the same time, so warnS is unchanged.
 */
export const FIRECRACKER_LEAD_S = 0.4;
/** The dancer's shout: the warning before the slide. Never less than this. */
export const DANCER_WARN_S = 0.6;
export const SLIDE_S = 0.25; // dancer slide
/**
 * The dancer's slide ends this far before `at`, so it is over before the hit zone
 * (half of HIT_DEPTH_M.dancer) begins, with a margin for the speed ramp and the step
 * size. Without it the lane the dancer is leaving would still hit.
 */
export const DANCER_CLEAR_M = HIT_DEPTH_M.dancer / 2 + 0.2;
export const LION_BEAT_S = 0.6;
export const LION_START_S = 4; // sway starts this long before arrival
export const LION_LOCK_S = 1.0; // lock-in this long before arrival

// --- Route ---

/** Sections in order, with how many 20 m chunks each lasts (START_CHUNK not counted). */
export const ROUTE_PLAN: ReadonlyArray<readonly [Section, number]> = [
  ['paifang', 5],
  ['food', 19],
  ['firecracker', 15],
  ['dancer', 15],
  ['temple', 14],
  ['plaza', 2],
];

/** On the temple street, one piece in this many has a lion: 3 is one every 60 m. */
export const LION_EVERY = 3;

/** Obstacles from this far behind to this far ahead of the player are in FrameState. */
export const LIVE_BEHIND_M = 8;
export const LIVE_AHEAD_M = 85; // past the fog, and past where a lion starts to sway at top speed

// --- Fortune ---

/** Blessing pool size for fortune tiers 0..3 (a fall has no blessing). Must match src/fortunes.ts (tested). */
export const BLESSINGS_PER_TIER: readonly [number, number, number, number] = [0, 3, 3, 3];
