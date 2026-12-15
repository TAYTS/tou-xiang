// Tunable game-rule constants. This is their only home.

import type { Section } from './chunks';
import type { Lane, ObstacleKind } from './types';

// --- Speed ---

/** Running speed at the start, m/s. */
export const START_SPEED = 10;
/** Fastest running speed, m/s. The fairness tests assume it. */
export const TOP_SPEED = 15;
/** Time to speed up evenly from START_SPEED to TOP_SPEED, seconds. */
export const SPEED_RAMP_S = 30;

// --- Player ---

/** Lane the runner starts in: 0 left, 1 middle, 2 right. */
export const START_LANE: Lane = 1;
/** Time to slide into the next lane, seconds. */
export const LANE_CHANGE_S = 0.2;
/** Joss sticks at the start, so hits until the run ends. The HUD, the fortunes and the `sticks` type assume 3. */
export const MAX_STICKS = 3;
/** Time after a hit when nothing can hit again, seconds. */
export const INVULNERABLE_S = 1.5;

// --- Hazards ---

/** Length of street where an obstacle can hit, centred on `at`, metres. */
export const HIT_DEPTH_M: Readonly<Record<ObstacleKind, number>> = {
  /** Hit depth of a child. */
  child: 1.0,
  /** Hit depth of a parent and child. */
  parent_child: 1.0,
  /** Hit depth of a stall. */
  stall: 1.0,
  /** Hit depth of a firecracker. */
  firecracker: 1.6,
  /** Hit depth of a dancer. */
  dancer: 1.0,
  /** Hit depth of a lion pair. */
  lion: 2.0,
};

// Moving hazards.
/** A firecracker's fuse, the warning before the blast, seconds. Never under 0.8. */
export const FIRECRACKER_WARN_S = 0.8;
/** How long a firecracker blasts, which is when it hurts, seconds. */
export const FIRECRACKER_BLAST_S = 0.6;
/**
 * How long before the runner arrives the blast starts, seconds, so its flash and smoke
 * are on screen while passing. Keep it under FIRECRACKER_BLAST_S, or the blast is over
 * before the player gets there. The fuse starts earlier by the same time, so warnS is
 * unchanged.
 */
export const FIRECRACKER_LEAD_S = 0.4;
/** The dancer's shout, the warning before the slide, seconds. Never under 0.6. */
export const DANCER_WARN_S = 0.6;
/** How long the dancer takes to slide one lane, seconds. */
export const SLIDE_S = 0.25;
/**
 * How far ahead of the dancer's spot (`at`) the slide finishes, metres, so it is over before the hit zone
 * (half of HIT_DEPTH_M.dancer) begins, with a margin for the speed ramp and the step
 * size. Without it the lane the dancer is leaving would still hit.
 */
export const DANCER_CLEAR_M = HIT_DEPTH_M.dancer / 2 + 0.2;
/** Time between the lion's drum beats, seconds. */
export const LION_BEAT_S = 0.6;
/** How long before arrival the lion starts to sway, seconds. */
export const LION_START_S = 4;
/** How long before arrival the lion stops and stays, seconds. */
export const LION_LOCK_S = 1.0;

// --- Route ---

/**
 * Street pieces (20 m each) per section, in order; sets the route length, metres. One
 * empty start piece is added: the current plan adds up to 71 pieces, 1420 m, about 100 s.
 */
export const ROUTE_PLAN: ReadonlyArray<readonly [Section, number]> = [
  ['paifang', 5],
  ['food', 19],
  ['firecracker', 15],
  ['dancer', 15],
  ['temple', 14],
  ['plaza', 2],
];

/** On the temple street, one piece in this many has a lion: 3 is one every 60 m. A whole number, pieces. */
export const LION_EVERY = 3;

/** How far behind the runner obstacles are kept in FrameState, metres. */
export const LIVE_BEHIND_M = 8;
/**
 * How far ahead of the runner obstacles are loaded into FrameState, metres. Past the
 * fog, and at least TOP_SPEED x LION_START_S, where a lion starts to sway at top speed.
 */
export const LIVE_AHEAD_M = 85;
