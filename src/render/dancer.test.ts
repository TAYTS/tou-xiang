import { Vector3, type Object3D } from 'three';
import { expect, test } from 'vitest';
import { SLIDE_S } from '../sim/tuning';
import type { Lane, ObstacleView } from '../sim/types';
import { DANCER_POOL, laneX, STREET_FACING_YAW } from './config';
import { createDancers } from './dancer';
import { createDancerModel } from './testRig';

const CLIP = { idle: 1, shout: 2, slide_L: 3, slide_R: 4, recover_L: 5, recover_R: 6 } as const;
const DURATION = { idle: 2.4, shout: 0.6, slide: 0.267, recover: 0.5 } as const;

function dancer(
  id: number,
  phase: ObstacleView['phase'],
  phaseT: number,
  lane: Lane,
  toLane: Lane,
  distance = 10,
): ObstacleView {
  const pair = (Math.min(lane, toLane) === 0 ? [0, 1] : [1, 2]) as Lane[];
  const lanes = phase === 'slide' ? pair : phase === 'done' ? [toLane] : [lane];
  return { id, kind: 'dancer', variant: null, lanes, distance, phase, phaseT, toLane };
}

function setup() {
  const dancers = createDancers(createDancerModel());
  const shownRoots = () => dancers.group.children.filter((c) => c.visible);
  /** [clip number, time in the clip] of the one drawn dancer. */
  const playing = () => {
    const [root] = shownRoots();
    const m = root!.getObjectByName('marker')!.position;
    return { clip: m.y, time: m.x, root: root! };
  };
  return { dancers, shownRoots, playing };
}

function count(root: Object3D): number {
  let n = 0;
  root.traverse(() => n++);
  return n;
}

test('before its trigger the dancer idles, from a start point of its own', () => {
  const { dancers, playing } = setup();
  dancers.update([dancer(3, 'idle', 0, 0, 1)], 0);
  const a = playing();
  expect(a.clip).toBe(CLIP.idle);
  const other = setup();
  other.dancers.update([dancer(4, 'idle', 0, 0, 1)], 0);
  expect(other.playing().time).not.toBeCloseTo(a.time);
  dancers.update([dancer(3, 'idle', 0.5, 0, 1)], 0);
  expect(playing().time).toBeCloseTo((a.time + 0.5) % DURATION.idle);
});

test('the shout clip starts on the frame the sim enters shout, and the end of it holds', () => {
  const { dancers, playing } = setup();
  dancers.update([dancer(1, 'idle', 2, 0, 1)], 0);
  expect(playing().clip).toBe(CLIP.idle);
  dancers.update([dancer(1, 'shout', 0, 0, 1)], 0);
  expect(playing()).toMatchObject({ clip: CLIP.shout, time: 0 });
  dancers.update([dancer(1, 'shout', 0.3, 0, 1)], 0);
  expect(playing().time).toBeCloseTo(0.3);
  // A longer warning than the clip: it holds its last pose.
  dancers.update([dancer(1, 'shout', 0.9, 0, 1)], 0);
  expect(playing()).toMatchObject({ clip: CLIP.shout });
  expect(playing().time).toBeCloseTo(DURATION.shout);
});

test('the slide clip follows the phase: its start at 0, its end at SLIDE_S', () => {
  const { dancers, playing } = setup();
  dancers.update([dancer(1, 'shout', 0.6, 0, 1)], 0);
  dancers.update([dancer(1, 'slide', 0, 0, 1)], 0);
  expect(playing().time).toBeCloseTo(0);
  dancers.update([dancer(1, 'slide', SLIDE_S / 2, 0, 1)], 0);
  expect(playing().time).toBeCloseTo(DURATION.slide / 2);
  dancers.update([dancer(1, 'slide', SLIDE_S, 0, 1)], 0);
  expect(playing().time).toBeCloseTo(DURATION.slide);
  // Real time does not matter.
  dancers.update([dancer(1, 'slide', SLIDE_S / 2, 0, 1)], 5);
  expect(playing().time).toBeCloseTo(DURATION.slide / 2);
});

