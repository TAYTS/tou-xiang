import { Object3D, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { generateRoute } from '../sim/track';
import { LIVE_BEHIND_M } from '../sim/tuning';
import type { Lane, ObstacleView } from '../sim/types';
import { CROWD_DRAW_AHEAD_M, CROWD_POOL, laneX } from './config';
import { createCrowd } from './crowd';
import { createPropModel } from './testRig';

const FRAME_S = 1 / 60;

function models() {
  return {
    childA: createPropModel('child_a', 'idle_sway', 2),
    childB: createPropModel('child_b', 'idle_sway', 2),
    parentChild: createPropModel('parent_child', 'idle', 2.4),
    hawker: createPropModel('hawker', 'stir', 2),
    stallBaozi: createPropModel('stall_baozi'),
    stallNoodle: createPropModel('stall_noodle'),
  };
}

function frame(obstacles: readonly ObstacleView[], distance = 0) {
  return { obstacles, distance };
}

function step(crowd: ReturnType<typeof createCrowd>, state: ReturnType<typeof frame>, dt: number) {
  crowd.update(state.obstacles, state.distance, dt);
}

function obstacle(
  id: number,
  kind: ObstacleView['kind'],
  variant: ObstacleView['variant'],
  lane: Lane,
  distance: number,
): ObstacleView {
  return { id, kind, variant, lanes: [lane], distance, phase: 'idle', phaseT: 0, toLane: null };
}

/** Nodes with this name that are drawn (they and every parent are visible). */
function shown(root: Object3D, name: string): Object3D[] {
  const found: Object3D[] = [];
  const walk = (node: Object3D) => {
    if (!node.visible) return;
    if (node.name === name) found.push(node);
    for (const child of node.children) walk(child);
  };
  walk(root);
  return found;
}

function count(root: Object3D): number {
  let n = 0;
  root.traverse(() => n++);
  return n;
}

test('each kind and variant shows its own model, and the stall its hawker', () => {
  const crowd = createCrowd(models());
  step(
    crowd,
    frame([
      obstacle(0, 'child', 'a', 0, 10),
      obstacle(1, 'child', 'b', 1, 12),
      obstacle(2, 'parent_child', null, 2, 14),
      obstacle(3, 'stall', 'baozi', 0, 16),
      obstacle(4, 'stall', 'noodle', 2, 18),
    ]),
    FRAME_S,
  );
  const counts = Object.fromEntries(
    ['child_a', 'child_b', 'parent_child', 'stall_baozi', 'stall_noodle', 'hawker'].map((n) => [
      n,
      shown(crowd.group, n).length,
    ]),
  );
  expect(counts).toEqual({
    child_a: 1,
    child_b: 1,
    parent_child: 1,
    stall_baozi: 1,
    stall_noodle: 1,
    hawker: 2,
  });
});

test('nothing is shown for an empty street, and a passed obstacle is hidden', () => {
  const crowd = createCrowd(models());
  step(crowd, frame([obstacle(0, 'child', 'a', 1, 10)]), FRAME_S);
  expect(shown(crowd.group, 'child_a')).toHaveLength(1);
  step(crowd, frame([]), FRAME_S);
  expect(shown(crowd.group, 'child_a')).toHaveLength(0);
});

test('characters stand in their lane and at their distance, facing the runner', () => {
  const crowd = createCrowd(models());
  step(crowd, frame([obstacle(0, 'child', 'a', 0, 10), obstacle(1, 'stall', 'baozi', 2, 20)]), 0);
  const child = shown(crowd.group, 'child_a')[0]!;
  const world = child.getWorldPosition(new Vector3());
  expect([world.x, world.y, world.z]).toEqual([laneX(0), 0, 10]);
  // A model faces +Z; the runner comes from -Z, so it is turned right round.
  expect(child.getWorldDirection(new Vector3()).z).toBeCloseTo(-1);

  const hawker = shown(crowd.group, 'hawker')[0]!;
  const cart = shown(crowd.group, 'stall_baozi')[0]!;
  expect(hawker.getWorldDirection(new Vector3()).z).toBeCloseTo(-1);
  expect(cart.getWorldDirection(new Vector3()).z).toBeCloseTo(1); // its front is modelled at -Z
  // Behind the cart, as seen from the runner.
  expect(hawker.getWorldPosition(new Vector3()).z).toBeGreaterThan(
    cart.getWorldPosition(new Vector3()).z,
  );
});

/** Where in its clip (seconds) each drawn copy of `name` is. */
function clipTimes(crowd: ReturnType<typeof createCrowd>, name: string): number[] {
  return shown(crowd.group, name).map((m) => m.getObjectByName('marker')!.position.x);
}

test('two copies of a model start at different points of their clip', () => {
  const crowd = createCrowd(models());
  step(
    crowd,
    frame([
      obstacle(4, 'child', 'a', 0, 10),
      obstacle(5, 'child', 'a', 1, 10),
      obstacle(6, 'child', 'a', 2, 10),
    ]),
    0,
  );
  const times = clipTimes(crowd, 'child_a');
  expect(new Set(times.map((t) => t.toFixed(3))).size).toBe(3);
  for (const t of times) {
    expect(t).toBeGreaterThanOrEqual(0);
    expect(t).toBeLessThan(2);
  }
});

test('an obstacle keeps its slot and its clip going from frame to frame, and starts the same on return', () => {
  const crowd = createCrowd(models());
  const view = [obstacle(7, 'child', 'b', 1, 10), obstacle(8, 'child', 'b', 0, 10)];
  step(crowd, frame(view), 0);
  const first = clipTimes(crowd, 'child_b');
  step(crowd, frame(view), 0.25);
  const next = clipTimes(crowd, 'child_b');
  for (let i = 0; i < first.length; i++) expect(next[i]).toBeCloseTo((first[i]! + 0.25) % 2);

  // A second actors with the same ids starts at the same points.
  const other = createCrowd(models());
  step(other, frame(view), 0);
  expect(clipTimes(other, 'child_b').sort()).toEqual(first.sort());
});

test('the hawkers of two stalls stir out of step', () => {
  const crowd = createCrowd(models());
  step(
    crowd,
    frame([obstacle(1, 'stall', 'baozi', 0, 10), obstacle(2, 'stall', 'noodle', 1, 10)]),
    0,
  );
  const [a, b] = clipTimes(crowd, 'hawker');
  expect(a).not.toBeCloseTo(b!);
});

test('the pools never grow, and a full pool leaves the extra obstacle out', () => {
  const crowd = createCrowd(models());
  const before = count(crowd.group);
  const many: ObstacleView[] = [];
  for (let i = 0; i < 40; i++) many.push(obstacle(i, 'child', 'a', (i % 3) as Lane, 10 + i));
  for (let f = 0; f < 30; f++) step(crowd, frame(many.slice(f % 5), 0), FRAME_S);
  expect(count(crowd.group)).toBe(before);
  step(crowd, frame(many), FRAME_S);
  expect(shown(crowd.group, 'child_a')).toHaveLength(CROWD_POOL.child_a);
});

test('the pools are big enough for what a real run has in view', () => {
  const crowd = createCrowd(models());
  for (let seed = 1; seed <= 150; seed++) {
    const { placements, length } = generateRoute(seed);
    for (let d = 0; d < length; d += 2) {
      const live: ObstacleView[] = [];
      placements.forEach((p, id) => {
        if (p.distance < d - LIVE_BEHIND_M || p.distance > d + CROWD_DRAW_AHEAD_M) return;
        const { placement } = p;
        if (placement.kind === 'child') {
          live.push(obstacle(id, 'child', placement.variant, placement.lane, p.distance));
        } else if (placement.kind === 'parent_child') {
          live.push(obstacle(id, 'parent_child', null, placement.lane, p.distance));
        } else if (placement.kind === 'stall') {
          live.push(obstacle(id, 'stall', placement.variant, placement.lane, p.distance));
        }
      });
      step(crowd, frame(live, d), 0);
      const drawn =
        shown(crowd.group, 'child_a').length +
        shown(crowd.group, 'child_b').length +
        shown(crowd.group, 'parent_child').length +
        shown(crowd.group, 'stall_baozi').length +
        shown(crowd.group, 'stall_noodle').length;
      if (drawn !== live.length)
        throw new Error(`seed ${seed} at ${d}: ${drawn} of ${live.length}`);
    }
  }
});
