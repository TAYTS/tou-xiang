// Placeholder temple past the end of the route: gate, forecourt with the censer 香炉,
// hall, the joss sticks and the incense smoke. Everything is made once and reused.
// Local z = 0 is the end of the route.

import {
  Color,
  CylinderGeometry,
  DataTexture,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  BufferAttribute,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  CENSER_Z,
  GATE_Z,
  INCENSE_EVERY_S,
  INCENSE_GROWTH,
  INCENSE_LIFE_S,
  INCENSE_OPACITY,
  INCENSE_PUFFS,
  INCENSE_RISE_SPEED,
  INCENSE_SIZE,
  INCENSE_SWAY,
  SAND_Y,
  SMOKE_AT_S,
  STICK_LENGTH,
  STICK_TIP_GLOW,
  TEMPLE_LANTERN_GLOW,
} from './config';
import { PALETTE, PLACEHOLDER } from './palette';
import { box } from './street';

const RED = PLACEHOLDER.temple_red;
const DARK_RED = PALETTE.deep_red;
const GOLD = PALETTE.gold;
const SLATE = PLACEHOLDER.temple_slate;
const RIDGE = PLACEHOLDER.temple_ridge;
const STONE = PLACEHOLDER.temple_stone;
const BRONZE = PLACEHOLDER.bronze;

function paint(geometry: BufferGeometry, hex: number): BufferGeometry {
  const color = new Color(hex);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  return geometry.setAttribute('color', new BufferAttribute(colors, 3));
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

/** A grey tiled roof that looks curved: flat middle, eaves stepping up towards the ends. */
function roof(width: number, depth: number, y: number, z: number): BufferGeometry[] {
  const parts = [
    box(width * 0.56, 0.24, depth, 0, y, z, SLATE),
    box(width * 0.5, 0.2, depth * 0.55, 0, y + 0.22, z, SLATE),
    box(width * 0.54, 0.14, 0.16, 0, y + 0.38, z, RIDGE),
  ];
  const step = width * 0.13;
  for (const side of [-1, 1]) {
    // [centre from the middle, rise, tilt] of the two eave segments and the ridge tip
    const eaves = [
      [width * 0.28 + step / 2, 0.07, 0.2],
      [width * 0.28 + step * 1.4, 0.28, 0.42],
    ] as const;
    for (const [x, rise, tilt] of eaves) {
      parts.push(
        box(step * 1.15, 0.2, depth, 0, 0, 0, SLATE)
          .rotateZ(side * tilt)
          .translate(side * x, y + rise, z),
      );
    }
    parts.push(
      box(width * 0.12, 0.12, 0.14, 0, 0, 0, GOLD)
        .rotateZ(side * 0.55)
        .translate(side * width * 0.31, y + 0.5, z),
    );
  }
  return parts;
}

function groundGeometry(): BufferGeometry {
  return merge([
    box(18, 0.2, 24, 0, -0.1, 12, STONE),
    box(2.6, 0.02, CENSER_Z, 0, 0.005, CENSER_Z / 2, PLACEHOLDER.temple_path), // path to the censer
  ]);
}

function gateGeometry(): BufferGeometry {
  const parts = roof(7.2, 1.5, 4.05, GATE_Z);
  parts.push(box(5.9, 0.45, 0.55, 0, 3.6, GATE_Z, RED));
  parts.push(box(1.6, 0.5, 0.1, 0, 3.6, GATE_Z - 0.32, GOLD)); // name board
  for (const side of [-1, 1]) {
    parts.push(box(0.5, 3.5, 0.5, side * 2.6, 1.75, GATE_Z, RED));
    parts.push(box(0.7, 0.3, 0.7, side * 2.6, 0.15, GATE_Z, RIDGE));
    // Door leaf, open towards the street.
    parts.push(box(0.1, 3, 1.2, side * 2.3, 1.5, GATE_Z - 0.85, DARK_RED));
    for (const y of [1, 1.6, 2.2]) {
      for (const dz of [-0.3, 0.1, 0.5]) {
        parts.push(box(0.14, 0.09, 0.09, side * 2.3, y, GATE_Z - 0.95 + dz, GOLD));
      }
    }
    // Low wall beside the gate, then the forecourt wall.
    parts.push(box(4.2, 1.4, 0.35, side * 4.95, 0.7, GATE_Z, DARK_RED));
    parts.push(box(4.3, 0.18, 0.5, side * 4.95, 1.47, GATE_Z, SLATE));
    parts.push(box(0.35, 2.2, 14, side * 7.1, 1.1, GATE_Z + 7, DARK_RED));
    parts.push(box(0.55, 0.2, 14, side * 7.1, 2.3, GATE_Z + 7, SLATE));
  }
  return merge(parts);
}

function hallGeometry(): BufferGeometry {
  const z = CENSER_Z + 5; // front of the wall
  const parts = [
    box(10, 0.3, 4, 0, 0.15, z + 0.9, RIDGE),
    box(5, 0.15, 0.6, 0, 0.08, z - 1.4, RIDGE), // step
    box(8, 3.7, 2, 0, 2.15, z + 1, PLACEHOLDER.hall_wall),
    ...roof(10, 3.2, 4.25, z + 0.7),
    box(4.4, 0.7, 1.4, 0, 4.85, z + 1, DARK_RED),
    ...roof(6.4, 2, 5.35, z + 1),
  ];
  for (const x of [-3.6, -1.7, 1.7, 3.6]) parts.push(box(0.36, 3.7, 0.36, x, 2.15, z - 0.4, RED));
  for (const side of [-1, 1]) {
    parts.push(box(1.15, 2.8, 0.12, side * 0.6, 1.7, z - 0.04, RED)); // closed red doors
    parts.push(box(0.14, 0.14, 0.08, side * 0.16, 1.6, z - 0.12, GOLD));
    parts.push(box(1.2, 1.2, 0.1, side * 2.65, 2.1, z - 0.03, DARK_RED)); // windows
  }
  return merge(parts);
}

function censerGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [
    box(1.3, 0.16, 1.3, 0, 0.08, 0, RIDGE),
    paint(new CylinderGeometry(0.55, 0.4, 0.5, 16).translate(0, 0.62, 0), BRONZE),
    paint(new CylinderGeometry(0.62, 0.62, 0.1, 16).translate(0, 0.86, 0), GOLD),
    paint(
      new CylinderGeometry(0.5, 0.5, 0.02, 16).translate(0, SAND_Y - 0.01, 0),
      PLACEHOLDER.censer_sand,
    ),
  ];
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    parts.push(box(0.14, 0.3, 0.14, Math.sin(angle) * 0.34, 0.28, Math.cos(angle) * 0.34, BRONZE));
  }
  for (const side of [-1, 1]) parts.push(box(0.12, 0.34, 0.2, side * 0.62, 0.96, 0, BRONZE));
  return merge(parts).translate(0, 0, CENSER_Z);
}

