import { expect, test } from 'vitest';
import { generateRoute } from './track';
import { LION_EVERY, ROUTE_PLAN } from './tuning';

test('same seed gives the same street, another seed a different one', () => {
  expect(generateRoute(123)).toEqual(generateRoute(123));
  const ids = (seed: number) => generateRoute(seed).chunks.map((c) => c.id);
  expect(ids(1)).not.toEqual(ids(2));
});

test('sections come in order and the end has no hazards', () => {
  const route = generateRoute(5);
  const sections = route.chunks.slice(1).map((c) => c.section);
  expect(sections).toEqual(ROUTE_PLAN.flatMap(([s, n]) => Array<string>(n).fill(s)));
  expect(route.length).toBe(route.chunks.length * 20);
  const plazaStart = route.length - 2 * 20;
  expect(route.placements.every((p) => p.distance < plazaStart)).toBe(true);
});

test('lions are spread out, one at a time', () => {
  for (let seed = 0; seed < 100; seed++) {
    const lions = generateRoute(seed)
      .placements.filter((p) => p.placement.kind === 'lion')
      .map((p) => p.distance);
    expect(lions.length).toBe(Math.ceil(ROUTE_PLAN.find(([s]) => s === 'temple')![1] / LION_EVERY));
    for (let i = 1; i < lions.length; i++) {
      // A lion starts to sway LION_START_S ahead; the one before it has gone by then.
      expect(lions[i]! - lions[i - 1]!).toBeGreaterThanOrEqual(50);
    }
  }
});
