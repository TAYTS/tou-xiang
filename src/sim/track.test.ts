import { expect, test } from 'vitest';
import { CHUNKS, START_CHUNK } from './chunks';
import { generateRoute } from './track';
import { HIT_DEPTH_M, LION_EVERY, ROUTE_PLAN } from './tuning';

const all = Object.values(CHUNKS).flat();

test('chunk data is well formed', () => {
  expect(new Set([START_CHUNK, ...all].map((c) => c.id)).size).toBe(all.length + 1);
  const margin = 4;
  for (const [section, chunks] of Object.entries(CHUNKS)) {
    if (section !== 'plaza') expect(chunks.length).toBeGreaterThanOrEqual(3);
    for (const c of chunks) {
      expect(c.section).toBe(section);
      for (const p of c.obstacles) {
        const half = HIT_DEPTH_M[p.kind] / 2;
        expect(p.at - half).toBeGreaterThanOrEqual(margin - 1e-9);
        expect(p.at + half).toBeLessThanOrEqual(c.lengthM - margin + 1e-9);
      }
    }
  }
});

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