function lanternGeometry(): BufferGeometry {
  const parts = [-1, 1].map((side) =>
    new SphereGeometry(0.3, 12, 10).scale(1, 0.85, 1).translate(side * 3.35, 2.6, GATE_Z - 0.45),
  );
  return merge(parts);
}

/** A soft round dot, white with the alpha fading to the edge. */
function smokeTexture(): DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      data[(y * size + x) * 4 + 3] = Math.round(255 * Math.max(0, 1 - r * r));
    }
  }
  const texture = new DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export interface Temple {
  readonly group: Group;
  /** One per shield. The origin is the foot of the stick; the ending moves them. */
  readonly sticks: readonly Group[];
  /** `t` is seconds since arrival, negative before it. */
  updateSmoke(t: number): void;
}

export function createTemple(): Temple {
  const group = new Group();
  const lit = new MeshLambertMaterial({ vertexColors: true });
  // Colours above 1 pass the bloom threshold.
  const lanternGlow = new MeshBasicMaterial({
    color: new Color(PLACEHOLDER.temple_lantern_glow).multiplyScalar(TEMPLE_LANTERN_GLOW),
  });
  const tipGlow = new MeshBasicMaterial({
    color: new Color(PALETTE.amber_light).multiplyScalar(STICK_TIP_GLOW),
  });

  const ground = new Mesh(groundGeometry(), lit);
  ground.receiveShadow = true;
  group.add(ground);
  for (const geometry of [gateGeometry(), hallGeometry(), censerGeometry()]) {
    const mesh = new Mesh(geometry, lit);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.add(new Mesh(lanternGeometry(), lanternGlow));

  const shaft = merge([
    box(0.035, STICK_LENGTH * 0.65, 0.035, 0, STICK_LENGTH * 0.675, 0, PALETTE.skin_tan),
    box(0.035, STICK_LENGTH * 0.35, 0.035, 0, STICK_LENGTH * 0.175, 0, PALETTE.lantern_red),
  ]);
  const tip = new SphereGeometry(0.04, 8, 6).translate(0, STICK_LENGTH, 0);
  const sticks = [0, 1, 2].map(() => {
    const stick = new Group();
    stick.add(new Mesh(shaft, lit), new Mesh(tip, tipGlow));
    stick.visible = false;
    group.add(stick);
    return stick;
  });

  const map = smokeTexture();
  const puffs: Sprite[] = [];
  for (let i = 0; i < INCENSE_PUFFS; i++) {
    const puff = new Sprite(
      new SpriteMaterial({
        map,
        color: PLACEHOLDER.incense_smoke,
        transparent: true,
        depthWrite: false,
      }),
    );
    puff.visible = false;
    puffs.push(puff);
    group.add(puff);
  }

  return {
    group,
    sticks,
    updateSmoke(t) {
      for (let i = 0; i < INCENSE_PUFFS; i++) {
        const puff = puffs[i]!;
        let age = t - SMOKE_AT_S - i * INCENSE_EVERY_S;
        if (age >= 0) age %= INCENSE_PUFFS * INCENSE_EVERY_S;
        puff.visible = age >= 0 && age < INCENSE_LIFE_S;
        if (!puff.visible) continue;
        puff.position.set(
          Math.sin(age * 2.2 + i) * INCENSE_SWAY * age,
          SAND_Y + STICK_LENGTH + age * INCENSE_RISE_SPEED,
          CENSER_Z + Math.cos(age * 1.7 + i * 2) * INCENSE_SWAY * age,
        );
        puff.scale.setScalar(INCENSE_SIZE + age * INCENSE_GROWTH);
        puff.material.opacity = INCENSE_OPACITY * Math.sin((Math.PI * age) / INCENSE_LIFE_S);
      }
    },
  };
}
