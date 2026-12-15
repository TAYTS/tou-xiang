// Placeholder actors: boxes for obstacles (InstancedMeshes, so nothing is created while running),
// the dancer's speech bubble and a capsule for the player. Reads sim state only.

import {
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HIT_DEPTH_M, SLIDE_S } from '../sim/tuning';
import type { FrameState, ObstacleKind, ObstacleView } from '../sim/types';
import {
  BUBBLE_HEIGHT,
  BUBBLE_WIDTH,
  BUBBLE_Y,
  INVULNERABLE_FLASH_HZ,
  LANE_WIDTH,
  laneX,
  LION_HOP_HEIGHT,
  LION_SHAKE_ANGLE,
  LION_SHAKE_RATE,
  LION_STEP_RATE,
  OBSTACLE_BOX,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
} from './config';
import { css, PALETTE, PLACEHOLDER } from './palette';
import { box } from './street';

// Pool sizes: capacity only, with room to spare.
const POOL_SIZE = 48;
const BUBBLES = 4;
const LION_SLOTS = 64; // far more than the obstacle ids in one live window

type BoxKind = keyof typeof OBSTACLE_BOX;

const BOX_COLOR: Readonly<Record<BoxKind, number>> = {
  child: PLACEHOLDER.child_blue,
  parent_child: PALETTE.jade,
  stall: PALETTE.skin_tan,
  dancer: PLACEHOLDER.dancer_purple,
};

