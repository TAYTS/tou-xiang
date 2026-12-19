import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { expect, test } from 'vitest';
import {
  CAMERA_BACK,
  HOUSE_WIDTH,
  HOOK_X,
  HOOK_Y,
  HOOK_Z,
  LANE_WIDTH,
  LANTERN_EVERY,
  PIECE_COUNT,
  PIECE_LENGTH,
  SHADOW_REACH,
  STRING_MIN_HEIGHT,
  WALL_X,
} from './config';
import { createStreet } from './street';

function model(): { scene: Group } {
  const scene = new Group();
  scene.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial()));
  return { scene };
}

function build() {
  const street = createStreet({
    chunk: model(),
    houses: [model(), model(), model(), model()],
    lanternRed: model(),
    lanternYuanbao: model(),
    stool: model(),
    table: model(),
  });
  const meshes = street.group.children as InstancedMesh[];
  const named = (pattern: RegExp) => meshes.filter((m) => pattern.test(m.name));
  return { street, meshes, named };
}

/** Where each drawn instance of the meshes stands, with its matrix elements. */
function instances(list: readonly InstancedMesh[]) {
  const found: { position: Vector3; matrix: Matrix4 }[] = [];
  for (const mesh of list) {
    for (let i = 0; i < mesh.count; i++) {
      const matrix = new Matrix4();
      mesh.getMatrixAt(i, matrix);
      found.push({ position: new Vector3().setFromMatrixPosition(matrix), matrix });
    }
  }
  return found;
}

/** A run: the camera goes along the street from the start to `to` metres in steps. */
function run(street: ReturnType<typeof build>['street'], to: number, each: (d: number) => void) {
  for (let d = 0; d <= to; d += 2.5) {
    street.update(d, 1e9);
    each(d);
  }
}

test('the street is drawn with instanced meshes, a handful of draws', () => {
  const { meshes } = build();
  expect(meshes.length).toBeLessThanOrEqual(16);
  for (const mesh of meshes) expect(mesh.isInstancedMesh).toBe(true);
});

test('pieces are recycled as the camera passes, with no new objects or buffers', () => {
  const { street, meshes } = build();
  const children = [...street.group.children];
  const buffers = meshes.map((m) => m.instanceMatrix.array);
  const geometries = meshes.map((m) => m.geometry);
  run(street, 1500, (d) => {
    const road = instances(meshes.filter((m) => m.name === 'street_chunk'));
    expect(road.length).toBeGreaterThan(0);
    expect(road.length).toBeLessThanOrEqual(PIECE_COUNT);
    // Always a piece under the camera, and none that is wholly behind it.
    const behind = d - CAMERA_BACK;
    const starts = road.map((r) => r.position.z);
    expect(starts.some((z) => z <= behind && behind <= z + PIECE_LENGTH)).toBe(true);
    expect(Math.min(...starts)).toBeGreaterThan(behind - PIECE_LENGTH);
  });
  expect(street.group.children).toEqual(children);
  meshes.forEach((m, i) => {
    expect(m.instanceMatrix.array).toBe(buffers[i]);
    expect(m.geometry).toBe(geometries[i]);
  });
});

test('no piece is drawn from the end of the route on', () => {
  const { street, named } = build();
  street.update(1000, 1030);
  const road = instances(named(/^street_chunk$/));
  expect(road.length).toBeGreaterThan(0);
  for (const r of road) expect(r.position.z).toBeLessThan(1030);
});

test('houses on the far side are turned half a circle, never mirrored', () => {
  const { street, named } = build();
  run(street, 400, () => {
    for (const { position, matrix } of instances(named(/^shophouse_/))) {
      const e = matrix.elements;
      // A turn has determinant +1 and unit axes; a mirror would have -1.
      expect(matrix.determinant()).toBeCloseTo(1);
      expect(Math.hypot(e[0]!, e[1]!, e[2]!)).toBeCloseTo(1);
      const right = position.x > 0;
      expect(position.x).toBeCloseTo(right ? WALL_X : -WALL_X);
      expect(e[0]).toBeCloseTo(right ? 1 : -1);
      expect(e[10]).toBeCloseTo(right ? 1 : -1);
    }
  });
});

