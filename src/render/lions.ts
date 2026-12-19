// The lion pairs. A fixed pool of clones made before the run (own skeleton and mixer each). A
// step plays from its start on each lion_step event; between steps the pair idles. The pair
// slides to the lanes the sim says it covers, so what is drawn matches the sim. Reads sim state
// and events only.

import { AnimationMixer, Group, type AnimationAction, type Mesh } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { ObstacleView, SimEvent } from '../sim/types';
import { CROWD_DRAW_AHEAD_M, laneX, LION_POOL, LION_STEP_RATE, STREET_FACING_YAW } from './config';
import { clipNamed, startTime, type Model } from './crowd';

const CLIPS = ['idle', 'step_L', 'step_R', 'head_shake'] as const;
type ClipName = (typeof CLIPS)[number];

/** Ids are matched modulo this: more than the lions of any live window. */
const STEP_SLOTS = 16;

interface Slot {
  readonly root: Group;
  readonly mixer: AnimationMixer;
  readonly actions: Readonly<Record<ClipName, AnimationAction>>;
  current: ClipName;
}

export interface Lions {
  readonly group: Group;
  /** Starts the step clip of each lion_step event. */
  handle(events: readonly SimEvent[]): void;
  /** Builds the pool from the model once it has loaded; until then no lion is drawn. Call once. */
  attach(model: Model): void;
  /** Shows, places and poses the lions of `obstacles`; hides the rest. `time` is the sim's. */
  update(obstacles: readonly ObstacleView[], distance: number, time: number, dt: number): void;
  reset(): void;
}

/** The model faces the runner, so its own left is the screen's right and a screen-left step is step_R. */
function clipFor(step: 'left' | 'right' | 'shake'): ClipName {
  if (step === 'shake') return 'head_shake';
  return step === 'left' ? 'step_R' : 'step_L';
}

/** `model` may arrive later, through `attach`. */
export function createLions(model?: Model): Lions {
  const group = new Group();
  const slots: Slot[] = [];

  function attach(model: Model): void {
    if (slots.length > 0) return;
    for (let i = 0; i < LION_POOL; i++) {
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
  const ids = new Int32Array(LION_POOL).fill(-1);
  const seen = new Uint32Array(LION_POOL);
  /** Drawn middle of each pair; it eases to the middle of the covered lanes. */
  const x = new Float32Array(LION_POOL);
  // The latest step of each obstacle id: its clip (-1 none) and the time since it began.
  const stepId = new Int32Array(STEP_SLOTS).fill(-1);
  const stepClip = new Int8Array(STEP_SLOTS);
  const stepT = new Float32Array(STEP_SLOTS);
  let frame = 0;

  function pose(slot: Slot, name: ClipName, time: number): void {
    if (slot.current !== name) {
      slot.actions[slot.current].enabled = false;
      slot.actions[name].enabled = true;
      slot.current = name;
    }
    const action = slot.actions[name];
    const length = action.getClip().duration;
    action.time = name === 'idle' ? time % length : Math.min(Math.max(time, 0), length);
    slot.mixer.update(0);
  }

  return {
    group,
    attach,
    handle(events) {
      for (let e = 0; e < events.length; e++) {
        const event = events[e]!;
        if (event.type !== 'lion_step') continue;
        const k = event.obstacleId % STEP_SLOTS;
        stepId[k] = event.obstacleId;
        stepClip[k] = CLIPS.indexOf(clipFor(event.step));
        stepT[k] = 0;
      }
    },
    update(obstacles, distance, time, dt) {
      if (slots.length === 0) return; // the model has not arrived
      frame++;
      const limit = distance + CROWD_DRAW_AHEAD_M;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i]!;
        if (o.kind !== 'lion' || o.distance > limit) continue;
        const s = ids.indexOf(o.id);
        if (s >= 0) seen[s] = frame;
      }
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i]!;
        if (o.kind !== 'lion' || o.distance > limit) continue;
        let s = ids.indexOf(o.id);
        const target = (laneX(o.lanes[0]!) + laneX(o.lanes[1]!)) / 2;
        if (s < 0) {
          s = 0;
          while (s < slots.length && seen[s] === frame) s++;
          if (s === slots.length) continue; // full: leave it out
          ids[s] = o.id;
          seen[s] = frame;
          x[s] = target;
        }
        x[s]! += (target - x[s]!) * (1 - Math.exp(-LION_STEP_RATE * dt));
        const slot = slots[s]!;
        const k = o.id % STEP_SLOTS;
        let played = false;
        if (stepId[k] === o.id) {
          stepT[k]! += dt;
          const name = CLIPS[stepClip[k]!]!;
          if (stepT[k]! < slot.actions[name].getClip().duration) {
            pose(slot, name, stepT[k]!);
            played = true;
          }
        }
        if (!played) {
          const length = slot.actions.idle.getClip().duration;
          pose(slot, 'idle', startTime(o.id, length) + time);
        }
        slot.root.position.set(x[s]!, 0, o.distance);
      }
      for (let s = 0; s < slots.length; s++) slots[s]!.root.visible = seen[s] === frame;
    },
    reset() {
      ids.fill(-1);
      stepId.fill(-1);
    },
  };
}
