import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { createObstacles } from '../sim/obstacles';
import { START_SPEED, TOP_SPEED } from '../sim/tuning';
import type { FrameState, SimEvent } from '../sim/types';
import { createChaseCamera } from './camera';
import { laneX } from './config';
import { createFx } from './fx';

const AT = 60;
const FRAME_S = 1 / 60;

/** Passes one firecracker and returns how long its smoke is in the camera's view. */
function smokeOnScreen(speed: number, aspect: number) {
  const obstacles = createObstacles([
    { distance: AT, placement: { kind: 'firecracker', at: 0, lanes: [0, 1], warnS: 0.8 } },
  ]);
  const fx = createFx();
  const smoke = fx.group.getObjectByName('smoke') as InstancedMesh;
  const chase = createChaseCamera();
  chase.resize(aspect);
  const matrix = new Matrix4();
  const point = new Vector3();
  let seconds = 0;
  let atArrival = false;
  for (let z = 0; z < AT + 20; z += speed * FRAME_S) {
    const events: SimEvent[] = [];
    obstacles.update(z, speed, FRAME_S, events);
    fx.handle(events, obstacles.live);
    fx.update({ obstacles: obstacles.live } as unknown as FrameState, FRAME_S);
    chase.update(laneX(2), z, FRAME_S); // passing in the open lane
    chase.camera.updateMatrixWorld();
    let visible = false;
    for (let i = 0; i < smoke.count; i++) {
      smoke.getMatrixAt(i, matrix);
      point.setFromMatrixPosition(matrix).project(chase.camera);
      if (Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1 && point.z < 1) visible = true;
    }
    if (visible) seconds += FRAME_S;
    if (visible && Math.abs(AT - z) <= speed * FRAME_S) atArrival = true;
  }
  return { seconds, atArrival };
}

test.each([
  ['a phone', 390 / 844],
  ['a desktop', 16 / 9],
])('firecracker smoke is on screen for 0.3 s or more while passing, on %s', (_, aspect) => {
  for (const speed of [START_SPEED, TOP_SPEED]) {
    const { seconds, atArrival } = smokeOnScreen(speed, aspect);
    expect(seconds, `${speed} m/s`).toBeGreaterThanOrEqual(0.3);
    expect(atArrival, `${speed} m/s`).toBe(true);
  }
});

test('the blast stays over its own lanes', () => {
  const obstacles = createObstacles([
    { distance: AT, placement: { kind: 'firecracker', at: 0, lanes: [0, 1], warnS: 0.8 } },
  ]);
  const fx = createFx();
  const matrix = new Matrix4();
  const point = new Vector3();
  // Lane 2 is open; this is its border with lane 1.
  const border = (laneX(1) + laneX(2)) / 2;
  let nearest = Infinity;
  for (let z = 0; z < AT + 20; z += TOP_SPEED * FRAME_S) {
    const events: SimEvent[] = [];
    obstacles.update(z, TOP_SPEED, FRAME_S, events);
    fx.handle(events, obstacles.live);
    fx.update({ obstacles: obstacles.live } as unknown as FrameState, FRAME_S);
    for (const mesh of fx.group.children as InstancedMesh[]) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        nearest = Math.min(nearest, point.setFromMatrixPosition(matrix).x);
      }
    }
  }
  // Centres of the pieces, with a little slack for those landing on the border.
  expect(nearest).toBeGreaterThan(border - 0.1);
});
