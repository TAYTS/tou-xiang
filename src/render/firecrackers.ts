// The firecracker strings: one InstancedMesh for all of them, one string lying across each lane
// the sim says is covered. Shown while the obstacle is idle or fuse; gone from the frame the sim
// enters blast (the blast effects are fx.ts). Reads sim state only.

import { DynamicDrawUsage, Group, InstancedMesh, Matrix4, type Material, type Mesh } from 'three';
import type { ObstacleView } from '../sim/types';
import { FIRECRACKER_POOL, laneX } from './config';
import type { Model } from './crowd';

interface Firecrackers {
  readonly group: Group;
  /** Places one string per covered lane of each unexploded firecracker obstacle. */
  update(obstacles: readonly ObstacleView[]): void;
}

function meshOf(model: Model): Mesh {
  let found: Mesh | null = null;
  model.scene.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    if (found) throw new Error('The firecracker model must be one mesh');
    found = mesh;
  });
  if (!found) throw new Error('The firecracker model has no mesh');
  return found;
}

export function createFirecrackers(model: Model): Firecrackers {
  const source = meshOf(model);
  const mesh = new InstancedMesh(source.geometry, source.material as Material, FIRECRACKER_POOL);
  mesh.name = 'firecrackers';
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false; // instances move; the cached bounds would be stale
  mesh.castShadow = true;
  const group = new Group();
  group.add(mesh);
  const matrix = new Matrix4();

  return {
    group,
    update(obstacles) {
      let n = 0;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i]!;
        if (o.kind !== 'firecracker' || (o.phase !== 'idle' && o.phase !== 'fuse')) continue;
        for (let l = 0; l < o.lanes.length && n < FIRECRACKER_POOL; l++) {
          // No yaw: the string lies along x and its fuse end points to screen right.
          matrix.makeTranslation(laneX(o.lanes[l]!), 0, o.distance);
          mesh.setMatrixAt(n++, matrix);
        }
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
