// The player: the rigged model, its animation mixer and the sticks in his hand.
//
// Every action stays playing; each frame the time and weight of each one is set from the
// game state and the mixer is updated by 0 (no fading by three.js). Weights are mixed in the
// order the actions were played, and three.js mixes in the rest pose when the weights on a
// bone add up to less than 1. So:
//  - idle, run, fall, bow and place_sticks have every bone: their weights add up to exactly 1.
//  - lean_L, lean_R and shake_off have only some bones. They go after those, each one with the
//    weight that gives it the wanted share of what is below it.
// Reads sim state only. Allocates nothing per frame.

import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  Matrix4,
  Quaternion,
  Vector3,
  type Object3D,
  type Mesh,
} from 'three';
import { START_SPEED } from '../sim/tuning';
import type { FrameState, SimEvent } from '../sim/types';
import {
  FALL_BLEND_S,
  FALL_SLIDE_M,
  FALL_SLIDE_S,
  HIT_IN_S,
  HIT_OUT_S,
  INVULNERABLE_FLASH_HZ,
  LEAN_IN_S,
  LEAN_OUT_S,
  OVERLAY_MAX_SHARE,
  PLACE_RELEASE_S,
  RUN_BLEND_S,
} from './config';
import { createSticks, stickShown } from './sticks';

const SOCKET = 'socket_hand_R';

const LEG_BONE = /^(upper_leg|lower_leg|foot)_[LR]$/;
const UPPER_BODY_BONE = /^(spine|chest|neck|head|upper_arm_[LR]|lower_arm_[LR]|hand_[LR])$/;

