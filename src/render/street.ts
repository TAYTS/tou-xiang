// The street: the road kit, the shophouses, their lanterns, the odd kopitiam corner and the
// lanterns strung across. Everything is built before the run. As the camera passes, only
// the instance matrices of a few InstancedMeshes are rewritten, so nothing is created or
// loaded while running. The houses, props and strings of a piece come from its number alone,
// so a piece looks the same whenever it is drawn.

import {
  CatmullRomCurve3,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Mesh,
  type Object3D,
} from 'three';
import {
  CAMERA_BACK,
  FOG_FAR,
  HOOK_X,
  HOOK_Y,
  HOOK_Z,
  HOUSES_PER_SIDE,
  HOUSE_WIDTH,
  KOPI_MIN_GAP_PIECES,
  LANTERN_EVERY,
  KOPI_STOOL_ANGLES,
  KOPI_STOOL_RADIUS,
  KOPI_STOOL_TURNS,
  KOPI_X,
  LAYOUT_PIECES,
  PIECE_COUNT,
  PIECE_LENGTH,
  SHADOW_REACH,
  STREET_LANTERN_GLOW,
  STRING_ANCHOR_X,
  STRING_ANCHOR_Y,
  STRING_AT,
  STRING_BALL_DROP,
  STRING_BALL_GLOW,
  STRING_BALL_RADIUS,
  STRING_BALLS,
  STRING_CORD_RADIUS,
  STRING_SAG,
  WALL_X,
  YUANBAO_EVERY,
} from './config';
import { PALETTE } from './palette';

/** What a loaded .glb gives: a scene with one mesh in it. */
interface Model {
  readonly scene: Object3D;
}

export interface StreetModels {
  /** The 20 m road, z from 0 to PIECE_LENGTH. */
  readonly chunk: Model;
  /** The four shophouse fronts, a to d. */
  readonly houses: readonly [Model, Model, Model, Model];
  /** Origin at the top of the cord. */
  readonly lanternRed: Model;
  readonly lanternYuanbao: Model;
  readonly stool: Model;
  readonly table: Model;
}

export interface Street {
  readonly group: Group;
  /**
   * `distance` is the player's distance along the street. No piece is shown from `end`
   * on, where the temple stands; pieces are PIECE_LENGTH long, as route chunks are.
   */
  update(distance: number, end: number): void;
  /** Puts the street back at the start of the run. */
  reset(): void;
}

// --- What stands where: stable functions of the piece number ---

/** A number in [0, 2^32) from two integers: stable, with no neighbour looking like another. */
function hash(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}

/** The slot of a piece in the layout tables; also for the piece before the start. */
function slotOf(piece: number): number {
  return ((piece % LAYOUT_PIECES) + LAYOUT_PIECES) % LAYOUT_PIECES;
}

const HOUSE_COUNT = LAYOUT_PIECES * HOUSES_PER_SIDE;

/** The house variant (0 to 3) of each house, for each side: a house never looks like the one before it. */
const HOUSE_VARIANT: readonly [Uint8Array, Uint8Array] = [
  new Uint8Array(HOUSE_COUNT),
  new Uint8Array(HOUSE_COUNT),
];
for (let side = 0; side < 2; side++) {
  const variants = HOUSE_VARIANT[side]!;
  variants[0] = hash(0, side) % 4;
  for (let i = 1; i < HOUSE_COUNT; i++) {
    variants[i] = (variants[i - 1]! + 1 + (hash(i, side) % 3)) % 4;
  }
}

/** Pieces with a kopitiam corner: the gaps between them are 40 m or 60 m. */
const KOPI_PIECE = new Uint8Array(LAYOUT_PIECES);
for (let p = KOPI_MIN_GAP_PIECES + (hash(0, 98) % 2); p < LAYOUT_PIECES;) {
  KOPI_PIECE[p] = 1;
  p += KOPI_MIN_GAP_PIECES + (hash(p, 98) % 2);
}

// --- Building the instanced meshes ---

function meshOf(model: Model): Mesh {
  let found: Mesh | null = null;
  model.scene.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    if (found) throw new Error('A street model must be one mesh');
    found = mesh;
  });
  if (!found) throw new Error('A street model has no mesh');
  return found;
}

function glowing(material: Material): Material {
  const glow = material.clone() as Material & {
    isMeshStandardMaterial?: boolean;
    emissive: Color;
    emissiveMap: unknown;
    emissiveIntensity: number;
    map: unknown;
  };
  if (glow.isMeshStandardMaterial) {
    glow.emissive.setRGB(1, 1, 1);
    glow.emissiveMap = glow.map;
    glow.emissiveIntensity = STREET_LANTERN_GLOW;
  }
  return glow;
}

