// "Is there always a lane you can reach in time?"

import type { Placement } from './chunks';
import type { RoutePlacement } from './track';
import { HIT_DEPTH_M, LANE_CHANGE_S, START_LANE, TOP_SPEED } from './tuning';
import type { Lane } from './types';

const LANES: readonly Lane[] = [0, 1, 2];
const EPSILON = 1e-9;

/** Obstacles whose hit zones overlap or touch, chained. */
interface Row {
  readonly start: number;
  readonly end: number;
  readonly open: readonly Lane[];
}

interface Unfair {
  readonly row: number; // index of the row that cannot be passed
  readonly fromLane: Lane | null; // null: the row has no open lane at all
}

/** The lanes an obstacle covers in its final position. */
function finalLanes(p: Placement): readonly Lane[] {
  switch (p.kind) {
    case 'firecracker':
      return p.lanes;
    case 'dancer':
      return [p.toLane];
    case 'lion':
      return p.lock === 'left' ? [0, 1] : [1, 2];
    default:
      return [p.lane];
  }
}

/** `placements` must be sorted by distance. */
function buildRows(placements: readonly RoutePlacement[]): Row[] {
  // Zones differ in depth, so sort by zone start rather than by centre.
  const zones = placements
    .map(({ distance, placement }) => {
      const half = HIT_DEPTH_M[placement.kind] / 2;
      return { start: distance - half, end: distance + half, lanes: finalLanes(placement) };
    })
    .sort((a, b) => a.start - b.start);

  const rows: { start: number; end: number; open: Lane[] }[] = [];
  for (const zone of zones) {
    let row = rows[rows.length - 1];
    if (!row || zone.start > row.end + EPSILON) {
      row = { start: zone.start, end: zone.end, open: [...LANES] };
      rows.push(row);
    }
    row.end = Math.max(row.end, zone.end);
    row.open = row.open.filter((lane) => !zone.lanes.includes(lane));
  }
  return rows;
}

/** Returns the first problem, or null if the street is fair. */
export function findUnfair(placements: readonly RoutePlacement[]): Unfair | null {
  const rows = buildRows(placements);
  let fromLanes: readonly Lane[] = [START_LANE];
  let previousEnd = 0;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    if (row.open.length === 0) return { row: i, fromLane: null };
    const timeS = (row.start - previousEnd) / TOP_SPEED;
    for (const from of fromLanes) {
      const reachable = row.open.some(
        (to) => Math.abs(from - to) * LANE_CHANGE_S <= timeS + EPSILON,
      );
      if (!reachable) return { row: i, fromLane: from };
    }
    fromLanes = row.open;
    previousEnd = row.end;
  }
  return null;
}