test('four houses stand on each side of a piece, and neighbours differ', () => {
  const { street, named } = build();
  street.update(100, 1e9);
  const houses = named(/^shophouse_/);
  for (const side of [1, -1]) {
    const sorted: { z: number; variant: number }[] = [];
    houses.forEach((mesh, variant) => {
      for (const i of instances([mesh])) {
        if (Math.sign(i.position.x) === side)
          sorted.push({ z: i.position.z, variant: variant % 4 });
      }
    });
    sorted.sort((a, b) => a.z - b.z);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i]!.z - sorted[i - 1]!.z).toBeCloseTo(PIECE_LENGTH / 4);
      expect(sorted[i]!.variant).not.toBe(sorted[i - 1]!.variant);
    }
    expect(sorted.length).toBeGreaterThan(8);
  }
});

test('one hook in three hold a lantern, each on its hook, and none sits on a bare wall', () => {
  const { street, named } = build();
  const hooks = new Set<string>();
  let houseCount = 0;
  let lanternCount = 0;
  run(street, 1500, () => {
    for (const house of instances(named(/^shophouse_/))) {
      const turned = house.position.x < 0 ? -1 : 1;
      hooks.add(
        [house.position.x + turned * HOOK_X, HOOK_Y, house.position.z + turned * HOOK_Z]
          .map((v) => v.toFixed(3))
          .join(),
      );
    }
  });
  street.update(700, 1e9);
  const houses = instances(named(/^shophouse_/));
  const lanterns = instances(named(/^lantern_/));
  houseCount = houses.length;
  lanternCount = lanterns.length;
  for (const l of lanterns) {
    const key = [l.position.x, l.position.y, l.position.z].map((v) => v.toFixed(3)).join();
    expect(hooks.has(key)).toBe(true);
  }
  expect(lanternCount / houseCount).toBeGreaterThan(1 / LANTERN_EVERY - 0.1);
  expect(lanternCount / houseCount).toBeLessThan(1 / LANTERN_EVERY + 0.1);
});

test('the hung lanterns are one hook in three over a long street, a quarter of them 元宝, the same every visit', () => {
  const { street, named } = build();
  const count = (d: number) => {
    street.update(d, 1e9);
    return [
      named(/^shophouse_/).reduce((n, m) => n + m.count, 0),
      named(/^lantern_red$/)[0]!.count,
      named(/^lantern_yuanbao$/)[0]!.count,
    ] as const;
  };
  let houses = 0;
  let red = 0;
  let gold = 0;
  for (let d = 0; d < 3000; d += 70) {
    const [h = 0, r = 0, g = 0] = count(d);
    houses += h;
    red += r;
    gold += g;
  }
  expect((red + gold) / houses).toBeGreaterThan(1 / LANTERN_EVERY - 0.05);
  expect((red + gold) / houses).toBeLessThan(1 / LANTERN_EVERY + 0.05);
  expect(gold / (red + gold)).toBeGreaterThan(0.2);
  expect(gold / (red + gold)).toBeLessThan(0.3);
  const again = count(500);
  count(900);
  expect(count(500)).toEqual(again);
});

test('kopitiam corners stay on the walkway, out of the lanes, every 40 to 60 m', () => {
  const { street, named } = build();
  const laneEdge = LANE_WIDTH + 0.7;
  const tableZ = new Set<number>();
  run(street, 3000, () => {
    const tables = instances(named(/^table_round$/));
    const stools = instances(named(/^stool$/));
    expect(stools.length).toBe(tables.length * 2);
    for (const { position } of [...tables, ...stools]) {
      expect(Math.abs(position.x)).toBeGreaterThanOrEqual(2.5);
      expect(Math.abs(position.x)).toBeLessThanOrEqual(3.3);
      expect(Math.abs(position.x)).toBeGreaterThan(laneEdge);
    }
    for (const t of tables) tableZ.add(Math.round(t.position.z));
  });
  const z = [...tableZ].sort((a, b) => a - b);
  expect(z.length).toBeGreaterThan(20);
  for (let i = 1; i < z.length; i++) {
    expect(z[i]! - z[i - 1]!).toBeGreaterThanOrEqual(30);
    expect(z[i]! - z[i - 1]!).toBeLessThanOrEqual(70);
  }
});

