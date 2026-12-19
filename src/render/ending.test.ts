import { Box3, Mesh, PerspectiveCamera, Sprite, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { generateRoute } from '../sim/track';
import {
  BOW_COUNT,
  BOW_GAP,
  BOW_S,
  CAMERA_BACK,
  CAMERA_HEIGHT,
  CENSER_Z,
  ENDING_S,
  GATE_BACK_Z,
  GATE_OPENING,
  GATE_Z,
  PLACE_AT_S,
  PLACE_RELEASE_S,
  SAND_Y,
  SHAKE_S,
  SMOKE_AT_S,
  STICK_FOOT,
  STICK_SINK,
  STICK_TIP,
  WALK_S,
} from './config';
import { createEnding } from './ending';
import { createPlayer } from './player';
import { createTemple } from './temple';
import { createRig, createTempleModels } from './testRig';

const TEMPLE_Z = 1280;

function setup() {
  const rig = createRig();
  const temple = createTemple(rig.sticks, createTempleModels(SAND_Y));
  const player = createPlayer(rig.model, rig.clips, rig.sticks);
  const ending = createEnding(temple);
  const camera = new PerspectiveCamera();
  const look = new Vector3();
  const apply = (t: number, left: number, x = 0) =>
    ending.apply(t, left, x, TEMPLE_Z, TEMPLE_Z, player, camera, look);
  return { rig, temple, player, apply, ending, camera, look };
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
  const { group } = createTemple(createRig().sticks, createTempleModels(SAND_Y));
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

test('the censer stands at CENSER_Z with its sand top at SAND_Y, the gate at the end of the route', () => {
  const models = createTempleModels(SAND_Y);
  const { group } = createTemple(createRig().sticks, models);
  group.position.z = TEMPLE_Z;
  group.updateMatrixWorld(true);
  const censer = new Box3().setFromObject(models.censer.scene);
  expect((censer.min.x + censer.max.x) / 2).toBeCloseTo(0);
  expect((censer.min.z + censer.max.z) / 2).toBeCloseTo(TEMPLE_Z + CENSER_Z);
  expect(censer.max.y).toBeCloseTo(SAND_Y);
  const gate = new Box3().setFromObject(models.gate.scene);
  expect(gate.min.z).toBeGreaterThanOrEqual(TEMPLE_Z);
});

test('the gate lanterns glow on a material of their own; the gate keeps its material', () => {
  const models = createTempleModels(SAND_Y);
  const gateMaterial = (models.gate.scene.getObjectByName('temple_gate') as Mesh).material;
  const before = models.lanterns.material;
  createTemple(createRig().sticks, models);
  expect(models.lanterns.material).not.toBe(before);
  expect(
    (models.lanterns.material as { emissiveIntensity: number }).emissiveIntensity,
  ).toBeGreaterThan(1);
  expect((models.gate.scene.getObjectByName('temple_gate') as Mesh).material).toBe(gateMaterial);
});

test('the sticks are planted in the sand, inside the 1.04 m opening of the censer', () => {
  for (const left of [1, 2, 3]) {
    const { temple, apply } = setup();
    apply(ENDING_S, left);
    for (const stick of temple.sticks.filter((s) => s.visible)) {
      // The foot, not the grip, is what stands in the sand.
      expect(stick.position.y - STICK_FOOT).toBeCloseTo(SAND_Y - STICK_SINK);
      expect(Math.hypot(stick.position.x, stick.position.z - CENSER_Z)).toBeLessThan(0.52 - 0.05);
    }
  }
});

test('the smoke rises from the tips of the planted sticks, and is gone again for the next run', () => {
  const { temple, apply } = setup();
  apply(ENDING_S, 2);
  const standing = temple.sticks.filter((s) => s.visible);
  expect(standing).toHaveLength(2);
  temple.updateSmoke(SMOKE_AT_S + 0.01);
  const puffs = temple.group.children.filter((c): c is Sprite => c instanceof Sprite);
  const shown = puffs.filter((p) => p.visible);
  expect(shown.length).toBeGreaterThan(0);
  const tips = standing.map(
    (s) => new Vector3(s.position.x, s.position.y + STICK_TIP, s.position.z),
  );
  for (const puff of shown) {
    expect(tips.some((tip) => puff.position.distanceTo(tip) < 0.05)).toBe(true);
  }
  const children = [...temple.group.children];
  temple.updateSmoke(-1);
  expect(puffs.filter((p) => p.visible)).toHaveLength(0);
  expect(temple.group.children).toEqual(children);
});

test('he and the camera go through the gate opening with room to spare', () => {
  const room = 0.35;
  for (const x of [-1.4, 0, 1.4]) {
    const { player, camera, apply } = setup();
    for (let t = 0; t <= ENDING_S; t += 1 / 120) {
      // The chase camera sets this before every call.
      camera.position.set(x * 0.6, CAMERA_HEIGHT, TEMPLE_Z - CAMERA_BACK);
      apply(t, 3, x);
      const gateZ = (z: number) => z > TEMPLE_Z + GATE_Z - 2.1 && z < TEMPLE_Z + GATE_BACK_Z;
      if (gateZ(camera.position.z)) {
        expect(Math.abs(camera.position.x)).toBeLessThan(GATE_OPENING / 2 - room);
      }
      if (gateZ(player.root.position.z)) {
        expect(Math.abs(player.root.position.x)).toBeLessThan(GATE_OPENING / 2 - room);
      }
    }
    // It ends where the view of the censer was designed.
    expect(camera.position.x).toBeCloseTo(3.2);
    expect(camera.position.z).toBeCloseTo(TEMPLE_Z + CENSER_Z - 2.8);
  }
});
