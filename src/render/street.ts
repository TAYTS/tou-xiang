// Grey placeholder street: PIECE_COUNT copies of one 20 m piece, moved to the front
// as the camera passes them. Geometry and materials are shared by all copies.

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  CAMERA_BACK,
  LANE_WIDTH,
  PIECE_COUNT,
  PIECE_LENGTH,
  ROAD_HALF_WIDTH,
  WALL_X,
} from './config';
import { PLACEHOLDER } from './palette';

/** A box with a flat vertex colour, centred at (x, y, z). */
export function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  hex: number,
): BufferGeometry {
  const geometry = new BoxGeometry(w, h, d).translate(x, y, z);
  const color = new Color(hex);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

// Piece space: z runs from 0 to PIECE_LENGTH.
function groundGeometry(): BufferGeometry {
  const mid = PIECE_LENGTH / 2;
  const sidewalk = WALL_X - ROAD_HALF_WIDTH;
  const parts = [box(ROAD_HALF_WIDTH * 2, 0.2, PIECE_LENGTH, 0, -0.1, mid, PLACEHOLDER.road_grey)];
  for (const side of [-1, 1]) {
    const x = side * (ROAD_HALF_WIDTH + sidewalk / 2);
    parts.push(box(sidewalk, 0.3, PIECE_LENGTH, x, -0.08, mid, PLACEHOLDER.sidewalk_grey));
    for (let z = 1; z < PIECE_LENGTH; z += 4) {
      parts.push(box(0.08, 0.02, 2, (side * LANE_WIDTH) / 2, 0, z, PLACEHOLDER.lane_dash_grey));
    }
  }
  return merge(parts);
}

function buildingGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  // [length along the street, height, grey] per shophouse; lengths add up to PIECE_LENGTH.
  const sides: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
    [
      [7, 4.2, PLACEHOLDER.house_grey_1],
      [6, 3.6, PLACEHOLDER.house_grey_2],
      [7, 4.6, PLACEHOLDER.house_grey_3],
    ],
    [
      [5, 3.8, PLACEHOLDER.house_grey_4],
      [8, 4.5, PLACEHOLDER.house_grey_5],
      [7, 3.5, PLACEHOLDER.house_grey_6],
    ],
  ];
  sides.forEach((houses, i) => {
    const side = i === 0 ? -1 : 1;
    let z = 0;
    for (const [length, height, grey] of houses) {
      const mid = z + length / 2;
      parts.push(box(2, height, length - 0.3, side * (WALL_X + 1), height / 2, mid, grey));
      parts.push(
        box(2.6, 0.25, length - 0.1, side * (WALL_X + 0.9), height, mid, PLACEHOLDER.cornice_grey),
      );
      // awning and pillar of the five-foot way
      parts.push(
        box(0.7, 0.12, length - 0.6, side * (WALL_X - 0.35), 2.3, mid, PLACEHOLDER.awning_grey),
      );
      parts.push(
        box(0.18, 2.3, 0.18, side * (WALL_X - 0.6), 1.15, z + 0.5, PLACEHOLDER.pillar_grey),
      );
      z += length;
    }
  });
  return merge(parts);
}

/** Glowing placeholders, so there is something for the bloom to work on. */
function lanternGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let z = 2.5; z < PIECE_LENGTH; z += 5) {
    for (const side of [-1, 1]) {
      parts.push(new SphereGeometry(0.18, 10, 8).translate(side * (WALL_X - 0.55), 3, z));
    }
  }
  return merge(parts);
}

interface Street {
  readonly group: Group;
  /**
   * `distance` is the player's distance along the street. No piece is shown from `end`
   * on, where the temple stands; pieces are PIECE_LENGTH long, as route chunks are.
   */
  update(distance: number, end: number): void;
  /** Puts the pieces back at the start of the street. */
  reset(): void;
}

export function createStreet(): Street {
  const lit = new MeshLambertMaterial({ vertexColors: true });
  // Colour above 1 so the lanterns pass the bloom threshold and nothing grey does.
  const glow = new MeshBasicMaterial({
    color: new Color(PLACEHOLDER.street_lantern_glow).multiplyScalar(2.2),
  });
  const ground = groundGeometry();
  const buildings = buildingGeometry();
  const lanterns = lanternGeometry();

  const group = new Group();
  const pieces: Group[] = [];
  for (let i = 0; i < PIECE_COUNT; i++) {
    const piece = new Group();
    const floor = new Mesh(ground, lit);
    floor.receiveShadow = true;
    const houses = new Mesh(buildings, lit);
    houses.castShadow = true;
    houses.receiveShadow = true;
    piece.add(floor, houses, new Mesh(lanterns, glow));
    pieces.push(piece);
    group.add(piece);
  }

  function reset(): void {
    // One piece starts behind the player.
    for (let i = 0; i < pieces.length; i++) pieces[i]!.position.z = (i - 1) * PIECE_LENGTH;
  }
  reset();

  return {
    group,
    reset,
    update(distance, end) {
      const behind = distance - CAMERA_BACK;
      for (let i = 0; i < pieces.length; i++) {
        const piece = pieces[i]!;
        if (piece.position.z + PIECE_LENGTH < behind) {
          piece.position.z += PIECE_COUNT * PIECE_LENGTH;
        }
        piece.visible = piece.position.z < end;
      }
    },
  };
}