// A wide body on two pairs of legs, with the head towards the player (-Z).
function lionGeometry(body: number, trim: number) {
  return mergeGeometries([
    box(1.2, 0.75, 1.4, 0, 0.85, 0.25, body),
    box(1.22, 0.14, 1.42, 0, 0.55, 0.25, trim),
    box(0.95, 0.85, 0.6, 0, 1.2, -0.65, body),
    box(1.0, 0.16, 0.66, 0, 1.68, -0.65, trim),
    box(0.75, 0.18, 0.2, 0, 0.92, -0.98, trim), // mouth
    box(0.18, 0.18, 0.1, -0.24, 1.36, -0.97, PALETTE.steam_white),
    box(0.18, 0.18, 0.1, 0.24, 1.36, -0.97, PALETTE.steam_white),
    box(0.24, 0.5, 0.24, -0.35, 0.25, -0.2, PALETTE.cloth_dark),
    box(0.24, 0.5, 0.24, 0.35, 0.25, -0.2, PALETTE.cloth_dark),
    box(0.24, 0.5, 0.24, -0.35, 0.25, 0.7, PALETTE.cloth_dark),
    box(0.24, 0.5, 0.24, 0.35, 0.25, 0.7, PALETTE.cloth_dark),
  ]);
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

/** Where the dancer is drawn: it glides from its lane to `toLane` during the slide. */
function dancerX(o: ObstacleView): number {
  if (o.phase === 'done') return laneX(o.toLane!);
  if (o.phase !== 'slide') return laneX(o.lanes[0]!);
  const from = o.lanes[0] === o.toLane ? o.lanes[1]! : o.lanes[0]!;
  const t = Math.min(1, o.phaseT / SLIDE_S);
  return laneX(from) + (laneX(o.toLane!) - laneX(from)) * t * t * (3 - 2 * t);
}

interface Actors {
  readonly group: Group;
  /** Posed by update(); the ending poses it again after that. */
  readonly player: Mesh;
  /** `playerX` and `z` are already smoothed between sim steps. */
  update(state: FrameState, playerX: number, z: number, dt: number): void;
  reset(): void;
}

export function createActors(): Actors {
  const group = new Group();
  const unit = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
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

  const pools = {} as Record<Exclude<ObstacleKind, 'lion'>, InstancedMesh>;
  for (const kind of Object.keys(OBSTACLE_BOX) as BoxKind[]) {
    pools[kind] = createPool(unit, new MeshLambertMaterial({ color: BOX_COLOR[kind] }));
  }
  const painted = new MeshLambertMaterial({ vertexColors: true });
  pools.firecracker = createPool(crackerGeometry(), painted);
  // The left lion of a pair is red, the right one gold.
  const redLion = createPool(lionGeometry(PALETTE.lantern_red, PALETTE.gold), painted);
  const goldLion = createPool(lionGeometry(PALETTE.gold, PALETTE.lantern_red), painted);

  // Drawn middle of each lion pair, so a step is a hop and not a jump.
  const lionX = new Float32Array(LION_SLOTS);
  const lionId = new Int32Array(LION_SLOTS).fill(-1);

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

  function placeLion(o: ObstacleView, dt: number): void {
    const target = (laneX(o.lanes[0]!) + laneX(o.lanes[1]!)) / 2;
    const slot = o.id % LION_SLOTS;
    if (lionId[slot] !== o.id) {
      lionId[slot] = o.id;
      lionX[slot] = target;
    }
    lionX[slot]! += (target - lionX[slot]!) * (1 - Math.exp(-LION_STEP_RATE * dt));
    const x = lionX[slot]!;
    const hop = (Math.min(Math.abs(target - x), LANE_WIDTH / 2) / LANE_WIDTH) * LION_HOP_HEIGHT;
    const yaw = o.phase === 'shake' ? Math.sin(o.phaseT * LION_SHAKE_RATE) * LION_SHAKE_ANGLE : 0;
    place(redLion, x + LANE_WIDTH / 2, hop, o.distance, yaw); // +x is screen left
    place(goldLion, x - LANE_WIDTH / 2, hop, o.distance, yaw);
  }

  const player = new Mesh(
    new CapsuleGeometry(PLAYER_RADIUS, PLAYER_HEIGHT - 2 * PLAYER_RADIUS, 4, 12),
    new MeshLambertMaterial({ color: PLACEHOLDER.player_grey }),
  );
  player.castShadow = true;
  group.add(player);

  return {
    group,
    player,
    update(state, playerX, z, dt) {
      for (let i = 0; i < meshes.length; i++) meshes[i]!.count = 0;

      let bubbleCount = 0;
      const { obstacles } = state;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i]!;
        if (o.kind === 'lion') {
          placeLion(o, dt);
        } else if (o.kind === 'firecracker') {
          // Gone once it has blown up.
          if (o.phase !== 'idle' && o.phase !== 'fuse') continue;
          for (let l = 0; l < o.lanes.length; l++) {
            place(pools.firecracker, laneX(o.lanes[l]!), 0, o.distance, 0);
          }
        } else {
          const pool = pools[o.kind];
          if (pool.count >= POOL_SIZE) continue;
          const { width, height } = OBSTACLE_BOX[o.kind];
          const x = o.kind === 'dancer' ? dancerX(o) : laneX(o.lanes[0]!);
          matrix.makeScale(width, height, HIT_DEPTH_M[o.kind]).setPosition(x, 0, o.distance);
          pool.setMatrixAt(pool.count++, matrix);

          if (o.phase === 'shout' && bubbleCount < BUBBLES) {
            const bubble = bubbles[bubbleCount++]!;
            // Lane numbers grow towards screen right.
            bubble.material = bubbleMaterials[o.toLane! < o.lanes[0]! ? 0 : 1]!;
            bubble.position.set(x, BUBBLE_Y, o.distance);
            bubble.visible = true;
          }
        }
      }
      for (let i = 0; i < meshes.length; i++) meshes[i]!.instanceMatrix.needsUpdate = true;
      for (let i = bubbleCount; i < BUBBLES; i++) bubbles[i]!.visible = false;

      const { status, invulnerableLeft } = state.player;
      const fallen = status === 'fallen';
      player.visible =
        status !== 'invulnerable' ||
        Math.floor(invulnerableLeft * INVULNERABLE_FLASH_HZ * 2) % 2 === 1;
      player.rotation.x = fallen ? Math.PI / 2 : 0;
      player.position.set(playerX, fallen ? PLAYER_RADIUS : PLAYER_HEIGHT / 2, z);
    },
    reset() {
      lionId.fill(-1);
    },
  };
}
