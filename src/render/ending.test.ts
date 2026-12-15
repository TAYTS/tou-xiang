import { Box3, Mesh, Object3D, PerspectiveCamera, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { generateRoute } from '../sim/track';
import {
  BOW_ANGLE,
  BOW_S,
  CENSER_Z,
  ENDING_S,
  SAND_Y,
  SHAKE_S,
  SMOKE_AT_S,
  WALK_S,
} from './config';
import { createEnding } from './ending';
import { createTemple } from './temple';

test('三拜: exactly three forward bows, upright before and after', () => {
  const ending = createEnding(createTemple(), 1.1);
  const player = new Object3D();
  const camera = new PerspectiveCamera();
  const look = new Vector3();
  /** The player's forward tilt `t` seconds after arriving. */
  const bowAngle = (t: number) => {
    ending.apply(t, 3, 0, 1280, 1280, player, camera, look);
    return player.rotation.x;
  };
  let bows = 0;
  let down = false;
  for (let t = 0; t < ENDING_S; t += 1 / 120) {
    const angle = bowAngle(t);
    expect(angle).toBeGreaterThanOrEqual(0);
    if (!down && angle > BOW_ANGLE / 2) bows++;
    down = angle > BOW_ANGLE / 2;
  }
  expect(bows).toBe(3);
  expect(bowAngle(WALK_S)).toBe(0);
  expect(bowAngle(WALK_S + 3 * BOW_S)).toBeCloseTo(0);
});

test('the ending and the 签筒 take about 5-7 s, with smoke before the end', () => {
  expect(SMOKE_AT_S).toBeLessThan(ENDING_S - 0.5);
  expect(ENDING_S + SHAKE_S).toBeGreaterThanOrEqual(5);
  expect(ENDING_S + SHAKE_S).toBeLessThanOrEqual(7);
});

test('no part of the temple is on the street before the end of the route', () => {
  const { group } = createTemple();
  group.updateMatrixWorld(true);
  const bounds = new Box3();
  group.traverseVisible((object) => {
    if (object instanceof Mesh) bounds.expandByObject(object);
  });
  expect(bounds.min.z).toBeGreaterThanOrEqual(0);
});

test('no hazards in the last 40 m before the temple', () => {
  for (let seed = 0; seed < 200; seed++) {
    const { placements, length } = generateRoute(seed);
    expect(placements.at(-1)!.distance).toBeLessThan(length - 40);
  }
});

test('as many sticks as are left end up standing in the censer', () => {
  const temple = createTemple();
  const ending = createEnding(temple, 1.1);
  const player = new Object3D();
  const camera = new PerspectiveCamera();
  for (const left of [3, 1, 2]) {
    ending.apply(ENDING_S, left, 1.4, 1280, 1280, player, camera, new Vector3());
    const shown = temple.sticks.filter((stick) => stick.visible);
    expect(shown).toHaveLength(left);
    for (const stick of shown) {
      expect(stick.position.x).toBeCloseTo(0);
      expect(stick.position.y).toBeCloseTo(SAND_Y - 0.06);
      expect(Math.abs(stick.position.z - CENSER_Z)).toBeLessThan(0.5); // inside the bowl
    }
    expect(player.rotation.x).toBe(0);
  }
});
