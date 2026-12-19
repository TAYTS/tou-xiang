// The street characters: children, a parent with child, and the stalls with their hawkers.
// Each kind has a fixed pool of clones made before the run (own skeleton and mixer each, shared
// geometry and palette material). Per frame a slot is shown, placed and its mixer stepped; nothing
// is created while running. Reads sim state only.

import {
  AnimationMixer,
  Group,
  type AnimationAction,
  type AnimationClip,
  type Mesh,
  type Object3D,
} from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { ObstacleView } from '../sim/types';
import {
  CLIP_OFFSET_STEP,
  CROWD_ADULT_SHARE,
  CROWD_DRAW_AHEAD_M,
  CROWD_POOL,
  HAWKER_Z,
  laneX,
  LOOK_STEP,
  STALL_HAWKER_YAW,
  STREET_FACING_YAW,
} from './config';

/** A loaded model: what a GLTF gives. */
export interface Model {
  readonly scene: Object3D;
  readonly animations: readonly AnimationClip[];
}

/** Three looks of one character, in the order a, b, c. */
type Three<T> = readonly [T, T, T];

export interface CrowdModels {
  readonly childA: Model;
  readonly childB: Model;
  /** The three adults, drawn in place of some of the children. */
  readonly crowd: Three<Model>;
  readonly parentChild: Three<Model>;
  readonly hawker: Three<Model>;
  readonly stallBaozi: Model;
  readonly stallNoodle: Model;
}

type CrowdKind = keyof typeof CROWD_POOL;

interface Slot {
  readonly root: Group;
  readonly mixer: AnimationMixer;
  readonly action: AnimationAction;
}

interface Pool {
  readonly slots: readonly Slot[];
  /** Obstacle id each slot was last given; -1 if none. */
  readonly ids: Int32Array;
  /** The frame in which each slot was last wanted. */
  readonly seen: Uint32Array;
}

export interface Crowd {
  readonly group: Group;
  /** Shows, places and animates the characters of `obstacles`; hides the rest. */
  update(obstacles: readonly ObstacleView[], distance: number, dt: number): void;
}

/** Where in its clip (seconds) an obstacle's animation starts: spread evenly, and stable. */
export function startTime(id: number, duration: number): number {
  return ((id * CLIP_OFFSET_STEP) % 1) * duration;
}

export function clipNamed(model: Model, name: string): AnimationClip {
  const found = model.animations.find((c) => c.name === name);
  if (!found) throw new Error(`Model has no clip ${name}`);
  return found;
}

function prepare(object: Object3D): void {
  object.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    // The bounds of a skinned mesh are those of its bind pose.
    if ((mesh as { isSkinnedMesh?: boolean }).isSkinnedMesh) mesh.frustumCulled = false;
  });
}

/** A number in [0, 1) from an obstacle id alone: stable, and the ids next to each other are far apart. */
function look(id: number): number {
  return (id * LOOK_STEP) % 1;
}

const ADULTS = ['crowd_a', 'crowd_b', 'crowd_c'] as const;
const PAIRS = ['parent_child_a', 'parent_child_b', 'parent_child_c'] as const;
const BAOZI = ['stall_baozi_a', 'stall_baozi_b', 'stall_baozi_c'] as const;
const NOODLE = ['stall_noodle_a', 'stall_noodle_b', 'stall_noodle_c'] as const;

function kindOf(o: ObstacleView): CrowdKind | null {
  const u = look(o.id);
  if (o.kind === 'child') {
    if (u >= CROWD_ADULT_SHARE) return o.variant === 'b' ? 'child_b' : 'child_a';
    return ADULTS[Math.floor((u / CROWD_ADULT_SHARE) * 3)]!;
  }
  if (o.kind === 'parent_child') return PAIRS[Math.floor(u * 3)]!;
  if (o.kind === 'stall') return (o.variant === 'noodle' ? NOODLE : BAOZI)[Math.floor(u * 3)]!;
  return null;
}

