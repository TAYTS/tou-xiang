// Hazard effects: blast flash, sparks, red paper, smoke and dust.
// Everything is a fixed pool of instances made up front. Reads sim state and events only.

import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  DynamicDrawUsage,
  Euler,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import type { FrameState, ObstacleView, SimEvent } from '../sim/types';
import {
  laneX,
  BLAST_FX_SPEED,
  BLAST_PAPER,
  BLAST_PUFFS,
  BLAST_SPARKS,
  CRACKLE_PAPER,
  CRACKLE_S,
  CRACKLE_SPARKS,
  DUST_PUFF_DRIFT,
  DUST_PUFF_LIFE_S,
  DUST_PUFF_SIZE,
  DUST_PUFF_SPREAD,
  DUST_PUFFS,
  FLASH_GLOW,
  FLASH_GROWTH,
  FLASH_OPACITY,
  FIRECRACKER_FUSE,
  FLASH_RADIUS,
  FLASH_S,
  FLASH_Y,
  PALE_SPARK_GLOW,
  PAPER_END_SCALE,
  PAPER_GRAVITY,
  PAPER_TUMBLE,
  PUFF_END_SCALE,
  PUFF_GRAVITY,
  PUFF_OPACITY,
  SMOKE_PUFF_DRIFT,
  SMOKE_PUFF_LIFE_S,
  SMOKE_PUFF_SIZE,
  SMOKE_PUFF_SPREAD,
  SMOKE_S,
  SPARK_END_SCALE,
  SPARK_GLOW,
  SPARK_GRAVITY,
} from './config';
import { PALETTE, PLACEHOLDER } from './palette';

const FLASHES = 8; // pool size

interface Particles {
  readonly mesh: InstancedMesh;
  /** `size` is the start edge length; the particle ends at `size * grow`. */
  spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    color: Color,
  ): void;
  update(dt: number): void;
  clear(): void;
}

function instanced(geometry: BufferGeometry, material: Material, count: number): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false; // instances move; the cached bounds would be stale
  mesh.count = 0;
  return mesh;
}

/** A ring buffer of particles: the oldest is overwritten when it is full. */
function createParticles(
  geometry: BufferGeometry,
  material: Material,
  capacity: number,
  gravity: number,
  grow: number,
  tumble: number,
): Particles {
  const mesh = instanced(geometry, material, capacity);
  // x, y, z, vx, vy, vz, age, life, size
  const STRIDE = 9;
  const data = new Float32Array(capacity * STRIDE);
  const colors = new Float32Array(capacity * 3);
  let next = 0;

  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const euler = new Euler();
  const rotation = new Quaternion();
  const color = new Color();
  mesh.setColorAt(0, color); // creates the colour buffer before the first frame
  mesh.instanceColor!.setUsage(DynamicDrawUsage);

  return {
    mesh,
    spawn(x, y, z, vx, vy, vz, life, size, tint) {
      const i = next * STRIDE;
      data[i] = x;
      data[i + 1] = y;
      data[i + 2] = z;
      data[i + 3] = vx;
      data[i + 4] = vy;
      data[i + 5] = vz;
      data[i + 6] = 0;
      data[i + 7] = life;
      data[i + 8] = size;
      tint.toArray(colors, next * 3);
      next = (next + 1) % capacity;
    },
    update(dt) {
      let live = 0;
      for (let p = 0; p < capacity; p++) {
        const i = p * STRIDE;
        const life = data[i + 7]!;
        const age = data[i + 6]! + dt;
        if (age >= life) {
          data[i + 7] = 0;
          continue;
        }
        data[i + 6] = age;
        data[i + 4]! -= gravity * dt;
        data[i]! += data[i + 3]! * dt;
        data[i + 1]! += data[i + 4]! * dt;
        data[i + 2]! += data[i + 5]! * dt;
        if (data[i + 1]! < 0.03) {
          // rest on the ground
          data[i + 1] = 0.03;
          data[i + 3] = data[i + 4] = data[i + 5] = 0;
        }
        const t = age / life;
        // Grows to `grow`, then shrinks away over the last third.
        const size = data[i + 8]! * (1 + (grow - 1) * t) * Math.min(1, (1 - t) * 3);
        position.set(data[i]!, data[i + 1]!, data[i + 2]!);
        scale.setScalar(size);
        euler.set(age * tumble + p, age * tumble * 0.7 + p, p);
        matrix.compose(position, rotation.setFromEuler(euler), scale);
        mesh.setMatrixAt(live, matrix);
        mesh.setColorAt(live, color.fromArray(colors, p * 3));
        live++;
      }
      mesh.count = live;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    },
    clear() {
      data.fill(0);
      mesh.count = 0;
    },
  };
}

