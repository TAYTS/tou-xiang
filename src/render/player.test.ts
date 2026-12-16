import { expect, test } from 'vitest';
import { START_SPEED } from '../sim/tuning';
import type { FrameState, SimEvent } from '../sim/types';
import { createPlayer } from './player';
import { createRig } from './testRig';

const DT = 1 / 60;

interface Setup {
  lane?: 0 | 1 | 2;
  sticks?: 0 | 1 | 2 | 3;
  status?: FrameState['player']['status'];
  time?: number;
}

function state({ lane = 1, sticks = 3, status = 'running', time = 1 }: Setup = {}): FrameState {
  return {
    time,
    distance: 0,
    prevDistance: 0,
    speed: START_SPEED,
    routeLength: 1000,
    player: { lane, fromLane: lane, laneT: 1, sticks, status, invulnerableLeft: 0 },
    obstacles: [],
  };
}

function setup() {
  const rig = createRig();
  const player = createPlayer(rig.model, rig.clips, rig.sticks);
  /** Runs `seconds` of frames with the same state. */
  const run = (s: FrameState, seconds: number, endingT = 0) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) player.update(s, 0, 0, DT, endingT + t);
  };
  return { rig, player, run };
}

const snap = (sticksLeft: 1 | 2): SimEvent => ({
  type: 'stick_snap',
  sticksLeft,
  by: 'stall',
  obstacleId: 1,
});

test('idle before the run starts, then changes to running', () => {
  const { rig, run } = setup();
  run(state({ time: 0 }), 1);
  expect(rig.at('head').x).toBeCloseTo(2); // idle
  run(state(), 0.1);
  expect(rig.at('head').x).toBeGreaterThan(0.1); // part way
  expect(rig.at('head').x).toBeLessThan(1.9);
  run(state(), 0.3);
  expect(rig.at('head').x).toBeCloseTo(0);
});

test('a lane change leans towards it: lean_L to screen left, lean_R to the right', () => {
  for (const [from, to, sign] of [
    [1, 0, 1],
    [1, 2, -1],
  ] as const) {
    const { rig, player, run } = setup();
    run(state({ lane: from }), 0.5);
    expect(rig.at('chest').x).toBeCloseTo(0);
    player.update(state({ lane: to }), 0, 0, DT, 0);
    run(state({ lane: to }), 0.2);
    expect(rig.at('chest').x * sign).toBeGreaterThan(0.9);
    // The legs keep running, and the hips are not lifted.
    expect(rig.at('upper_leg_L').x).toBeCloseTo(3);
    expect(rig.at('hips').y).toBeCloseTo(0);
    run(state({ lane: to }), 0.5);
    expect(rig.at('chest').x).toBeCloseTo(0);
  }
});

test('a second change straight after the first does not jerk', () => {
  for (const lanes of [
    [2, 1, 0], // left twice
    [1, 0, 1], // left, then right
    [0, 1, 2], // right twice
  ] as const) {
    const { rig, player, run } = setup();
    run(state({ lane: lanes[0] }), 0.5);
    let last = rig.at('chest').x;
    let biggest = 0;
    for (let i = 1; i < lanes.length; i++) {
      for (let t = 0; t < 0.2; t += DT) {
        player.update(state({ lane: lanes[i] }), 0, 0, DT, 0);
        biggest = Math.max(biggest, Math.abs(rig.at('chest').x - last));
        last = rig.at('chest').x;
      }
    }
    run(state({ lane: lanes[2] }), 0.6);
    expect(biggest).toBeLessThan(0.3); // a steady swing from 1 to -1 in 0.2 s is 0.17 a frame
  }
});

test('a hit shakes the upper body once, and the legs keep running', () => {
  const { rig, player, run } = setup();
  run(state(), 0.5);
  player.handle([snap(2)]);
  run(state({ sticks: 2, status: 'invulnerable' }), 0.5);
  expect(rig.at('spine').x).toBeGreaterThan(4);
  expect(rig.at('upper_leg_L').x).toBeCloseTo(3);
  expect(rig.at('hips').y).toBeCloseTo(0);
  run(state({ sticks: 2, status: 'invulnerable' }), 1);
  expect(rig.at('spine').x).toBeCloseTo(0); // once
});

test('losing the last stick is a fall, not a shake', () => {
  const { rig, player, run } = setup();
  run(state(), 0.5);
  player.handle([{ type: 'stick_snap', sticksLeft: 0, by: 'stall', obstacleId: 1 }]);
  run(state({ sticks: 0, status: 'fallen' }), 0.5, 0);
  expect(rig.at('spine').x).toBeCloseTo(0);
});

test('the fall fades in, stays on its last frame, and is drawn back from the obstacle', () => {
  const { rig, player, run } = setup();
  run(state(), 0.5);
  const fallen = state({ sticks: 0, status: 'fallen' });
  player.update(fallen, 2, 10, DT, 0);
  expect(rig.at('hips').y).toBeCloseTo(0);
  expect(player.root.position.z).toBeCloseTo(10);
  for (const t of [0.5, 3]) {
    player.update(fallen, 2, 10, DT, t);
    expect(rig.at('hips').y).toBeCloseTo(-1);
    expect(player.root.position.x).toBe(2);
    expect(player.root.position.z).toBeCloseTo(10 - 1.2);
  }
});

test('after a retry nothing is left over', () => {
  const { rig, player, run } = setup();
  run(state(), 0.5);
  player.handle([snap(1)]);
  player.update(state({ lane: 0, sticks: 1, status: 'invulnerable' }), 0, 0, DT, 0);
  run(state({ lane: 0, sticks: 1, status: 'invulnerable' }), 0.1);
  player.update(state({ sticks: 0, status: 'fallen' }), 0, 5, DT, 1);
  expect(rig.at('hips').y).toBeCloseTo(-1);
  player.showSticks(0);

  player.reset();
  const fresh = state({ time: 0 });
  player.update(fresh, 0, 0, 0, 0);
  expect(rig.at('chest').x).toBeCloseTo(0);
  expect(rig.at('spine').x).toBeCloseTo(0);
  expect(rig.at('hips').y).toBeCloseTo(0);
  expect(rig.at('head').x).toBeCloseTo(2); // idle again
  expect(player.root.position.z).toBe(0);
  expect(player.root.visible).toBe(true);
  expect(rig.at('socket_hand_R').lengthSq()).toBe(0);
  const shown = (
    rig.model.getObjectByName('socket_hand_R')!.children as { visible: boolean }[]
  ).map((stick) => stick.visible);
  expect(shown).toEqual([true, true, true]);
  // A lane change that had begun does not carry over either.
  run(fresh, 0.3);
  expect(rig.at('chest').x).toBeCloseTo(0);
});

test('1, 2 and 3 sticks show the right sticks in the hand', () => {
  const { rig, player, run } = setup();
  const socket = rig.model.getObjectByName('socket_hand_R')!;
  const names = () => socket.children.filter((stick) => stick.visible).map((stick) => stick.name);
  for (const [left, expected] of [
    [3, ['stick_1', 'stick_2', 'stick_3']],
    [2, ['stick_1', 'stick_2']],
    [1, ['stick_2']],
  ] as const) {
    run(state({ sticks: left }), DT);
    expect(names()).toEqual(expected);
  }
  expect(socket.children).toHaveLength(3);
  player.showSticks(0);
  expect(names()).toEqual([]);
});
