import { Vector3, type Object3D } from 'three';
import { expect, test } from 'vitest';
import { generateRoute } from '../sim/track';
import { LION_BEAT_S, LIVE_BEHIND_M } from '../sim/tuning';
import type { Lane, ObstacleView, SimEvent } from '../sim/types';
import { CROWD_DRAW_AHEAD_M, laneX, LION_POOL, STREET_FACING_YAW } from './config';
import { createLions } from './lions';
import { createLionModel } from './testRig';

const CLIP = { idle: 1, step_L: 2, step_R: 3, head_shake: 4 } as const;
const LEFT: readonly Lane[] = [0, 1];
const RIGHT: readonly Lane[] = [1, 2];

function lion(
  id: number,
  lanes: readonly Lane[],
  phase: ObstacleView['phase'] = 'sway',
  distance = 20,
): ObstacleView {
  return { id, kind: 'lion', variant: null, lanes, distance, phase, phaseT: 0, toLane: null };
}

function stepEvent(id: number, step: 'left' | 'right' | 'shake', lanes = LEFT): SimEvent {
  return { type: 'lion_step', obstacleId: id, lanes, step };
}

function setup() {
  const lions = createLions(createLionModel());
  const shownRoots = () => lions.group.children.filter((c) => c.visible);
  const playing = () => {
    const [root] = shownRoots();
    const m = root!.getObjectByName('marker')!.position;
    return { clip: m.y, time: m.x, root: root! };
  };
  /** The lanes (x positions) the two lions are drawn on, by world x, ascending. */
  const drawnX = () => {
    const [root] = shownRoots();
    root!.updateWorldMatrix(true, true);
    return ['lion_a', 'lion_b']
      .map((n) => root!.getObjectByName(n)!.getWorldPosition(new Vector3()).x)
      .sort((a, b) => a - b);
  };
  return { lions, shownRoots, playing, drawnX };
}

function count(root: Object3D): number {
  let n = 0;
  root.traverse(() => n++);
  return n;
}

const wantX = (lanes: readonly Lane[]) => lanes.map((l) => laneX(l)).sort((a, b) => a - b);

test('each lion stands on one of the lanes the sim covers, after every step and at the lock', () => {
  const { lions, drawnX, shownRoots } = setup();
  lions.update([lion(1, LEFT, 'idle')], 0, 0, 0);
  expect(drawnX()).toEqual(wantX(LEFT).map((v) => expect.closeTo(v, 5)));
  const steps: readonly [readonly Lane[], 'left' | 'right', ObstacleView['phase']][] = [
    [RIGHT, 'right', 'sway'],
    [LEFT, 'left', 'sway'],
    [RIGHT, 'right', 'locked'],
  ];
  for (const [lanes, step, phase] of steps) {
    lions.handle([stepEvent(1, step, lanes)]);
    lions.update([lion(1, lanes, phase)], 0, 0, LION_BEAT_S);
    expect(drawnX()).toEqual(wantX(lanes).map((v) => expect.closeTo(v, 3)));
  }
  expect(shownRoots()).toHaveLength(1);
});

test('the pair faces the runner and is placed at the middle of its lanes, at its distance', () => {
  const { lions, playing } = setup();
  lions.update([lion(1, RIGHT, 'idle', 33)], 0, 0, 0);
  const { root } = playing();
  expect(root.rotation.y).toBeCloseTo(STREET_FACING_YAW);
  expect(root.position.x).toBeCloseTo((laneX(1) + laneX(2)) / 2);
  expect(root.position.z).toBe(33);
});

