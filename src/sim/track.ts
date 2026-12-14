// Seeded route generation from the chunks.

import { CHUNKS, START_CHUNK, type Chunk, type Placement } from './chunks';
import { createRng, randomInt } from './rng';
import { LION_EVERY, ROUTE_PLAN } from './tuning';

const hasLion = (c: Chunk) => c.obstacles.some((p) => p.kind === 'lion');

export interface RoutePlacement {
  readonly distance: number; // metres from the route start
  readonly placement: Placement;
}

interface Route {
  readonly chunks: readonly Chunk[];
  readonly length: number;
  readonly placements: readonly RoutePlacement[]; // by distance
}

export function generateRoute(seed: number): Route {
  const rng = createRng(seed);
  const chunks: Chunk[] = [START_CHUNK];
  for (const [section, count] of ROUTE_PLAN) {
    for (let i = 0; i < count; i++) {
      let pool = CHUNKS[section];
      if (section === 'temple') {
        pool = pool.filter((c) => hasLion(c) === (i % LION_EVERY === 0));
      }
      // Never the same chunk twice in a row, if there is a choice.
      const others = pool.filter((c) => c !== chunks[chunks.length - 1]);
      const choices = others.length > 0 ? others : pool;
      chunks.push(choices[randomInt(rng, choices.length)]!);
    }
  }

  const placements: RoutePlacement[] = [];
  let start = 0;
  for (const c of chunks) {
    for (const placement of c.obstacles) {
      placements.push({ distance: start + placement.at, placement });
    }
    start += c.lengthM;
  }
  placements.sort((a, b) => a.distance - b.distance);
  return { chunks, length: start, placements };
}
