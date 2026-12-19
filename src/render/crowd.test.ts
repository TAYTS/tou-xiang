import { Object3D, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { generateRoute } from '../sim/track';
import { LIVE_BEHIND_M } from '../sim/tuning';
import type { Lane, ObstacleView } from '../sim/types';
import { CROWD_ADULT_SHARE, CROWD_DRAW_AHEAD_M, CROWD_POOL, laneX } from './config';
import { createCrowd } from './crowd';
import { createPropModel } from './testRig';

const FRAME_S = 1 / 60;

function models() {
  return {
    childA: createPropModel('child_a', 'idle_sway', 2),
    childB: createPropModel('child_b', 'idle_sway', 2),
    crowd: [
      createPropModel('crowd_a', 'idle', 2),
      createPropModel('crowd_b', 'idle', 2),
      createPropModel('crowd_c', 'idle', 2),
    ] as const,
    parentChild: [
      createPropModel('parent_child_a', 'idle', 2),
      createPropModel('parent_child_b', 'idle', 2),
      createPropModel('parent_child_c', 'idle', 2),
    ] as const,
    hawker: [
      createPropModel('hawker_a', 'stir', 2),
      createPropModel('hawker_b', 'stir', 2),
      createPropModel('hawker_c', 'stir', 2),
    ] as const,
    stallBaozi: createPropModel('stall_baozi'),
    stallNoodle: createPropModel('stall_noodle'),
  };
}

const CHARACTER = /^(child_[ab]|crowd_[abc]|parent_child_[abc])$/;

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

/** Names of the character models drawn for these obstacles, one crowd, one update. */
function looksOf(obstacles: readonly ObstacleView[]): string[] {
  const crowd = createCrowd(models());
  step(crowd, frame(obstacles), 0);
  return shownMatching(crowd.group, CHARACTER).map((n) => n.name);
}

function shownMatching(root: Object3D, pattern: RegExp): Object3D[] {
  const found: Object3D[] = [];
  const walk = (node: Object3D) => {
    if (!node.visible) return;
    if (pattern.test(node.name)) found.push(node);
    for (const child of node.children) walk(child);
  };
  walk(root);
  return found;
}

/** The hawker names drawn, one per stall. */
function hawkersOf(obstacles: readonly ObstacleView[]): string[] {
  const crowd = createCrowd(models());
  step(crowd, frame(obstacles), 0);
  return shownMatching(crowd.group, /^hawker_[abc]$/).map((n) => n.name);
}

/** The look chosen for every obstacle of a route, by name: 'child_a', 'crowd_b', 'hawker_c' ... */
function routeLooks(seed: number) {
  const crowd = createCrowd(models());
  const { placements } = generateRoute(seed);
  const looks: { kind: ObstacleView['kind']; name: string }[] = [];
  placements.forEach((p, id) => {
    const { placement } = p;
    const view =
      placement.kind === 'child' || placement.kind === 'stall'
        ? obstacle(id, placement.kind, placement.variant, placement.lane, 10)
        : placement.kind === 'parent_child'
          ? obstacle(id, 'parent_child', null, placement.lane, 10)
          : null;
    if (!view) return;
    // One at a time, so a full pool cannot get in the way.
    step(crowd, frame([view]), 0);
    const name = shownMatching(
      crowd.group,
      view.kind === 'stall' ? /^hawker_[abc]$/ : CHARACTER,
    )[0]!.name;
    looks.push({ kind: view.kind, name });
  });
  return looks;
}

test('each kind shows one of its own models, and the stall its cart and a hawker', () => {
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
  expect(shownMatching(crowd.group, CHARACTER).map((n) => n.name.replace(/_[abc]$/, ''))).toEqual(
    expect.arrayContaining(['parent_child']),
  );
  expect(shownMatching(crowd.group, CHARACTER)).toHaveLength(3);
  expect(shown(crowd.group, 'stall_baozi')).toHaveLength(1);
  expect(shown(crowd.group, 'stall_noodle')).toHaveLength(1);
  expect(shownMatching(crowd.group, /^hawker_[abc]$/)).toHaveLength(2);
});

test('a child keeps its own look: only the child models or the adults, by its variant', () => {
  for (let id = 0; id < 40; id++) {
    const [a] = looksOf([obstacle(id, 'child', 'a', 1, 10)]);
    const [b] = looksOf([obstacle(id, 'child', 'b', 1, 10)]);
    expect(a).toMatch(/^(child_a|crowd_[abc])$/);
    expect(b).toMatch(/^(child_b|crowd_[abc])$/);
  }
});

test('an obstacle always looks the same, wherever it is and whichever crowd draws it', () => {
  for (let id = 0; id < 30; id++) {
    const first = looksOf([obstacle(id, 'parent_child', null, 0, 10)]);
    expect(looksOf([obstacle(id, 'parent_child', null, 2, 50)])).toEqual(first);
    expect(hawkersOf([obstacle(id, 'stall', 'baozi', 0, 10)])).toEqual(
      hawkersOf([obstacle(id, 'stall', 'noodle', 1, 40)]),
    );
  }
});

test('over a route all three pairs, hawkers and adults appear, about half of the children are adults', () => {
  const seen = new Set<string>();
  let children = 0;
  let adults = 0;
  let sameAsLast = 0;
  let pairs = 0;
  for (let seed = 1; seed <= 20; seed++) {
    let last = '';
    for (const { kind, name } of routeLooks(seed)) {
      seen.add(name);
      if (kind === 'child') {
        children++;
        if (name.startsWith('crowd')) adults++;
      }
      if (kind === 'parent_child') {
        pairs++;
        if (name === last) sameAsLast++;
        last = name;
      }
    }
  }
  expect([...seen].sort()).toEqual([
    'child_a',
    'child_b',
    'crowd_a',
    'crowd_b',
    'crowd_c',
    'hawker_a',
    'hawker_b',
    'hawker_c',
    'parent_child_a',
    'parent_child_b',
    'parent_child_c',
  ]);
  expect(adults / children).toBeGreaterThan(CROWD_ADULT_SHARE - 0.08);
  expect(adults / children).toBeLessThan(CROWD_ADULT_SHARE + 0.08);
  // Next to each other, two pairs of the same look are less common than by chance (a third).
  expect(sameAsLast / pairs).toBeLessThan(0.3);
});

test('nothing is shown for an empty street, and a passed obstacle is hidden', () => {
  const crowd = createCrowd(models());
  step(crowd, frame([obstacle(0, 'child', 'a', 1, 10)]), FRAME_S);
  expect(shownMatching(crowd.group, CHARACTER)).toHaveLength(1);
  step(crowd, frame([]), FRAME_S);
  expect(shownMatching(crowd.group, CHARACTER)).toHaveLength(0);
});

test('characters stand in their lane and at their distance, facing the runner', () => {
  const crowd = createCrowd(models());
  step(crowd, frame([obstacle(0, 'child', 'a', 0, 10), obstacle(1, 'stall', 'baozi', 2, 20)]), 0);
  const child = shownMatching(crowd.group, CHARACTER)[0]!;
  const world = child.getWorldPosition(new Vector3());
  expect([world.x, world.y, world.z]).toEqual([laneX(0), 0, 10]);
  // A model faces +Z; the runner comes from -Z, so it is turned right round.
  expect(child.getWorldDirection(new Vector3()).z).toBeCloseTo(-1);

  const hawker = shownMatching(crowd.group, /^hawker_[abc]$/)[0]!;
  const cart = shown(crowd.group, 'stall_baozi')[0]!;
  expect(hawker.getWorldDirection(new Vector3()).z).toBeCloseTo(-1);
  expect(cart.getWorldDirection(new Vector3()).z).toBeCloseTo(1); // its front is modelled at -Z
  // Behind the cart, as seen from the runner.
  expect(hawker.getWorldPosition(new Vector3()).z).toBeGreaterThan(
    cart.getWorldPosition(new Vector3()).z,
  );
});

/** Where in its clip (seconds) each drawn character or hawker is, in a stable order. */
function clipTimes(crowd: ReturnType<typeof createCrowd>, pattern = CHARACTER): number[] {
  return shownMatching(crowd.group, pattern).map((m) => m.getObjectByName('marker')!.position.x);
}

test('copies start at different points of their clip', () => {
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
  const times = clipTimes(crowd);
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
  const first = clipTimes(crowd);
  step(crowd, frame(view), 0.25);
  const next = clipTimes(crowd);
  expect(next).toHaveLength(first.length);
  for (let i = 0; i < first.length; i++) expect(next[i]).toBeCloseTo((first[i]! + 0.25) % 2);

  // A second crowd with the same ids starts at the same points.
  const other = createCrowd(models());
  step(other, frame(view), 0);
  expect(clipTimes(other).sort()).toEqual(first.sort());
});

test('the hawkers of two stalls stir out of step', () => {
  const crowd = createCrowd(models());
  step(
    crowd,
    frame([obstacle(1, 'stall', 'baozi', 0, 10), obstacle(2, 'stall', 'noodle', 1, 10)]),
    0,
  );
  const [a, b] = clipTimes(crowd, /^hawker_[abc]$/);
  expect(a).not.toBeCloseTo(b!);
});

test('the pools never grow, and a full pool leaves the extra obstacle out', () => {
  const crowd = createCrowd(models());
  const before = count(crowd.group);
  const many: ObstacleView[] = [];
  for (let i = 0; i < 80; i++) many.push(obstacle(i, 'child', 'a', (i % 3) as Lane, 10 + i));
  for (let f = 0; f < 30; f++) step(crowd, frame(many.slice(f % 5), 0), FRAME_S);
  expect(count(crowd.group)).toBe(before);
  step(crowd, frame(many), FRAME_S);
  for (const name of ['child_a', 'crowd_a', 'crowd_b', 'crowd_c'] as const) {
    expect(shown(crowd.group, name)).toHaveLength(CROWD_POOL[name]);
  }
  expect(shown(crowd.group, 'child_b')).toHaveLength(0);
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
        shownMatching(crowd.group, CHARACTER).length +
        shown(crowd.group, 'stall_baozi').length +
        shown(crowd.group, 'stall_noodle').length;
      if (drawn !== live.length)
        throw new Error(`seed ${seed} at ${d}: ${drawn} of ${live.length}`);
    }
  }
});