/** 0..1 with a soft start and end. */
function ease(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

function bone(track: { readonly name: string }): string {
  return track.name.slice(0, track.name.indexOf('.'));
}

/** A copy of `clip` with only the tracks `keep` accepts, given the name of the bone. */
function trimmed(clip: AnimationClip, keep: (bone: string, property: string) => boolean) {
  const tracks = clip.tracks.filter((track) =>
    keep(bone(track), track.name.slice(track.name.indexOf('.') + 1)),
  );
  return new AnimationClip(clip.name, clip.duration, tracks);
}

/** A lean or a shake: plays once from its start, with a share that fades in and out. */
interface Overlay {
  readonly action: AnimationAction;
  readonly duration: number;
  readonly fadeIn: number;
  readonly fadeOut: number;
  time: number;
  active: boolean;
}

export interface Player {
  /** Put this in the scene. Its origin is on the ground between the feet; it faces +Z. */
  readonly root: Object3D;
  /**
   * Where the sticks are in the hand when they let go (PLACE_RELEASE_S into place_sticks),
   * relative to `root`.
   */
  readonly release: { readonly position: Vector3; readonly quaternion: Quaternion };
  /** Call after every sim step, as events last one step. */
  handle(events: readonly SimEvent[]): void;
  /** Poses and places him while the run goes on or after a fall. `endingT` is seconds since the run ended. */
  update(state: FrameState, x: number, z: number, dt: number, endingT: number): void;
  /**
   * Poses him for the temple ending from three clips, in seconds. The weights must add up to 1.
   * Run repeats; bow and place_sticks stay on their last frame. Does not move `root`.
   */
  poseEnding(
    runTime: number,
    runWeight: number,
    bowTime: number,
    bowWeight: number,
    placeTime: number,
    placeWeight: number,
  ): void;
  /** Shows the sticks in the hand as they are with `count` left; 0 shows none. */
  showSticks(count: number): void;
  /** Back to the start: idle, all sticks, no pose or timer left over. */
  reset(): void;
}

/**
 * `model` is the loaded player (bones named as in the .glb), `clips` its animations and
 * `sticks` the loaded joss sticks.
 */
export function createPlayer(
  model: Object3D,
  clips: readonly AnimationClip[],
  sticks: Object3D,
): Player {
  const mixer = new AnimationMixer(model);
  const clip = (name: string): AnimationClip => {
    const found = clips.find((c) => c.name === name);
    if (!found) throw new Error(`Model has no clip ${name}`);
    return found;
  };
  const socket = model.getObjectByName(SOCKET);
  if (!socket) throw new Error(`Model has no ${SOCKET}`);

  // The order here is the order of mixing.
  const play = (source: AnimationClip) => {
    const action = mixer.clipAction(source);
    action.play();
    action.weight = 0;
    return action;
  };
  const idle = play(clip('idle'));
  const run = play(clip('run'));
  const fall = play(clip('fall'));
  const bow = play(clip('bow'));
  const place = play(clip('place_sticks'));
  const overlay = (source: AnimationClip, fadeIn: number, fadeOut: number): Overlay => ({
    action: play(source),
    duration: source.duration,
    fadeIn,
    fadeOut,
    time: 0,
    active: false,
  });
  // The legs go on running in a lean, and the hips go on bobbing.
  const lean = (name: string): Overlay =>
    overlay(
      trimmed(
        clip(name),
        (b, property) => !LEG_BONE.test(b) && !(b === 'hips' && property === 'position'),
      ),
      LEAN_IN_S,
      LEAN_OUT_S,
    );
  // Two of each direction: a second change can start while the first lean is still ending.
  const leansLeft = [lean('lean_L'), lean('lean_L')];
  const leansRight = [lean('lean_R'), lean('lean_R')];
  const shake = overlay(
    trimmed(clip('shake_off'), (b) => UPPER_BODY_BONE.test(b)),
    HIT_IN_S,
    HIT_OUT_S,
  );
  const overlays = [...leansLeft, ...leansRight, shake];

  model.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.frustumCulled = false; // the bounds are those of the bind pose
  });

  const inHand = createSticks(sticks);
  for (const stick of inHand) socket.add(stick);

  const release = { position: new Vector3(), quaternion: new Quaternion() };
  const runDuration = run.getClip().duration;
  const fallDuration = fall.getClip().duration;

  let idleT = 0;
  let runT = 0;
  let runShare = 0; // 0 idle .. 1 run, before easing
  let prevLane = -1;
  let nextLeft = 0;
  let nextRight = 0;
  let shownSticks = -1;

  function showSticks(count: number): void {
    if (count === shownSticks) return;
    shownSticks = count;
    for (let i = 0; i < inHand.length; i++) inHand[i]!.visible = stickShown(i, count);
  }

  /** Mixes the overlays over the full-bone actions, which must add up to 1. */
  function mix(fade: number): void {
    let total = 1;
    for (let i = 0; i < overlays.length; i++) {
      const o = overlays[i]!;
      let share = 0;
      if (o.active) {
        share = ease(o.time / o.fadeIn) * ease((o.duration - o.time) / o.fadeOut) * fade;
        share = Math.min(share, OVERLAY_MAX_SHARE);
      }
      o.action.time = o.time;
      // The share of what is below it, once it is mixed in.
      const weight = (share * total) / (1 - share);
      o.action.weight = weight;
      total += weight;
    }
    mixer.update(0);
  }

  function setFull(
    idleWeight: number,
    runWeight: number,
    fallWeight: number,
    bowWeight: number,
    placeWeight: number,
  ): void {
    idle.weight = idleWeight;
    run.weight = runWeight;
    fall.weight = fallWeight;
    bow.weight = bowWeight;
    place.weight = placeWeight;
  }

  function startOverlay(o: Overlay): void {
    o.time = 0;
    o.active = true;
  }

  // The hand's pose at the moment the sticks let go.
  const worldToRoot = new Matrix4();
  place.time = PLACE_RELEASE_S;
  setFull(0, 0, 0, 0, 1);
  mix(0);
  model.updateMatrixWorld(true);
  worldToRoot.copy(model.matrixWorld).invert().multiply(socket.matrixWorld);
  worldToRoot.decompose(release.position, release.quaternion, new Vector3());

  const player: Player = {
    root: model,
    release,
    handle(events) {
      for (let i = 0; i < events.length; i++) {
        const event = events[i]!;
        if (event.type === 'stick_snap' && event.sticksLeft > 0) startOverlay(shake);
      }
    },
    update(state, x, z, dt, endingT) {
      const { status, lane, sticks: left, invulnerableLeft } = state.player;
      if (prevLane >= 0 && lane !== prevLane) {
        // A lower lane number is screen left.
        if (lane < prevLane) startOverlay(leansLeft[nextLeft++ % 2]!);
        else startOverlay(leansRight[nextRight++ % 2]!);
      }
      prevLane = lane;

      for (let i = 0; i < overlays.length; i++) {
        const o = overlays[i]!;
        if (!o.active) continue;
        o.time += dt;
        if (o.time >= o.duration) o.active = false;
      }

      const target = state.time > 0 ? 1 : 0;
      runShare +=
        Math.sign(target - runShare) * Math.min(Math.abs(target - runShare), dt / RUN_BLEND_S);
      idleT = (idleT + dt) % idle.getClip().duration;
      runT = (runT + (dt * state.speed) / START_SPEED) % runDuration;

      const fallen = status === 'fallen';
      const fallShare = fallen ? ease(endingT / FALL_BLEND_S) : 0;
      const running = ease(runShare) * (1 - fallShare);
      idle.time = idleT;
      run.time = runT;
      fall.time = Math.min(Math.max(endingT, 0), fallDuration);
      setFull((1 - ease(runShare)) * (1 - fallShare), running, fallShare, 0, 0);
      mix(1 - fallShare);

      showSticks(left);
      model.visible =
        status !== 'invulnerable' ||
        Math.floor(invulnerableLeft * INVULNERABLE_FLASH_HZ * 2) % 2 === 1;
      // He falls forwards, into the obstacle: he is drawn back.
      const slide = fallen ? FALL_SLIDE_M * ease(endingT / FALL_SLIDE_S) : 0;
      model.position.set(x, 0, z - slide);
    },
    poseEnding(runTime, runWeight, bowTime, bowWeight, placeTime, placeWeight) {
      for (let i = 0; i < overlays.length; i++) overlays[i]!.active = false;
      run.time = runTime % runDuration;
      bow.time = Math.min(bowTime, bow.getClip().duration);
      place.time = Math.min(placeTime, place.getClip().duration);
      setFull(0, runWeight, 0, bowWeight, placeWeight);
      mix(0);
      model.visible = true;
    },
    showSticks,
    reset() {
      idleT = 0;
      runT = 0;
      runShare = 0;
      prevLane = -1;
      nextLeft = 0;
      nextRight = 0;
      for (let i = 0; i < overlays.length; i++) {
        overlays[i]!.active = false;
        overlays[i]!.time = 0;
      }
      showSticks(3);
      model.visible = true;
      setFull(1, 0, 0, 0, 0);
      idle.time = 0;
      mix(0);
    },
  };
  player.reset();
  return player;
}
