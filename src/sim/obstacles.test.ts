import { expect, test } from 'vitest';
import { createObstacles, findHit } from './obstacles';
import type { RoutePlacement } from './track';
import { LIVE_AHEAD_M } from './tuning';

const at = (distance: number): RoutePlacement => ({
  distance,
  placement: { kind: 'child', at: 0, lane: 1, variant: 'a' },
});

test('only nearby obstacles are live, in one reused array', () => {
  const obstacles = createObstacles([at(10), at(50), at(200)]);
  const live = obstacles.live;
  obstacles.update(0, 8, 0, []);
  expect(live.map((o) => o.distance)).toEqual([10, 50]);
  obstacles.update(200 - LIVE_AHEAD_M, 8, 0, []);
  expect(live.map((o) => o.distance)).toEqual([200]);
  expect(obstacles.live).toBe(live);
});

test('a hit needs the same lane and an overlapping distance', () => {
  const obstacles = createObstacles([at(10)]);
  obstacles.update(0, 8, 0, []);
  expect(findHit(obstacles.live, 1, 9.3, 9.4)).toBeNull();
  expect(findHit(obstacles.live, 1, 9.4, 9.5)).not.toBeNull();
  expect(findHit(obstacles.live, 0, 9.9, 10)).toBeNull();
  expect(findHit(obstacles.live, 1, 10.6, 10.7)).toBeNull();
});
