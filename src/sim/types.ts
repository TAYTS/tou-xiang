// What the game rules expose to drawing, UI and audio. They read it and listen to
// events; they never change it.

export const STEP_DT = 1 / 120;

export type Lane = 0 | 1 | 2;
export type Input = 'left' | 'right' | null;

export type ObstacleKind = 'child' | 'parent_child' | 'stall' | 'firecracker' | 'dancer' | 'lion';

export type ObstaclePhase =
  | 'idle' // all kinds, before any trigger
  | 'fuse'
  | 'blast'
  | 'smoke' // firecracker (smoke is passable)
  | 'shout'
  | 'slide'
  | 'done' // dancer
  | 'sway'
  | 'shake'
  | 'locked'; // lion

export interface PlayerView {
  readonly lane: Lane; // lane used for collision
  readonly fromLane: Lane; // for the sideways tween
  readonly laneT: number; // 0..1, 1 = arrived in `lane`
  readonly sticks: 0 | 1 | 2 | 3;
  readonly status: 'running' | 'invulnerable' | 'fallen' | 'arrived';
  readonly invulnerableLeft: number; // seconds, 1.5 after a hit
}

export interface ObstacleView {
  readonly id: number;
  readonly kind: ObstacleKind;
  readonly variant: 'a' | 'b' | 'baozi' | 'noodle' | null;
  readonly lanes: readonly Lane[]; // lanes covered right now
  readonly distance: number;
  readonly phase: ObstaclePhase;
  readonly phaseT: number; // seconds in this phase
  readonly toLane: Lane | null; // dancer: where the slide ends
}

export interface FrameState {
  readonly time: number;
  readonly distance: number;
  readonly prevDistance: number;
  readonly speed: number; // m/s
  readonly routeLength: number;
  readonly player: PlayerView;
  readonly obstacles: readonly ObstacleView[]; // live ones only, by distance
}

/** `first_snap` is no longer emitted: every hit names its hazard. */
export type BannerKey =
  'first_snap' | 'child' | 'parent_child' | 'stall' | 'dancer' | 'firecracker' | 'lion' | 'generic';

export type SimEvent =
  | { type: 'stick_snap'; sticksLeft: 0 | 1 | 2; by: ObstacleKind; obstacleId: number }
  | { type: 'fall'; obstacleId: number }
  | { type: 'banner'; key: BannerKey } // text lives in src/ui/proverbs.ts
  | {
      type: 'lion_step';
      obstacleId: number;
      lanes: readonly Lane[];
      step: 'left' | 'right' | 'shake';
    }
  | { type: 'fuse_lit'; obstacleId: number }
  | { type: 'blast'; obstacleId: number }
  | { type: 'reach_temple'; sticksLeft: 1 | 2 | 3 }
  // `pick` is a seeded number in [0, 1) that the UI uses to choose the blessing line.
  // A fall (tier 0) has no blessing, so its pick is unused.
  | { type: 'fortune_draw'; tier: 0 | 1 | 2 | 3; pick: number };

export interface Sim {
  readonly state: FrameState;
  readonly events: readonly SimEvent[]; // from the last step only
  step(input: Input, dt: number): void;
}

// The street comes from `seed`. The fortune pick uses `fortuneSeed`,
// so replaying one street can still give a new line.
export type CreateSim = (seed: number, fortuneSeed: number) => Sim;

/** For the sim's own objects, which it updates in place. */
export type Mutable<T> = { -readonly [K in keyof T]: T[K] };