test("each direction uses its own side clip: towards screen right is the dancer's own left", () => {
  for (const [lane, toLane, slide, recover] of [
    [0, 1, 'slide_L', 'recover_L'],
    [1, 2, 'slide_L', 'recover_L'],
    [1, 0, 'slide_R', 'recover_R'],
    [2, 1, 'slide_R', 'recover_R'],
  ] as const) {
    const { dancers, playing } = setup();
    dancers.update([dancer(1, 'shout', 0.2, lane, toLane)], 0);
    dancers.update([dancer(1, 'slide', 0.1, lane, toLane)], 0);
    expect(playing().clip).toBe(CLIP[slide]);
    dancers.update([dancer(1, 'done', 0, lane, toLane)], 0);
    expect(playing()).toMatchObject({ clip: CLIP[recover], time: 0 });
  }
});

test('after the slide the recover plays once, then the dancer idles', () => {
  const { dancers, playing } = setup();
  dancers.update([dancer(1, 'slide', SLIDE_S, 0, 1)], 0);
  dancers.update([dancer(1, 'done', 0.25, 0, 1)], 0);
  expect(playing().clip).toBe(CLIP.recover_L);
  expect(playing().time).toBeCloseTo(0.25);
  dancers.update([dancer(1, 'done', 0.6, 0, 1)], 0);
  expect(playing().clip).toBe(CLIP.idle);
  expect(playing().time).toBeCloseTo(0.1);
});

test('the dancer stands in its lane, faces the runner and glides to the target during the slide', () => {
  const { dancers, playing } = setup();
  dancers.update([dancer(1, 'shout', 0.1, 0, 2, 20)], 0);
  let { root } = playing();
  expect(root.getWorldPosition(new Vector3()).toArray()).toEqual([laneX(0), 0, 20]);
  expect(root.rotation.y).toBeCloseTo(STREET_FACING_YAW);
  expect(root.getWorldDirection(new Vector3()).z).toBeCloseTo(-1);
  dancers.update([dancer(1, 'slide', SLIDE_S / 2, 0, 1, 20)], 0);
  ({ root } = playing());
  expect(root.position.x).toBeCloseTo((laneX(0) + laneX(1)) / 2);
  dancers.update([dancer(1, 'done', 0.1, 0, 1, 20)], 0);
  expect(playing().root.position.x).toBeCloseTo(laneX(1));
});

test('a dancer that is gone is hidden, and the pool never grows', () => {
  const { dancers, shownRoots } = setup();
  const before = count(dancers.group);
  const many: ObstacleView[] = [];
  for (let i = 0; i < 20; i++) many.push(dancer(i, 'idle', 0, 0, 1, 10 + i));
  for (let f = 0; f < 30; f++) dancers.update(many.slice(f % 5), 0);
  expect(count(dancers.group)).toBe(before);
  dancers.update(many, 0);
  expect(shownRoots()).toHaveLength(DANCER_POOL);
  dancers.update([], 0);
  expect(shownRoots()).toHaveLength(0);
});

test('a dancer keeps its slot, and a hidden one is not stepped', () => {
  const { dancers, shownRoots } = setup();
  dancers.update([dancer(1, 'idle', 0, 0, 1), dancer(2, 'idle', 0, 2, 1)], 0);
  const [a, b] = shownRoots();
  dancers.update([dancer(2, 'idle', 0.1, 2, 1)], 0);
  expect(shownRoots()).toEqual([b]);
  expect(a!.visible).toBe(false);
});

test('until the model attaches nothing is drawn, and attaching builds the pool once', () => {
  const dancers = createDancers();
  const view = [dancer(1, 'idle', 0, 0, 1)];
  expect(() => dancers.update(view, 0)).not.toThrow();
  expect(dancers.group.children).toHaveLength(0);
  const model = createDancerModel();
  dancers.attach(model);
  expect(dancers.group.children).toHaveLength(DANCER_POOL);
  dancers.update(view, 0);
  expect(dancers.group.children.filter((c) => c.visible)).toHaveLength(1);
  dancers.attach(createDancerModel());
  expect(dancers.group.children).toHaveLength(DANCER_POOL);
});
