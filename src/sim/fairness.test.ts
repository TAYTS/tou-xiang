import { describe, expect, test } from 'vitest';
import { findUnfair } from './fairness';
import { CHUNKS, type Placement } from './chunks';
import { generateRoute, type RoutePlacement } from './track';
import type { Lane } from './types';

const stall = (at: number, lane: Lane): RoutePlacement => ({
  distance: at,
  placement: { kind: 'stall', at, lane, variant: 'baozi' },
});

const LANES: readonly Lane[] = [0, 1, 2];

/** The lanes `p` is judged to cover: those where stalls in the other two close the row. */
const covered = (p: Placement): Lane[] =>
  LANES.filter((lane) => {
    const others = LANES.filter((l) => l !== lane).map((l) => stall(p.at, l));
    return findUnfair([{ distance: p.at, placement: p }, ...others])?.fromLane === null;
  });

describe('the checker', () => {
  test('chains touching hit zones into one row', () => {
    // Each zone only touches the next, yet all three block one row together.
    expect(findUnfair([stall(10, 0), stall(11, 1), stall(12, 2)])).toEqual({
      row: 0,
      fromLane: null,
    });
    // A gap starts a new row, with its own open lane.
    expect(findUnfair([stall(10, 0), stall(11, 1), stall(20, 2)])).toBeNull();
  });

  test('a chained row starts and ends where its outermost hit zones do', () => {
    const lion = (at: number, lock: 'left' | 'right'): RoutePlacement => ({
      distance: at,
      placement: { kind: 'lion', at, pattern: [lock], lock },
    });
    // The first row starts at 2.8 m: just room for one lane change from the start lane.
    expect(findUnfair([stall(3.3, 1)])).toBeNull();
    expect(findUnfair([stall(3.299, 1)])).toEqual({ row: 0, fromLane: 1 });

    // Row 0 is 9-11 m, open on the left: the stall ends inside the lion's zone, so it must
    // not pull the row's end back. Row 1 is open on the right, two lanes away, and starts
    // with the lion's zone, 1 m before it, although the stall's centre comes first.
    const street = (at: number) => [
      stall(9.6, 1),
      lion(10, 'right'),
      stall(at - 0.2, 0),
      lion(at, 'left'),
    ];
    expect(findUnfair(street(17.6))).toBeNull(); // 11 to 16.6 m: 5.6 m clear
    expect(findUnfair(street(17.599))).toEqual({ row: 1, fromLane: 0 });
  });

  test('rejects a fully blocked row', () => {
    expect(findUnfair([stall(10, 0), stall(10, 1), stall(10, 2)])).toEqual({
      row: 0,
      fromLane: null,
    });
  });

  test('two lanes need 5.6 m clear', () => {
    const street = (gap: number) => [
      stall(10, 1),
      stall(10, 2),
      stall(11 + gap, 0),
      stall(11 + gap, 1),
    ];
    expect(findUnfair(street(5.5))).toEqual({ row: 1, fromLane: 0 });
    expect(findUnfair(street(5.6))).toBeNull();
  });

  test('uses the final position of moving hazards', () => {
    expect(covered({ kind: 'firecracker', at: 14, lanes: [0, 1], warnS: 0.8 })).toEqual([0, 1]);
    expect(covered({ kind: 'dancer', at: 14, lane: 1, toLane: 0, warnS: 0.6 })).toEqual([0]);
    expect(covered({ kind: 'lion', at: 16, pattern: ['left'], lock: 'right' })).toEqual([1, 2]);
  });
});

test('every chunk is fair on its own', () => {
  for (const c of Object.values(CHUNKS).flat()) {
    const placements = c.obstacles
      .map((placement) => ({ distance: placement.at, placement }))
      .sort((a, b) => a.distance - b.distance);
    expect(findUnfair(placements), c.id).toBeNull();
  }
});

test('joined routes are fair over 2000 seeds', () => {
  const unfair: number[] = [];
  for (let seed = 0; seed < 2000; seed++) {
    if (findUnfair(generateRoute(seed).placements)) unfair.push(seed);
  }
  expect(unfair).toEqual([]);
});
