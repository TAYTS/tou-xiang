// The arrival ending: walk through the gate, 三拜, place the sticks, smoke. Drawing
// only. Every pose is a function of the time since arrival, so there is nothing to
// reset between runs.

import { Vector3, type Object3D, type PerspectiveCamera } from 'three';
import {
  BOW_ANGLE,
  BOW_COUNT,
  BOW_GAP,
  BOW_S,
  CENSER_Z,
  ENDING_CAMERA_BACK,
  ENDING_CAMERA_X,
  ENDING_CAMERA_Y,
  ENDING_LOOK_BACK,
  ENDING_LOOK_HEIGHT,
  HAND_HEIGHT,
  HAND_REACH,
  HAND_SPREAD,
  PLACE_AT_S,
  PLACE_S,
  SAND_Y,
  STICK_ARC,
  STICK_GRIP,
  STICK_SINK,
  STICK_SPACING,
  WALK_BOB,
  WALK_S,
  WALK_STEPS_PER_S,
} from './config';
import type { Temple } from './temple';

/** 0..1 with a soft start and end. */
function ease(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/** Forward tilt at time `t`: three bows after the walk, otherwise upright. */
function bowAngle(t: number): number {
  const bows = (t - WALK_S) / BOW_S;
  if (bows <= 0 || bows >= BOW_COUNT) return 0;
  const s = Math.sin((bows % 1) * Math.PI);
  return BOW_ANGLE * s * s;
}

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
    player: Object3D,
    camera: PerspectiveCamera,
    look: Vector3,
  ): void;
}

export function createEnding(temple: Temple, playerHeight: number): Ending {
  const target = new Vector3();

  return {
    apply(t, sticksLeft, x, z, templeZ, player, camera, look) {
      const censerZ = templeZ + CENSER_Z;

      // Walk to the spot in front of the censer.
      const walked = ease(t / WALK_S);
      const px = x * (1 - walked);
      const pz = z + (censerZ - BOW_GAP - z) * walked;
      const bob = t < WALK_S ? Math.abs(Math.sin(t * Math.PI * WALK_STEPS_PER_S)) * WALK_BOB : 0;
      // Bow about the feet, not the middle of the capsule.
      const angle = bowAngle(t);
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      player.rotation.x = angle;
      player.position.set(px, (playerHeight / 2) * cos + bob, pz + (playerHeight / 2) * sin);

      // The sticks are held out in front, then go into the censer.
      const placed = ease((t - PLACE_AT_S) / PLACE_S);
      for (let i = 0; i < temple.sticks.length; i++) {
        const stick = temple.sticks[i]!;
        stick.visible = i < sticksLeft;
        const offset = (i - (sticksLeft - 1) / 2) * STICK_SPACING;
        const handY = HAND_HEIGHT * cos - HAND_REACH * sin + bob - STICK_GRIP;
        const handZ = pz + HAND_HEIGHT * sin + HAND_REACH * cos;
        const handX = px + offset * HAND_SPREAD;
        stick.position.set(
          handX * (1 - placed),
          handY + (SAND_Y - STICK_SINK - handY) * placed + Math.sin(placed * Math.PI) * STICK_ARC,
          handZ + (censerZ + offset - handZ) * placed - templeZ,
        );
        stick.rotation.x = angle * (1 - placed);
      }

      // Camera: from the chase view round to a three-quarter view of the censer.
      // Sideways lags behind forwards, so it passes through the gate, not a pillar.
      const s = ease(t / WALK_S);
      const from = camera.position;
      from.set(
        from.x + (ENDING_CAMERA_X - from.x) * s * s,
        from.y + (ENDING_CAMERA_Y - from.y) * s,
        from.z + (censerZ - ENDING_CAMERA_BACK - from.z) * s,
      );
      camera.lookAt(
        target.set(0, ENDING_LOOK_HEIGHT, censerZ - ENDING_LOOK_BACK).lerp(look, 1 - s),
      );
    },
  };
}
