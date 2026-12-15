// Chunk data: the hand-made street pieces. Any two pieces join with 8 m or more clear,
// enough for a two-lane move, because each keeps its hit zones 4 m from both ends.

import { DANCER_WARN_S, FIRECRACKER_WARN_S } from './tuning';
import type { Lane } from './types';

export type Section = 'paifang' | 'food' | 'firecracker' | 'dancer' | 'temple' | 'plaza';

export type LionStep = 'left' | 'right' | 'shake';

export type Placement =
  | {
      readonly kind: 'child';
      readonly at: number;
      readonly lane: Lane;
      readonly variant: 'a' | 'b';
    }
  | { readonly kind: 'parent_child'; readonly at: number; readonly lane: Lane }
  | {
      readonly kind: 'stall';
      readonly at: number;
      readonly lane: Lane;
      readonly variant: 'baozi' | 'noodle';
    }
  | {
      readonly kind: 'firecracker';
      readonly at: number;
      readonly lanes: readonly [Lane, Lane];
      readonly warnS: number;
    }
  | {
      readonly kind: 'dancer';
      readonly at: number;
      readonly lane: Lane;
      readonly toLane: Lane;
      readonly warnS: number;
    }
  | {
      readonly kind: 'lion';
      readonly at: number;
      readonly pattern: readonly LionStep[];
      readonly lock: 'left' | 'right';
    };

export interface Chunk {
  readonly id: string;
  readonly section: Section;
  readonly lengthM: 20;
  readonly obstacles: readonly Placement[];
}

const child = (at: number, lane: Lane, variant: 'a' | 'b' = 'a'): Placement => ({
  kind: 'child',
  at,
  lane,
  variant,
});
/** A parent and child. */
const family = (at: number, lane: Lane): Placement => ({ kind: 'parent_child', at, lane });
/** A stall. */
const baozi = (at: number, lane: Lane): Placement => ({
  kind: 'stall',
  at,
  lane,
  variant: 'baozi',
});
/** A stall. */
const noodle = (at: number, lane: Lane): Placement => ({
  kind: 'stall',
  at,
  lane,
  variant: 'noodle',
});
/**
 * Covers two adjacent lanes and warns for at least 0.8 s (`warnS` can only lengthen the
 * default).
 */
const firecracker = (
  at: number,
  lanes: readonly [Lane, Lane],
  warnS = FIRECRACKER_WARN_S,
): Placement => ({ kind: 'firecracker', at, lanes, warnS });
/**
 * Slides one lane, from `lane` to `toLane`, and warns for at least 0.6 s (pass a larger
 * `warnS` to lengthen it).
 */
const dancer = (at: number, lane: Lane, toLane: Lane, warnS = DANCER_WARN_S): Placement => ({
  kind: 'dancer',
  at,
  lane,
  toLane,
  warnS,
});
/**
 * The pattern does not start with 'shake', and the lion has its piece to itself.
 * `lock` is the side it blocks once locked (left = lanes 0 and 1).
 */
const lion = (at: number, pattern: readonly LionStep[], lock: 'left' | 'right'): Placement => ({
  kind: 'lion',
  at,
  pattern,
  lock,
});

/**
 * One 20 m piece of street. `at` is metres from the start of the piece. Every hit zone
 * (`HIT_DEPTH_M`, centred on `at`) stays at least 4 m from both ends of the piece.
 */
function chunk(id: string, section: Section, obstacles: readonly Placement[]): Chunk {
  return { id, section, lengthM: 20, obstacles };
}

/** Always first: an empty piece, so nothing is in the way at the start. */
export const START_CHUNK = chunk('paifang_start', 'paifang', []);

export const CHUNKS: Readonly<Record<Section, readonly Chunk[]>> = {
  // Tutorial: one obstacle at a time.
  paifang: [
    chunk('paifang_01', 'paifang', [child(10, 1)]),
    chunk('paifang_02', 'paifang', [child(12, 0, 'b')]),
    chunk('paifang_03', 'paifang', [family(11, 2)]),
  ],
  food: [
    chunk('food_01', 'food', [baozi(6, 0), noodle(15, 2)]),
    chunk('food_02', 'food', [noodle(5, 1), child(14, 0), baozi(14, 2)]),
    chunk('food_03', 'food', [baozi(5, 2), family(14.5, 1)]),
    chunk('food_04', 'food', [noodle(8, 0), baozi(8, 1)]),
  ],
  // Three chunks with the section's hazard, and one without for a breather.
  firecracker: [
    chunk('firecracker_01', 'firecracker', [firecracker(10, [0, 1])]),
    chunk('firecracker_02', 'firecracker', [child(5, 2), firecracker(14, [1, 2])]),
    chunk('firecracker_03', 'firecracker', [firecracker(5.5, [1, 2]), family(14.5, 0)]),
    chunk('firecracker_04', 'firecracker', [child(5, 0), child(5, 1, 'b'), child(14, 2)]),
  ],
  dancer: [
    chunk('dancer_01', 'dancer', [dancer(12, 1, 0)]),
    chunk('dancer_02', 'dancer', [child(4.5, 0), dancer(14, 2, 1)]),
    chunk('dancer_03', 'dancer', [dancer(6, 0, 1), family(15, 2)]),
    chunk('dancer_04', 'dancer', [family(5, 0), family(5, 2), child(14, 1)]),
  ],
  // The temple street. The temple itself is past the plaza. A lion has its piece to
  // itself; the pieces without one are light, as a rest between lions (LION_EVERY).
  temple: [
    chunk('temple_01', 'temple', [lion(14, ['left', 'right'], 'left')]),
    chunk('temple_02', 'temple', [lion(14, ['right', 'left', 'shake'], 'right')]),
    chunk('temple_03', 'temple', [lion(10, ['left', 'right', 'left', 'shake', 'right'], 'right')]),
    chunk('temple_04', 'temple', [baozi(6, 0), noodle(14, 2)]),
    chunk('temple_05', 'temple', [child(10, 1)]),
    chunk('temple_06', 'temple', [family(10, 2)]),
  ],
  plaza: [chunk('plaza_01', 'plaza', [])],
};