function instanced(
  name: string,
  geometry: BufferGeometry,
  material: Material,
  capacity: number,
  shadows: 'cast' | 'receive' | 'none',
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.name = name;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  // The instances move about and nearly all of them are in view.
  mesh.frustumCulled = false;
  mesh.castShadow = shadows === 'cast';
  mesh.receiveShadow = shadows !== 'none';
  return mesh;
}

/** The curve of a string across the street: a parabola, lowest in the middle. */
function stringY(x: number): number {
  const u = x / STRING_ANCHOR_X;
  return STRING_ANCHOR_Y - STRING_SAG * (1 - u * u);
}

function cordGeometry(): BufferGeometry {
  const points: Vector3[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const x = -STRING_ANCHOR_X + (2 * STRING_ANCHOR_X * i) / steps;
    points.push(new Vector3(x, stringY(x), 0));
  }
  return new TubeGeometry(new CatmullRomCurve3(points), 24, STRING_CORD_RADIUS, 4, false);
}

export function createStreet(models: StreetModels): Street {
  const group = new Group();

  const chunk = meshOf(models.chunk);
  const houseMeshes = models.houses.map(meshOf);
  const red = meshOf(models.lanternRed);
  const yuanbao = meshOf(models.lanternYuanbao);
  const stool = meshOf(models.stool);
  const table = meshOf(models.table);

  const housesPerPiece = HOUSES_PER_SIDE * 2;
  const road = instanced(
    'street_chunk',
    chunk.geometry,
    chunk.material as Material,
    PIECE_COUNT,
    'receive',
  );
  // The sun is on the -X side, so only the houses there throw shadows onto the road, and
  // only those near the player are inside the shadow map. Two sets of houses keep the others
  // out of the shadow pass, which would draw every instance again.
  const houseSet = (shadows: 'cast' | 'receive') =>
    houseMeshes.map((mesh, i) =>
      instanced(
        `shophouse_${'abcd'[i]}${shadows === 'cast' ? '_shadow' : ''}`,
        mesh.geometry,
        mesh.material as Material,
        PIECE_COUNT * housesPerPiece,
        shadows,
      ),
    );
  const houses = houseSet('receive');
  const shadowHouses = houseSet('cast');
  const redLanterns = instanced(
    'lantern_red',
    red.geometry,
    glowing(red.material as Material),
    PIECE_COUNT * housesPerPiece,
    'none',
  );
  const yuanbaoLanterns = instanced(
    'lantern_yuanbao',
    yuanbao.geometry,
    glowing(yuanbao.material as Material),
    PIECE_COUNT * housesPerPiece,
    'none',
  );
  const stools = instanced(
    'stool',
    stool.geometry,
    stool.material as Material,
    PIECE_COUNT * KOPI_STOOL_ANGLES.length,
    'none',
  );
  const tables = instanced(
    'table_round',
    table.geometry,
    table.material as Material,
    PIECE_COUNT,
    'none',
  );
  const cords = instanced(
    'string_cord',
    cordGeometry(),
    new MeshLambertMaterial({ color: PALETTE.wood_brown }),
    PIECE_COUNT * STRING_AT.length,
    'none',
  );
  const balls = instanced(
    'string_balls',
    new SphereGeometry(STRING_BALL_RADIUS, 8, 5),
    // Above 1, so the balls pass the bloom threshold.
    new MeshBasicMaterial({
      color: new Color(PALETTE.lantern_red).multiplyScalar(STRING_BALL_GLOW),
    }),
    PIECE_COUNT * STRING_AT.length * STRING_BALLS,
    'none',
  );
  const all = [
    road,
    ...houses,
    ...shadowHouses,
    redLanterns,
    yuanbaoLanterns,
    stools,
    tables,
    cords,
    balls,
  ];
  group.add(...all);

  // Ball positions across one string, made once.
  const ballX = new Float32Array(STRING_BALLS);
  const ballY = new Float32Array(STRING_BALLS);
  for (let i = 0; i < STRING_BALLS; i++) {
    ballX[i] = -STRING_ANCHOR_X + (2 * STRING_ANCHOR_X * (i + 1)) / (STRING_BALLS + 1);
    ballY[i] = stringY(ballX[i]!) - STRING_BALL_DROP;
  }

  const matrix = new Matrix4();
  /** Adds an instance turned `yaw` about the vertical axis. */
  function add(mesh: InstancedMesh, yaw: number, x: number, y: number, z: number): void {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    matrix.makeRotationY(yaw);
    matrix.setPosition(x, y, z);
    mesh.setMatrixAt(mesh.count++, matrix);
  }

  // What is drawn along the street, set by show(): z from `zFrom` to `zTo`, and the houses on
  // the sun side up to `zShadow` also go into the shadow map.
  let zFrom = 0;
  let zTo = 0;
  let zShadow = 0;

  function addPiece(piece: number): void {
    const z0 = piece * PIECE_LENGTH;
    const slot = slotOf(piece);
    add(road, 0, 0, 0, z0);

    for (let side = 0; side < 2; side++) {
      // The +X side is as the model was built (facing -X); the other side is the same
      // model turned half a circle, never mirrored: that would write the signs backwards.
      const sign = side === 0 ? 1 : -1;
      const yaw = side === 0 ? 0 : Math.PI;
      for (let k = 0; k < HOUSES_PER_SIDE; k++) {
        const index = slot * HOUSES_PER_SIDE + k;
        const zc = z0 + HOUSE_WIDTH * (k + 0.5);
        if (zc + HOUSE_WIDTH / 2 < zFrom || zc - HOUSE_WIDTH / 2 > zTo) continue;
        const set = side === 1 && zc < zShadow ? shadowHouses : houses;
        add(set[HOUSE_VARIANT[side]![index]!]!, yaw, sign * WALL_X, 0, zc);
        // Every LANTERN_EVERY-th hook holds a lantern, at a fixed interval; of those, every YUANBAO_EVERY-th is a 元宝 cluster.
        // A hook and the one across the street (the turned house one step before, whose hook
        // is at the same z) share one key, so the lanterns hang in matching pairs.
        const pair =
          (((piece * HOUSES_PER_SIDE + k + side) % HOUSE_COUNT) + HOUSE_COUNT) % HOUSE_COUNT;
        if (pair % LANTERN_EVERY !== 0) continue;
        const lantern =
          (pair / LANTERN_EVERY) % YUANBAO_EVERY === YUANBAO_EVERY - 1
            ? yuanbaoLanterns
            : redLanterns;
        add(lantern, 0, sign * (WALL_X + HOOK_X), HOOK_Y, zc + sign * HOOK_Z);
      }
    }

    const kopiZ = z0 + HOUSE_WIDTH * (1 + (hash(slot, 96) % (HOUSES_PER_SIDE - 1)));
    if (KOPI_PIECE[slot] && kopiZ >= zFrom && kopiZ <= zTo) {
      const sign = hash(slot, 97) % 2 === 0 ? 1 : -1;
      // On a boundary between two houses.
      const z = kopiZ;
      const x = sign * KOPI_X;
      add(tables, 0, x, 0, z);
      for (let i = 0; i < KOPI_STOOL_ANGLES.length; i++) {
        const angle = (KOPI_STOOL_ANGLES[i]! * Math.PI) / 180;
        const turn = (KOPI_STOOL_TURNS[i]! * Math.PI) / 180;
        add(
          stools,
          turn,
          x + KOPI_STOOL_RADIUS * Math.cos(angle) * sign,
          0,
          z + KOPI_STOOL_RADIUS * Math.sin(angle),
        );
      }
    }

    for (let s = 0; s < STRING_AT.length; s++) {
      const z = z0 + STRING_AT[s]!;
      if (z < zFrom || z > zTo) continue;
      add(cords, 0, 0, 0, z);
      for (let i = 0; i < STRING_BALLS; i++) add(balls, 0, ballX[i]!, ballY[i]!, z);
    }
  }

  let step = Number.NaN;
  let shownEnd = Number.NaN;

  /**
   * Draws what a player at `distance` can see: from the camera's piece to where the fog hides
   * the houses. The set only changes when the camera has gone on by one house.
   */
  function show(distance: number, end: number): void {
    const behind = distance - CAMERA_BACK;
    const now = Math.floor(behind / HOUSE_WIDTH);
    if (now === step && end === shownEnd) return;
    step = now;
    shownEnd = end;
    zFrom = now * HOUSE_WIDTH;
    // A house is left out when only its edge would show, in more than 90 % fog.
    zTo = Math.min(zFrom + FOG_FAR - HOUSE_WIDTH, end);
    zShadow = zFrom + SHADOW_REACH;
    for (const mesh of all) mesh.count = 0;
    const lo = Math.floor(zFrom / PIECE_LENGTH);
    const hi = Math.min(lo + PIECE_COUNT - 1, Math.ceil(zTo / PIECE_LENGTH) - 1);
    for (let piece = lo; piece <= hi; piece++) addPiece(piece);
    for (const mesh of all) mesh.instanceMatrix.needsUpdate = true;
  }

  function reset(): void {
    step = Number.NaN; // draws again whatever the next frame wants
    show(0, Number.POSITIVE_INFINITY);
  }
  reset();

  return { group, reset, update: show };
}
