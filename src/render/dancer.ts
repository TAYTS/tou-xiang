// The 闪身步 dancers. A fixed pool of clones made before the run (own skeleton and mixer each).
// What a dancer does is a function of the sim's phase and the time in it, so the shout starts
// when the sim says shout, the slide covers exactly the sim's slide, and no clip is blended.
// Reads sim state only.

import { AnimationMixer, Group, type AnimationAction, type Mesh } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { SLIDE_S } from '../sim/tuning';
import type { ObstacleView } from '../sim/types';
import { CROWD_DRAW_AHEAD_M, DANCER_POOL, laneX, STREET_FACING_YAW } from './config';
import { clipNamed, startTime, type Model } from './crowd';

const CLIPS = ['idle', 'shout', 'slide_L', 'slide_R', 'recover_L', 'recover_R'] as const;
type ClipName = (typeof CLIPS)[number];

interface Slot {
  readonly root: Group;
  readonly mixer: AnimationMixer;
  readonly actions: Readonly<Record<ClipName, AnimationAction>>;
  /** The clip now playing. */
  current: ClipName;
}

export interface Dancers {
  readonly group: Group;
  /** Builds the pool from the model once it has loaded; until then no dancer is drawn. Call once. */
  attach(model: Model): void;
  /** Shows, places and poses the dancers of `obstacles`; hides the rest. */
  update(obstacles: readonly ObstacleView[], distance: number): void;
}

/** Where the dancer is drawn: it glides from its lane to `toLane` during the slide. */
export function dancerX(o: ObstacleView): number {
  if (o.phase === 'done') return laneX(o.toLane!);
  if (o.phase !== 'slide') return laneX(o.lanes[0]!);
  const from = o.lanes[0] === o.toLane ? o.lanes[1]! : o.lanes[0]!;
  const t = Math.min(1, o.phaseT / SLIDE_S);
  return laneX(from) + (laneX(o.toLane!) - laneX(from)) * t * t * (3 - 2 * t);
}

/**
 * The side of the slide: 1 for towards screen right, -1 for screen left. The lanes of a view are
 * the pair that is covered during the slide and only the target lane after it, so the start lane
 * is known until the slide ends.
 */
function direction(o: ObstacleView): 1 | -1 {
  const from = o.phase === 'slide' && o.lanes[0] === o.toLane ? o.lanes[1]! : o.lanes[0]!;
  return o.toLane! > from ? 1 : -1;
}

/** `model` may arrive later, through `attach`. */
export function createDancers(model?: Model): Dancers {
  const group = new Group();
  const slots: Slot[] = [];

  function attach(model: Model): void {
    if (slots.length > 0) return;
    for (let i = 0; i < DANCER_POOL; i++) {
      const root = new Group();
      root.rotation.y = STREET_FACING_YAW;
      root.visible = false;
      const body = clone(model.scene);
      body.traverse((node) => {
        const mesh = node as Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        // The bounds of a skinned mesh are those of its bind pose.
        if ((mesh as { isSkinnedMesh?: boolean }).isSkinnedMesh) mesh.frustumCulled = false;
      });
      root.add(body);
      const mixer = new AnimationMixer(body);
      const actions = {} as Record<ClipName, AnimationAction>;
      for (const name of CLIPS) {
        const action = mixer.clipAction(clipNamed(model, name));
        action.enabled = name === 'idle';
        action.play();
        actions[name] = action;
      }
      slots.push({ root, mixer, actions, current: 'idle' });
      group.add(root);
    }
  }
  if (model) attach(model);
  const ids = new Int32Array(DANCER_POOL).fill(-1);
  /** The side each slot's dancer slides to, from the last phase in which it was known. */
  const sides = new Int8Array(DANCER_POOL);
  const seen = new Uint32Array(DANCER_POOL);
  let frame = 0;

  /** Plays `name` at `time` seconds and no other clip. */
  function pose(slot: Slot, name: ClipName, time: number): void {
    if (slot.current !== name) {
      slot.actions[slot.current].enabled = false;
      slot.actions[name].enabled = true;
      slot.current = name;
    }
    const action = slot.actions[name];
    const length = action.getClip().duration;
    // The idle loops; every other clip holds its last pose.
    action.time = name === 'idle' ? time % length : Math.min(Math.max(time, 0), length);
    slot.mixer.update(0);
  }

  function animate(slot: Slot, side: number, o: ObstacleView): void {
    const { actions } = slot;
    switch (o.phase) {
      case 'shout':
        pose(slot, 'shout', o.phaseT);
        break;
      case 'slide': {
        const name = side > 0 ? 'slide_L' : 'slide_R'; // its own left is the screen's right
        pose(slot, name, (o.phaseT / SLIDE_S) * actions[name].getClip().duration);
        break;
      }
      case 'done': {
        // Each recovers from its own slide and ends in the idle pose, then idles on.
        const name = side > 0 ? 'recover_L' : 'recover_R';
        const length = actions[name].getClip().duration;
        if (side === 0 || o.phaseT >= length) {
          pose(slot, 'idle', side === 0 ? o.phaseT : o.phaseT - length);
        } else {
          pose(slot, name, o.phaseT);
        }
        break;
      }
      default:
        pose(slot, 'idle', startTime(o.id, actions.idle.getClip().duration) + o.phaseT);
    }
  }

  return {
    group,
    attach,
    update(obstacles, distance) {
      if (slots.length === 0) return; // the model has not arrived
      frame++;
      const limit = distance + CROWD_DRAW_AHEAD_M;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i]!;
        if (o.kind !== 'dancer' || o.distance > limit) continue;
        const s = ids.indexOf(o.id);
        if (s >= 0) seen[s] = frame;
      }
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i]!;
        if (o.kind !== 'dancer' || o.distance > limit) continue;
        let s = ids.indexOf(o.id);
        if (s < 0) {
          s = 0;
          while (s < slots.length && seen[s] === frame) s++;
          if (s === slots.length) continue; // full: leave it out
          ids[s] = o.id;
          sides[s] = 0;
          seen[s] = frame;
        }
        if (o.phase !== 'done') sides[s] = direction(o);
        const slot = slots[s]!;
        animate(slot, sides[s]!, o);
        slot.root.position.set(dancerX(o), 0, o.distance);
      }
      for (let s = 0; s < slots.length; s++) slots[s]!.root.visible = seen[s] === frame;
    },
  };
}
