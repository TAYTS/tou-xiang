/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

/** The JSON part of a .glb file. GLTFLoader cannot decode its textures in Node. */
function readGlb(name: string) {
  const bytes = readFileSync(new URL(`../../public/assets/characters/${name}`, import.meta.url));
  const length = bytes.readUInt32LE(12);
  return JSON.parse(bytes.subarray(20, 20 + length).toString('utf8')) as {
    nodes: { name: string }[];
    animations: { name: string }[];
    materials: { name: string }[];
  };
}

test('player.glb has every clip, node and bone the code uses', () => {
  const { nodes, animations } = readGlb('player.glb');
  const clips = animations.map((a) => a.name);
  for (const name of [
    'idle',
    'run',
    'lean_L',
    'lean_R',
    'shake_off',
    'fall',
    'bow',
    'place_sticks',
  ]) {
    expect(clips).toContain(name);
  }
  const names = nodes.map((n) => n.name);
  for (const bone of [
    'root',
    'hips',
    'spine',
    'chest',
    'neck',
    'head',
    ...['upper_arm', 'lower_arm', 'hand', 'upper_leg', 'lower_leg', 'foot'].flatMap((b) => [
      `${b}_L`,
      `${b}_R`,
    ]),
    'socket_hand_R',
    'player_mesh',
  ]) {
    expect(names).toContain(bone);
  }
});

test('joss_sticks.glb has the three sticks and the ember material the tips use', () => {
  const { nodes, materials } = readGlb('joss_sticks.glb');
  expect(nodes.map((n) => n.name)).toEqual(
    expect.arrayContaining(['stick_1', 'stick_2', 'stick_3']),
  );
  expect(materials.map((m) => m.name)).toContain('ember');
});