test('the strings of lanterns never come lower than 3.6 m over the lanes', () => {
  const { street, named } = build();
  street.update(100, 1e9);
  let lowest = Infinity;
  let strings = 0;
  for (const mesh of [...named(/^string_cord$/), ...named(/^string_balls$/)]) {
    const position = mesh.geometry.getAttribute('position');
    strings += mesh.count;
    const at = new Matrix4();
    const point = new Vector3();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, at);
      for (let v = 0; v < position.count; v++) {
        point.fromBufferAttribute(position, v).applyMatrix4(at);
        if (Math.abs(point.x) <= LANE_WIDTH + 0.7) lowest = Math.min(lowest, point.y);
      }
    }
  }
  expect(strings).toBeGreaterThan(0);
  expect(lowest).toBeGreaterThanOrEqual(STRING_MIN_HEIGHT);
});

test('only houses on the sun side and near the camera are drawn into the shadow map', () => {
  const { street, named } = build();
  street.update(100, 1e9);
  const casters = instances(named(/^shophouse_.*_shadow$/));
  expect(casters.length).toBeGreaterThan(0);
  for (const { position } of casters) {
    expect(position.x).toBeLessThan(0);
    expect(position.z).toBeLessThan(100 - CAMERA_BACK + SHADOW_REACH);
  }
  for (const mesh of named(/^shophouse_/)) {
    expect(mesh.castShadow).toBe(mesh.name.endsWith('_shadow'));
  }
});

test('lanterns hang in pairs across the street, the same kind at the same z', () => {
  const { street, named } = build();
  for (const d of [100, 437, 1203]) {
    street.update(d, 1e9);
    const middle = (l: { position: Vector3 }) =>
      l.position.z > d - CAMERA_BACK + 10 && l.position.z < d - CAMERA_BACK + 40;
    for (const kind of [/^lantern_red$/, /^lantern_yuanbao$/]) {
      const all = instances(named(kind));
      for (const l of all.filter(middle)) {
        const partner = all.filter(
          (o) =>
            Math.sign(o.position.x) === -Math.sign(l.position.x) &&
            Math.abs(o.position.z - l.position.z) < 0.2,
        );
        expect(partner.length).toBe(1);
        expect(partner[0]!.position.x).toBeCloseTo(-l.position.x);
      }
    }
  }
});

test('hung lanterns are a fixed distance apart along each side', () => {
  const { street, named } = build();
  street.update(300, 1e9);
  const z = instances(named(/^lantern_/))
    .filter((l) => l.position.x > 0)
    .map((l) => l.position.z)
    .sort((a, b) => a - b);
  expect(z.length).toBeGreaterThan(2);
  for (let i = 1; i < z.length; i++) expect(z[i]! - z[i - 1]!).toBeCloseTo(5 * LANTERN_EVERY);
});

test('nothing is drawn past the end of the route, whole houses and pieces only', () => {
  const { street, meshes } = build();
  for (const end of [1020, 1040, 1280]) {
    for (let d = end - 90; d <= end; d += 2.5) {
      street.update(d, end);
      for (const mesh of meshes) {
        for (const { position } of instances([mesh])) {
          const reach =
            mesh.name === 'street_chunk'
              ? PIECE_LENGTH
              : /^shophouse_/.test(mesh.name)
                ? HOUSE_WIDTH / 2
                : 0;
          expect(position.z + reach).toBeLessThanOrEqual(end);
        }
      }
    }
  }
});

test('the street keeps its meshes when the run starts again', () => {
  const { street, meshes } = build();
  const children = [...street.group.children];
  const buffers = meshes.map((m) => m.instanceMatrix.array);
  street.update(1260, 1280);
  street.reset();
  expect(street.group.children).toEqual(children);
  meshes.forEach((m, i) => expect(m.instanceMatrix.array).toBe(buffers[i]));
  expect(
    instances(meshes.filter((m) => m.name === 'street_chunk')).some((r) => r.position.z === 0),
  ).toBe(true);
});
