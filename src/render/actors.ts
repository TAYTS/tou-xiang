// Placeholder actors: firecrackers (InstancedMeshes, so nothing is created while running)
// and the dancer's speech bubble; the street characters, the dancers and the lions are models. Reads sim state only.

import {
  CanvasTexture,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { FrameState, SimEvent } from '../sim/types';
import { BUBBLE_HEIGHT, BUBBLE_WIDTH, BUBBLE_Y, laneX } from './config';
import { createCrowd, type CrowdModels, type Model } from './crowd';
import { createDancers, dancerX } from './dancer';
import { createLions } from './lions';
import { css, PALETTE, PLACEHOLDER } from './palette';
import { box } from './street';

// Pool sizes: capacity only, with room to spare.
const POOL_SIZE = 48;
const BUBBLES = 4;

export interface ActorModels extends CrowdModels {
  readonly dancer: Model;
  readonly lion: Model;
}

// A string of red crackers lying across one lane.
function crackerGeometry() {
  const parts = [box(1.1, 0.04, 0.04, 0, 0.1, 0, PALETTE.gold)];
  for (let i = -3; i <= 3; i++) {
    parts.push(
      box(0.09, 0.14, 0.34, i * 0.16, 0.08, i % 2 === 0 ? 0.1 : -0.1, PALETTE.lantern_red),
    );
  }
  return mergeGeometries(parts);
}

/** "闪身步!" with an arrow pointing the way of the slide; `dir` -1 is screen left. */
function bubbleTexture(dir: -1 | 1): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d')!;
  g.fillStyle = css(PLACEHOLDER.bubble_paper);
  g.strokeStyle = css(PALETTE.deep_red);
  g.lineWidth = 12;
  g.beginPath();
  g.roundRect(8, 8, 496, 208, 40);
  g.fill();
  g.stroke();
  g.beginPath(); // tail
  g.moveTo(226, 213);
  g.lineTo(256, 250);
  g.lineTo(286, 213);
  g.fill();
  g.fillStyle = css(PALETTE.deep_red);
  g.font = '900 96px system-ui, "PingFang SC", "Noto Sans SC", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('闪身步!', 256, 74);
  // arrow
  g.translate(256, 164);
  g.scale(dir, 1);
  g.beginPath();
  g.moveTo(-120, -18);
  g.lineTo(40, -18);
  g.lineTo(40, -44);
  g.lineTo(130, 0);
  g.lineTo(40, 44);
  g.lineTo(40, 18);
  g.lineTo(-120, 18);
  g.closePath();
  g.fill();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

interface Actors {
  readonly group: Group;
  /** Call after every sim step with its events. */
  handle(events: readonly SimEvent[]): void;
  update(state: FrameState, dt: number): void;
  reset(): void;
}

export function createActors(models: ActorModels): Actors {
  const group = new Group();
  const crowd = createCrowd(models);
  group.add(crowd.group);
  const dancers = createDancers(models.dancer);
  group.add(dancers.group);
  const lions = createLions(models.lion);
  group.add(lions.group);
  const matrix = new Matrix4();

  const meshes: InstancedMesh[] = [];
  function createPool(geometry: InstancedMesh['geometry'], material: MeshLambertMaterial) {
    const pool = new InstancedMesh(geometry, material, POOL_SIZE);
    pool.count = 0;
    pool.castShadow = true;
    pool.frustumCulled = false; // instances move; the cached bounds would be stale
    meshes.push(pool);
    group.add(pool);
    return pool;
  }

  const painted = new MeshLambertMaterial({ vertexColors: true });
  const crackers = createPool(crackerGeometry(), painted);

  const bubbleMaterials = ([-1, 1] as const).map(
    (dir) => new SpriteMaterial({ map: bubbleTexture(dir), depthTest: false, fog: false }),
  );
  const bubbles: Sprite[] = [];
  for (let i = 0; i < BUBBLES; i++) {
    const bubble = new Sprite(bubbleMaterials[0]);
    bubble.scale.set(BUBBLE_WIDTH, BUBBLE_HEIGHT, 1);
    bubble.renderOrder = 10;
    bubble.visible = false;
    bubbles.push(bubble);
    group.add(bubble);
  }

  function place(pool: InstancedMesh, x: number, y: number, z: number, yaw: number): void {
    if (pool.count >= POOL_SIZE) return;
    matrix.makeRotationY(yaw).setPosition(x, y, z);
    pool.setMatrixAt(pool.count++, matrix);
  }

  return {
    group,
    handle(events) {
      lions.handle(events);
    },
    update(state, dt) {
      for (let i = 0; i < meshes.length; i++) meshes[i]!.count = 0;

      let bubbleCount = 0;
      const { obstacles } = state;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i]!;
        if (o.kind === 'firecracker') {
          // Gone once it has blown up.
          if (o.phase !== 'idle' && o.phase !== 'fuse') continue;
          for (let l = 0; l < o.lanes.length; l++) {
            place(crackers, laneX(o.lanes[l]!), 0, o.distance, 0);
          }
        } else if (o.kind === 'dancer' && o.phase === 'shout' && bubbleCount < BUBBLES) {
          const bubble = bubbles[bubbleCount++]!;
          // Lane numbers grow towards screen right.
          bubble.material = bubbleMaterials[o.toLane! < o.lanes[0]! ? 0 : 1]!;
          bubble.position.set(dancerX(o), BUBBLE_Y, o.distance);
          bubble.visible = true;
        }
      }
      crowd.update(obstacles, state.distance, dt);
      dancers.update(obstacles, state.distance);
      lions.update(obstacles, state.distance, state.time, dt);
      for (let i = 0; i < meshes.length; i++) meshes[i]!.instanceMatrix.needsUpdate = true;
      for (let i = bubbleCount; i < BUBBLES; i++) bubbles[i]!.visible = false;
    },
    reset() {
      lions.reset();
    },
  };
}
