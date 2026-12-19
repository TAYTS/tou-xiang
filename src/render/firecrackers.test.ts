import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { createObstacles } from '../sim/obstacles';
import { generateRoute } from '../sim/track';
import { LIVE_BEHIND_M, TOP_SPEED } from '../sim/tuning';
import type { Lane, ObstacleView } from '../sim/types';
import { CROWD_DRAW_AHEAD_M, FIRECRACKER_POOL, laneX } from './config';
import { createFirecrackers } from './firecrackers';
import { createPropModel } from './testRig';

function setup() {
  const firecrackers = createFirecrackers(createPropModel('firecracker'));
  const mesh = firecrackers.group.children[0] as InstancedMesh;
  const matrix = new Matrix4();
  /** Where the drawn strings lie, as [x, z]. */
  const drawn = () =>
    Array.from({ length: mesh.count }, (_, i) => {
      mesh.getMatrixAt(i, matrix);
      const p = new Vector3().setFromMatrixPosition(matrix);
      return [p.x, p.y, p.z];
    });
  return { firecrackers, mesh, drawn };
}

function view(
  id: number,
  phase: ObstacleView['phase'],
  lanes: readonly Lane[],
  distance: number,
): ObstacleView {
  return {
    id,
    kind: 'firecracker',
    variant: null,
    lanes,
    distance,
    phase,
    phaseT: 0,
    toLane: null,
  };
}

test('one string lies across each covered lane, on the ground, in every phase, the blast and the smoke included', () => {
  const { firecrackers, mesh, drawn } = setup();
  for (const phase of ['idle', 'fuse', 'blast', 'smoke'] as const) {
    firecrackers.update([view(1, phase, [0, 1], 40)]);
    expect(mesh.count).toBe(2);
    const [a, b] = drawn();
    expect(a![0]).toBeCloseTo(laneX(0));
    expect(b![0]).toBeCloseTo(laneX(1));
    expect([a![1], a![2], b![1], b![2]]).toEqual([0, 40, 0, 40]);
  }
});

test('the strings stay on the street through the blast and the smoke', () => {
  const { firecrackers, mesh } = setup();
  const obstacles = createObstacles([
    { distance: 40, placement: { kind: 'firecracker', at: 0, lanes: [1, 2], warnS: 0.8 } },
  ]);
  const speed = TOP_SPEED;
  const dt = 1 / 120;
  let blasted = false;
  let sawFuse = false;
  for (let z = 0; z < 60; z += speed * dt) {
    obstacles.update(z, speed, dt, []);
    firecrackers.update(obstacles.live);
    const phase = obstacles.live[0]?.phase;
    if (phase === 'fuse') sawFuse = true;
    if (phase === 'blast') blasted = true;
    // The obstacle only leaves the live window well behind the runner.
    if (obstacles.live.length > 0) expect(mesh.count).toBe(2);
  }
  expect(sawFuse && blasted).toBe(true);
});

test('other obstacles draw no string, and an empty street draws none', () => {
  const { firecrackers, mesh } = setup();
  firecrackers.update([{ ...view(2, 'idle', [1], 30), kind: 'child' }]);
  expect(mesh.count).toBe(0);
  firecrackers.update([]);
  expect(mesh.count).toBe(0);
});

test('the pool never grows, and holds every string of a real run in view', () => {
  const { firecrackers, mesh } = setup();
  let most = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const { placements, length } = generateRoute(seed);
    for (let d = 0; d < length; d += 2) {
      const live: ObstacleView[] = [];
      let lanes = 0;
      placements.forEach((p, id) => {
        if (p.placement.kind !== 'firecracker') return;
        if (p.distance < d - LIVE_BEHIND_M || p.distance > d + CROWD_DRAW_AHEAD_M) return;
        live.push(view(id, 'idle', p.placement.lanes, p.distance));
        lanes += p.placement.lanes.length;
      });
      firecrackers.update(live);
      most = Math.max(most, lanes);
      if (mesh.count !== lanes) throw new Error(`seed ${seed} at ${d}`);
    }
  }
  expect(most).toBeLessThanOrEqual(FIRECRACKER_POOL - 2);
  const many = Array.from({ length: 40 }, (_, i) => view(i, 'idle', [0, 1], i * 3));
  firecrackers.update(many);
  expect(mesh.count).toBe(FIRECRACKER_POOL);
  expect(mesh.instanceMatrix.count).toBe(FIRECRACKER_POOL);
});
