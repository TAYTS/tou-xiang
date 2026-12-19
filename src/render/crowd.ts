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
  CROWD_DRAW_AHEAD_M,
  CROWD_POOL,
  HAWKER_Z,
  laneX,
  STALL_HAWKER_YAW,
  STREET_FACING_YAW,
} from './config';

/** A loaded model: what a GLTF gives. */
export interface Model {
  readonly scene: Object3D;
  readonly animations: readonly AnimationClip[];
}

export interface CrowdModels {
  readonly childA: Model;
  readonly childB: Model;
  readonly parentChild: Model;
  readonly hawker: Model;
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
function startTime(id: number, duration: number): number {
  return ((id * CLIP_OFFSET_STEP) % 1) * duration;
}

function clipNamed(model: Model, name: string): AnimationClip {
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

function kindOf(o: ObstacleView): CrowdKind | null {
  if (o.kind === 'child') return o.variant === 'b' ? 'child_b' : 'child_a';
  if (o.kind === 'parent_child') return 'parent_child';
  if (o.kind === 'stall') return o.variant === 'noodle' ? 'stall_noodle' : 'stall_baozi';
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

  const pools: Readonly<Record<CrowdKind, Pool>> = {
    child_a: makePool(CROWD_POOL.child_a, STREET_FACING_YAW, models.childA, 'idle_sway', null),
    child_b: makePool(CROWD_POOL.child_b, STREET_FACING_YAW, models.childB, 'idle_sway', null),
    parent_child: makePool(
      CROWD_POOL.parent_child,
      STREET_FACING_YAW,
      models.parentChild,
      'idle',
      null,
    ),
    stall_baozi: makePool(CROWD_POOL.stall_baozi, 0, models.hawker, 'stir', models.stallBaozi),
    stall_noodle: makePool(CROWD_POOL.stall_noodle, 0, models.hawker, 'stir', models.stallNoodle),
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
