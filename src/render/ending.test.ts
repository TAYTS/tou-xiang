import { Box3, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { generateRoute } from '../sim/track';
import {
  BOW_COUNT,
  BOW_GAP,
  BOW_S,
  CENSER_Z,
  ENDING_S,
  PLACE_AT_S,
  PLACE_RELEASE_S,
  SAND_Y,
  SHAKE_S,
  SMOKE_AT_S,
  STICK_FOOT,
  STICK_SINK,
  WALK_S,
} from './config';
import { createEnding } from './ending';
import { createPlayer } from './player';
import { createTemple } from './temple';
import { createRig } from './testRig';

const TEMPLE_Z = 1280;

function setup() {
  const rig = createRig();
  const temple = createTemple(rig.sticks);
  const player = createPlayer(rig.model, rig.clips, rig.sticks);
  const ending = createEnding(temple);
  const camera = new PerspectiveCamera();
  const look = new Vector3();
  const apply = (t: number, left: number, x = 0) =>
    ending.apply(t, left, x, TEMPLE_Z, TEMPLE_Z, player, camera, look);
  return { rig, temple, player, apply };
}

test('三拜: exactly three bows, upright before and after', () => {
  const { rig, apply } = setup();
  // The stand-in bow clip lifts `neck.y` from 0 to 1 and back: one lift is one bow.
  let bows = 0;
  let down = false;
  for (let t = 0; t < ENDING_S; t += 1 / 120) {
    apply(t, 3);
    const y = rig.at('neck').y;
    expect(y).toBeGreaterThanOrEqual(-1e-6);
    if (!down && y > 0.5) bows++;
    down = y > 0.5;
  }
  expect(bows).toBe(BOW_COUNT);
  expect(BOW_COUNT).toBe(3);
  apply(WALK_S, 3);
  expect(rig.at('neck').y).toBeCloseTo(0);
  apply(WALK_S + BOW_COUNT * BOW_S, 3);
  expect(rig.at('neck').y).toBeCloseTo(0);
  // Each bow takes exactly BOW_S: the middle of the first and the last are BOW_S * 2 apart.
  apply(WALK_S + BOW_S / 2, 3);
  expect(rig.at('neck').y).toBeCloseTo(1);
  apply(WALK_S + BOW_S * 2.5, 3);
  expect(rig.at('neck').y).toBeCloseTo(1);
});

test('he walks to the spot in front of the censer and stands there when it is over', () => {
  const { player, apply } = setup();
  apply(0, 3, 1.4);
  expect(player.root.position.x).toBeCloseTo(1.4);
  expect(player.root.position.z).toBeCloseTo(TEMPLE_Z);
  apply(ENDING_S, 3, 1.4);
  expect(player.root.position.x).toBeCloseTo(0);
  expect(player.root.position.z).toBeCloseTo(TEMPLE_Z + CENSER_Z - BOW_GAP);
});

test('the ending and the 签筒 take about 5-7 s, with smoke before the end', () => {
  expect(SMOKE_AT_S).toBeLessThan(ENDING_S - 0.5);
  expect(ENDING_S + SHAKE_S).toBeGreaterThanOrEqual(5);
  expect(ENDING_S + SHAKE_S).toBeLessThanOrEqual(7);
});

test('no part of the temple is on the street before the end of the route', () => {
  const { group } = createTemple(createRig().sticks);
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

test('the sticks are in the hand, leave it during the placing and end up in the censer', () => {
  for (const left of [3, 1, 2]) {
    const { rig, temple, apply } = setup();
    const inHand = () =>
      rig.model.getObjectByName('socket_hand_R')!.children.filter((stick) => stick.visible);
    apply(PLACE_AT_S, left);
    expect(inHand()).toHaveLength(left);
    expect(temple.sticks.filter((stick) => stick.visible)).toHaveLength(0);

    apply(ENDING_S, left);
    expect(inHand()).toHaveLength(0);
    const shown = temple.sticks.filter((stick) => stick.visible);
    expect(shown).toHaveLength(left);
    for (const stick of shown) {
      expect(stick.position.x).toBeCloseTo(0);
      // Feet STICK_SINK deep: the origin is the grip, STICK_FOOT above the foot.
      expect(stick.position.y).toBeCloseTo(SAND_Y - STICK_SINK + STICK_FOOT);
      expect(Math.abs(stick.position.z - CENSER_Z)).toBeLessThan(0.5); // inside the bowl
      expect(stick.quaternion.angleTo(new PerspectiveCamera().quaternion)).toBeCloseTo(0);
    }
    expect(rig.model.visible).toBe(true);
  }
});

test('the sticks start flying from where the hand holds them', () => {
  const { rig, temple, player, apply } = setup();
  const releaseAt = PLACE_AT_S + PLACE_RELEASE_S;
  apply(releaseAt - 1 / 120, 3);
  const hand = rig.model.getObjectByName('socket_hand_R')!;
  hand.updateMatrixWorld(true);
  const held = hand.getWorldPosition(new Vector3());
  expect(held.z).toBeCloseTo(player.root.position.z + player.release.position.z);
  apply(releaseAt, 3);
  for (const stick of temple.sticks) {
    expect(stick.visible).toBe(true);
    expect(stick.position.x).toBeCloseTo(held.x, 1);
    expect(stick.position.y).toBeCloseTo(held.y, 1);
    expect(stick.position.z + TEMPLE_Z).toBeCloseTo(held.z, 1);
  }
});