export function createCrowd(models: CrowdModels): Crowd {
  const group = new Group();

  /** A pool of `count` slots. `animated` plays `clipName`; with `still` it stands behind that cart. */
  function makePool(
    count: number,
    yaw: number,
    animated: Model,
    clipName: string,
    still: Model | null,
  ): Pool {
    const slots: Slot[] = [];
    for (let i = 0; i < count; i++) {
      const root = new Group();
      root.rotation.y = yaw;
      root.visible = false;
      const body = clone(animated.scene);
      prepare(body);
      if (still) {
        // A stall: the cart faces the runner as modelled; the hawker stands behind it.
        const cart = clone(still.scene);
        prepare(cart);
        root.rotation.y = 0;
        body.position.z = HAWKER_Z;
        body.rotation.y = STALL_HAWKER_YAW;
        root.add(cart);
      }
      root.add(body);
      const mixer = new AnimationMixer(body);
      const action = mixer.clipAction(clipNamed(animated, clipName));
      action.play();
      slots.push({ root, mixer, action });
      group.add(root);
    }
    return { slots, ids: new Int32Array(count).fill(-1), seen: new Uint32Array(count) };
  }

  const [crowdA, crowdB, crowdC] = models.crowd;
  const [pairA, pairB, pairC] = models.parentChild;
  const [hawkerA, hawkerB, hawkerC] = models.hawker;
  const idle = (count: number, m: Model) => makePool(count, STREET_FACING_YAW, m, 'idle', null);
  const stall = (count: number, hawker: Model, cart: Model) =>
    makePool(count, 0, hawker, 'stir', cart);
  const pools: Readonly<Record<CrowdKind, Pool>> = {
    child_a: makePool(CROWD_POOL.child_a, STREET_FACING_YAW, models.childA, 'idle_sway', null),
    child_b: makePool(CROWD_POOL.child_b, STREET_FACING_YAW, models.childB, 'idle_sway', null),
    crowd_a: idle(CROWD_POOL.crowd_a, crowdA),
    crowd_b: idle(CROWD_POOL.crowd_b, crowdB),
    crowd_c: idle(CROWD_POOL.crowd_c, crowdC),
    parent_child_a: idle(CROWD_POOL.parent_child_a, pairA),
    parent_child_b: idle(CROWD_POOL.parent_child_b, pairB),
    parent_child_c: idle(CROWD_POOL.parent_child_c, pairC),
    stall_baozi_a: stall(CROWD_POOL.stall_baozi_a, hawkerA, models.stallBaozi),
    stall_baozi_b: stall(CROWD_POOL.stall_baozi_b, hawkerB, models.stallBaozi),
    stall_baozi_c: stall(CROWD_POOL.stall_baozi_c, hawkerC, models.stallBaozi),
    stall_noodle_a: stall(CROWD_POOL.stall_noodle_a, hawkerA, models.stallNoodle),
    stall_noodle_b: stall(CROWD_POOL.stall_noodle_b, hawkerB, models.stallNoodle),
    stall_noodle_c: stall(CROWD_POOL.stall_noodle_c, hawkerC, models.stallNoodle),
  };
  const all = Object.values(pools);

  let frame = 0;

  function slotWith(pool: Pool, id: number): number {
    for (let i = 0; i < pool.ids.length; i++) if (pool.ids[i] === id) return i;
    return -1;
  }

  return {
    group,
    update(obstacles, distance, dt) {
      frame++;
      const limit = distance + CROWD_DRAW_AHEAD_M;
      // First the obstacles that already have a slot keep it, then the new ones take free slots.
      for (let i = 0; i < obstacles.length; i++) {
        const kind = kindOf(obstacles[i]!);
        if (!kind || obstacles[i]!.distance > limit) continue;
        const pool = pools[kind];
        const s = slotWith(pool, obstacles[i]!.id);
        if (s >= 0) pool.seen[s] = frame;
      }
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i]!;
        const kind = kindOf(o);
        if (!kind || o.distance > limit) continue;
        const pool = pools[kind];
        let s = slotWith(pool, o.id);
        if (s < 0) {
          s = 0;
          while (s < pool.slots.length && pool.seen[s] === frame) s++;
          if (s === pool.slots.length) continue; // full: leave it out
          pool.ids[s] = o.id;
          pool.seen[s] = frame;
          const { action } = pool.slots[s]!;
          action.time = startTime(o.id, action.getClip().duration);
        }
        pool.slots[s]!.root.position.set(laneX(o.lanes[0]!), 0, o.distance);
      }
      for (let p = 0; p < all.length; p++) {
        const pool = all[p]!;
        for (let s = 0; s < pool.slots.length; s++) {
          const slot = pool.slots[s]!;
          const shown = pool.seen[s] === frame;
          slot.root.visible = shown;
          if (shown) slot.mixer.update(dt);
        }
      }
    },
  };
}