test('the step clip restarts on each lion_step, and the screen side picks the clip', () => {
  const { lions, playing } = setup();
  // Screen left is the lion's own right, so its step is step_R.
  lions.handle([stepEvent(1, 'left', LEFT)]);
  lions.update([lion(1, LEFT)], 0, 0, 0);
  expect(playing()).toMatchObject({ clip: CLIP.step_R, time: 0 });
  lions.update([lion(1, LEFT)], 0, 0.4, 0.4);
  expect(playing().time).toBeCloseTo(0.4);
  lions.handle([stepEvent(1, 'right', RIGHT)]);
  lions.update([lion(1, RIGHT)], 0, 0.4, 0);
  expect(playing()).toMatchObject({ clip: CLIP.step_L, time: 0 });
  lions.handle([stepEvent(1, 'right', RIGHT)]);
  lions.update([lion(1, RIGHT)], 0, 0.4, 0.2);
  expect(playing()).toMatchObject({ clip: CLIP.step_L });
  expect(playing().time).toBeCloseTo(0.2);
});

test('head_shake plays on the shake beat, and the pair idles again after a clip ends', () => {
  const { lions, playing } = setup();
  lions.handle([stepEvent(1, 'shake', LEFT)]);
  lions.update([lion(1, LEFT, 'shake')], 0, 0, 0);
  expect(playing()).toMatchObject({ clip: CLIP.head_shake, time: 0 });
  lions.update([lion(1, LEFT, 'shake')], 0, 0.5, 0.5);
  expect(playing().clip).toBe(CLIP.head_shake);
  lions.update([lion(1, LEFT, 'locked')], 0, 0.7, 0.2);
  expect(playing().clip).toBe(CLIP.idle);
});

test('before the sway it idles, from a start point of its own to each id', () => {
  const a = setup();
  a.lions.update([lion(3, LEFT, 'idle')], 0, 1, 0);
  expect(a.playing().clip).toBe(CLIP.idle);
  const b = setup();
  b.lions.update([lion(4, LEFT, 'idle')], 0, 1, 0);
  expect(b.playing().time).not.toBeCloseTo(a.playing().time);
});

test('the pool never grows, a lion that is gone is hidden, and a full pool leaves the extra out', () => {
  const { lions, shownRoots } = setup();
  const before = count(lions.group);
  const many: ObstacleView[] = [];
  for (let i = 0; i < 10; i++) many.push(lion(i, LEFT, 'sway', 10 + i));
  for (let f = 0; f < 30; f++) lions.update(many.slice(f % 5), 0, f / 60, 1 / 60);
  expect(count(lions.group)).toBe(before);
  lions.update(many, 0, 0, 0);
  expect(shownRoots()).toHaveLength(LION_POOL);
  lions.update([], 0, 0, 0);
  expect(shownRoots()).toHaveLength(0);
});

test('the pool is big enough for what a real run has in view', () => {
  const { lions, shownRoots } = setup();
  let most = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const { placements, length } = generateRoute(seed);
    for (let d = 0; d < length; d += 2) {
      const live: ObstacleView[] = [];
      placements.forEach((p, id) => {
        if (p.placement.kind !== 'lion') return;
        if (p.distance < d - LIVE_BEHIND_M || p.distance > d + CROWD_DRAW_AHEAD_M) return;
        live.push(lion(id, LEFT, 'idle', p.distance));
      });
      lions.update(live, d, 0, 0);
      most = Math.max(most, live.length);
      if (shownRoots().length !== live.length) throw new Error(`seed ${seed} at ${d}`);
    }
  }
  expect(most).toBeLessThanOrEqual(LION_POOL - 2);
});

test('until the model attaches nothing is drawn, and attaching builds the pool once', () => {
  const lions = createLions();
  const view = [lion(1, LEFT)];
  expect(() => {
    lions.handle([stepEvent(1, 'left')]);
    lions.update(view, 0, 0, 1 / 60);
  }).not.toThrow();
  expect(lions.group.children).toHaveLength(0);
  lions.attach(createLionModel());
  expect(lions.group.children).toHaveLength(LION_POOL);
  lions.update(view, 0, 0, 1 / 60);
  expect(lions.group.children.filter((c) => c.visible)).toHaveLength(1);
  lions.attach(createLionModel());
  expect(lions.group.children).toHaveLength(LION_POOL);
});