interface Fx {
  readonly group: Group;
  /** Call after every sim step, as events last one step. */
  handle(events: readonly SimEvent[], obstacles: readonly ObstacleView[]): void;
  /** Call once per frame; `dt` is the frame time in seconds. */
  update(state: FrameState, dt: number): void;
  reset(): void;
}

export function createFx(): Fx {
  const group = new Group();

  // Colours above 1 pass the bloom threshold.
  const sparkColors = [
    new Color(PLACEHOLDER.spark_yellow).multiplyScalar(SPARK_GLOW),
    new Color(PLACEHOLDER.spark_orange).multiplyScalar(SPARK_GLOW),
    new Color(PLACEHOLDER.spark_white).multiplyScalar(PALE_SPARK_GLOW),
  ];
  const paperColors = [
    new Color(PALETTE.lantern_red),
    new Color(PALETTE.deep_red),
    new Color(PALETTE.gold),
  ];
  const smokeColor = new Color(PLACEHOLDER.smoke_grey);
  const dustColor = new Color(PLACEHOLDER.dust_tan);
  const flashColor = new Color(PLACEHOLDER.flash_orange).multiplyScalar(FLASH_GLOW);

  // Capacities are pool sizes; a full pool overwrites its oldest particle.
  const sparks = createParticles(
    new BoxGeometry(1, 1, 1),
    new MeshBasicMaterial(),
    256,
    SPARK_GRAVITY,
    SPARK_END_SCALE,
    0,
  );
  const paper = createParticles(
    new BoxGeometry(1, 0.15, 0.7),
    new MeshBasicMaterial(),
    192,
    PAPER_GRAVITY,
    PAPER_END_SCALE,
    PAPER_TUMBLE,
  );
  const puffs = createParticles(
    new IcosahedronGeometry(0.5, 1),
    new MeshBasicMaterial({ transparent: true, opacity: PUFF_OPACITY, depthWrite: false }),
    160,
    PUFF_GRAVITY,
    PUFF_END_SCALE,
    0,
  );

  const flashes = instanced(
    new IcosahedronGeometry(1, 2),
    new MeshBasicMaterial({
      transparent: true,
      opacity: FLASH_OPACITY,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
    FLASHES,
  );
  puffs.mesh.name = 'smoke';
  flashes.setColorAt(0, flashColor);
  group.add(flashes, sparks.mesh, paper.mesh, puffs.mesh);

  const matrix = new Matrix4();
  let crackleS = 0;

  const rand = (min: number, max: number) => min + Math.random() * (max - min);
  const pick = (list: readonly Color[]) => list[(Math.random() * list.length) | 0]!;

  // Sideways spread is kept small: what flies must not look like it covers the open lane.
  function burst(x: number, z: number, count: number, paperCount: number): void {
    for (let i = 0; i < count; i++) {
      sparks.spawn(
        x + rand(-0.3, 0.3),
        rand(0.1, 0.5),
        z + rand(-0.6, 0.6),
        rand(-0.6, 0.6),
        rand(1, 4.5),
        rand(-2.5, 2.5),
        rand(0.2, 0.5),
        rand(0.05, 0.11),
        pick(sparkColors),
      );
    }
    for (let i = 0; i < paperCount; i++) {
      paper.spawn(
        x + rand(-0.3, 0.3),
        rand(0.2, 0.6),
        z + rand(-0.6, 0.6),
        rand(-0.2, 0.2),
        rand(1.5, 4),
        rand(-2, 2),
        rand(0.9, 1.8),
        rand(0.09, 0.16),
        pick(paperColors),
      );
    }
  }

  function puff(
    x: number,
    z: number,
    count: number,
    size: number,
    color: Color,
    life: number,
    spread: number,
    drift: number,
  ): void {
    for (let i = 0; i < count; i++) {
      puffs.spawn(
        x + rand(-spread, spread),
        rand(0.1, 0.3),
        z + rand(-0.6, 0.6),
        rand(-drift, drift),
        rand(0.2, 0.7),
        rand(-0.5, 0.5),
        life * rand(0.7, 1.3),
        size * rand(0.7, 1.3),
        color,
      );
    }
  }

  /** One puff of firecracker smoke. */
  function trail(x: number, z: number): void {
    puff(
      x,
      z,
      1,
      SMOKE_PUFF_SIZE,
      smokeColor,
      SMOKE_PUFF_LIFE_S,
      SMOKE_PUFF_SPREAD,
      SMOKE_PUFF_DRIFT,
    );
  }

  function byId(obstacles: readonly ObstacleView[], id: number): ObstacleView | null {
    for (let i = 0; i < obstacles.length; i++) {
      if (obstacles[i]!.id === id) return obstacles[i]!;
    }
    return null;
  }

  return {
    group,
    handle(events, obstacles) {
      for (let e = 0; e < events.length; e++) {
        const event = events[e]!;
        if (event.type !== 'blast' && event.type !== 'lion_step') continue;
        if (event.type === 'lion_step' && event.step === 'shake') continue;
        const o = byId(obstacles, event.obstacleId);
        if (!o) continue;
        for (let l = 0; l < o.lanes.length; l++) {
          const x = laneX(o.lanes[l]!);
          if (event.type === 'blast') {
            burst(x, o.distance, BLAST_SPARKS, BLAST_PAPER);
            puff(
              x,
              o.distance,
              BLAST_PUFFS,
              SMOKE_PUFF_SIZE,
              smokeColor,
              SMOKE_PUFF_LIFE_S,
              SMOKE_PUFF_SPREAD,
              SMOKE_PUFF_DRIFT,
            );
          } else {
            puff(
              x,
              o.distance,
              DUST_PUFFS,
              DUST_PUFF_SIZE,
              dustColor,
              DUST_PUFF_LIFE_S,
              DUST_PUFF_SPREAD,
              DUST_PUFF_DRIFT,
            );
          }
        }
      }
    },
    update(state, dt) {
      crackleS += dt;
      const crackle = crackleS >= CRACKLE_S;
      if (crackle) crackleS %= CRACKLE_S;

      let flashCount = 0;
      const { obstacles } = state;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i]!;
        if (o.kind !== 'firecracker') continue;
        for (let l = 0; l < o.lanes.length; l++) {
          const x = laneX(o.lanes[l]!);
          if (o.phase === 'fuse') {
            if (crackle) {
              sparks.spawn(
                x + FIRECRACKER_FUSE.x + rand(-0.06, 0.06),
                FIRECRACKER_FUSE.y,
                o.distance + FIRECRACKER_FUSE.z + rand(-0.06, 0.06),
                rand(-1, 1),
                rand(1, 2.5),
                rand(-1, 1),
                rand(0.15, 0.35),
                0.05,
                pick(sparkColors),
              );
            }
          } else if (o.phase === 'blast') {
            if (crackle) {
              burst(x, o.distance, CRACKLE_SPARKS, CRACKLE_PAPER);
              trail(x, o.distance);
            }
            if (o.phaseT < FLASH_S && flashCount < FLASHES) {
              const r = FLASH_RADIUS + FLASH_GROWTH * (o.phaseT / FLASH_S);
              matrix.makeScale(r, r, r).setPosition(x, FLASH_Y, o.distance);
              flashes.setMatrixAt(flashCount++, matrix);
            }
          } else if (o.phase === 'smoke' && o.phaseT < SMOKE_S && crackle) {
            trail(x, o.distance);
          }
        }
      }
      for (let i = 0; i < flashCount; i++) flashes.setColorAt(i, flashColor);
      flashes.count = flashCount;
      flashes.instanceMatrix.needsUpdate = true;

      sparks.update(dt * BLAST_FX_SPEED);
      paper.update(dt * BLAST_FX_SPEED);
      puffs.update(dt);
    },
    reset() {
      crackleS = 0;
      flashes.count = 0;
      sparks.clear();
      paper.clear();
      puffs.clear();
    },
  };
}
