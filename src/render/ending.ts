// The arrival ending: walk through the gate, 三拜, place the sticks, smoke. Drawing
// only. Every pose is a function of the time since arrival, so there is nothing to
// reset between runs.

import { Quaternion, Vector3, type PerspectiveCamera } from 'three';
import {
  BOW_GAP,
  BOW_S,
  CENSER_Z,
  ENDING_CAMERA_BACK,
  ENDING_CAMERA_X,
  ENDING_CAMERA_Y,
  ENDING_LOOK_BACK,
  ENDING_GATE_CLEAR,
  ENDING_LOOK_HEIGHT,
  ENDING_SIDE_S,
  GATE_BACK_Z,
  PLACE_AT_S,
  PLACE_RELEASE_S,
  PLACE_S,
  SAND_Y,
  STICK_ARC,
  STICK_FOOT,
  STICK_SINK,
  STICK_SPACING,
  WALK_BLEND_S,
  WALK_CLIP_RATE,
  WALK_S,
} from './config';
import type { Player } from './player';
import { stickShown } from './sticks';
import type { Temple } from './temple';

/** 0..1 with a soft start and end. */
function ease(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/** The time `u` (0..1) at which `ease(u)` is `s`. */
function easeInverse(s: number): number {
  return 0.5 - Math.sin(Math.asin(1 - 2 * Math.min(1, Math.max(0, s))) / 3);
}

const UPRIGHT = new Quaternion();

interface Ending {
  /**
   * Call after the chase camera and the actors have been placed, only once arrived.
   * `x`, `z` are where the runner stopped; `look` is the chase camera's target.
   */
  apply(
    t: number,
    sticksLeft: number,
    x: number,
    z: number,
    templeZ: number,
    player: Player,
    camera: PerspectiveCamera,
    look: Vector3,
  ): void;
}

export function createEnding(temple: Temple): Ending {
  const target = new Vector3();
  const start = new Vector3();

  return {
    apply(t, sticksLeft, x, z, templeZ, player, camera, look) {
      const censerZ = templeZ + CENSER_Z;
      const standZ = censerZ - BOW_GAP;

      // Walk to the spot in front of the censer, and settle into the first pose of the bow.
      const walked = ease(t / WALK_S);
      player.root.position.set(x * (1 - walked), 0, z + (standZ - z) * walked);
      // Run at a walking pace, then three bows, then place the sticks, then stand with empty hands.
      const toBow = ease((t - (WALK_S - WALK_BLEND_S)) / WALK_BLEND_S);
      const bowing = t >= WALK_S && t < PLACE_AT_S;
      const placing = t >= PLACE_AT_S;
      const bowTime = bowing ? (t - WALK_S) % BOW_S : 0;
      player.poseEnding(
        t * WALK_CLIP_RATE,
        placing || bowing ? 0 : 1 - toBow,
        bowTime,
        placing ? 0 : bowing ? 1 : toBow,
        Math.max(0, t - PLACE_AT_S),
        placing ? 1 : 0,
      );

      // The sticks are in the hand until they are let go, then fly into the censer.
      const releaseAt = PLACE_AT_S + PLACE_RELEASE_S;
      const released = t >= releaseAt;
      player.showSticks(released ? 0 : sticksLeft);
      const flown = ease((t - releaseAt) / (PLACE_S - PLACE_RELEASE_S));
      start.copy(player.release.position);
      start.z += standZ - templeZ;
      let rank = 0;
      for (let i = 0; i < temple.sticks.length; i++) {
        const stick = temple.sticks[i]!;
        stick.visible = released && stickShown(i, sticksLeft);
        if (!stick.visible) continue;
        const offset = (rank++ - (sticksLeft - 1) / 2) * STICK_SPACING;
        const targetY = SAND_Y - STICK_SINK + STICK_FOOT;
        stick.position.set(
          start.x * (1 - flown),
          start.y + (targetY - start.y) * flown + Math.sin(flown * Math.PI) * STICK_ARC,
          start.z + (CENSER_Z + offset - start.z) * flown,
        );
        stick.quaternion.copy(player.release.quaternion).slerp(UPRIGHT, flown);
      }

      // Camera: from the chase view round to a three-quarter view of the censer. It goes
      // straight through the gate, and only once it is past the back of the gate does it
      // move sideways to its place, so it never goes through a pillar or a door.
      const s = ease(t / WALK_S);
      const from = camera.position;
      const endZ = censerZ - ENDING_CAMERA_BACK;
      const clearZ = templeZ + GATE_BACK_Z + ENDING_GATE_CLEAR;
      const clearAt = WALK_S * easeInverse((clearZ - from.z) / (endZ - from.z));
      const side = ease((t - clearAt) / ENDING_SIDE_S);
      from.set(
        from.x + (ENDING_CAMERA_X - from.x) * side,
        from.y + (ENDING_CAMERA_Y - from.y) * s,
        from.z + (endZ - from.z) * s,
      );
      camera.lookAt(
        target.set(0, ENDING_LOOK_HEIGHT, censerZ - ENDING_LOOK_BACK).lerp(look, 1 - s),
      );
    },
  };
}
