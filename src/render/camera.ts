import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import {
  CAMERA_BACK,
  CAMERA_FOLLOW_RATE,
  CAMERA_FOLLOW_X,
  CAMERA_HEIGHT,
  CAMERA_HFOV,
  CAMERA_LOOK_AHEAD,
  CAMERA_LOOK_HEIGHT,
  CAMERA_MAX_VFOV,
  CAMERA_MIN_VFOV,
  FOG_FAR,
} from './config';

interface ChaseCamera {
  readonly camera: PerspectiveCamera;
  /** The point the camera looked at in the last update. */
  readonly look: Vector3;
  resize(aspect: number): void;
  /** `z` is the player's distance along the street; `dt` is the frame time in seconds. */
  update(playerX: number, z: number, dt: number): void;
  reset(): void;
}

export function createChaseCamera(): ChaseCamera {
  const camera = new PerspectiveCamera(70, 1, 0.3, FOG_FAR + 20);
  const look = new Vector3();
  let x = 0;

  return {
    camera,
    look,
    resize(aspect) {
      const halfH = Math.tan(MathUtils.degToRad(CAMERA_HFOV / 2));
      const vfov = 2 * MathUtils.radToDeg(Math.atan(halfH / aspect));
      camera.fov = MathUtils.clamp(vfov, CAMERA_MIN_VFOV, CAMERA_MAX_VFOV);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    },
    update(playerX, z, dt) {
      x += (playerX * CAMERA_FOLLOW_X - x) * (1 - Math.exp(-CAMERA_FOLLOW_RATE * dt));
      camera.position.set(x, CAMERA_HEIGHT, z - CAMERA_BACK);
      camera.lookAt(look.set(x, CAMERA_LOOK_HEIGHT, z + CAMERA_LOOK_AHEAD));
    },
    reset() {
      x = 0;
    },
  };
}
