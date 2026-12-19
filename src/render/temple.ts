// The temple past the end of the route: the gate with its forecourt and hall, the censer 香炉,
// the joss sticks (the player's own model) and the incense smoke. Everything is made once and
// reused. Local z = 0 is the end of the route.

import {
  DataTexture,
  Group,
  LinearFilter,
  Sprite,
  SpriteMaterial,
  type Material,
  type Mesh,
  type Object3D,
} from 'three';
import {
  CENSER_Z,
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
  STICK_TIP,
  STREET_LANTERN_GLOW,
} from './config';
import { glowing } from './glow';
import { PLACEHOLDER } from './palette';
import { createSticks } from './sticks';

/** What a loaded .glb gives: a scene with the meshes in it. */
interface Model {
  readonly scene: Object3D;
}

export interface TempleModels {
  /** The meshes `temple_gate` and `lanterns`, with the forecourt and the hall front. */
  readonly gate: Model;
  /** Origin on the ground in the middle; the sand top is at SAND_Y. */
  readonly censer: Model;
}

function meshNamed(model: Model, name: string): Mesh {
  const found = model.scene.getObjectByName(name) as Mesh | undefined;
  if (!found?.isMesh) throw new Error(`Temple model has no mesh ${name}`);
  return found;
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
  /** stick_1 to stick_3, hidden. The origin is the grip; the ending moves them. */
  readonly sticks: readonly Object3D[];
  /** `t` is seconds since arrival, negative before it. */
  updateSmoke(t: number): void;
  /** Adds the gate and the censer, if `createTemple` was given none. Call once. */
  attach(models: TempleModels): void;
}

/** `sticksModel` holds the nodes stick_1 to stick_3. */
export function createTemple(sticksModel: Object3D, models?: TempleModels): Temple {
  const group = new Group();

  function attach(m: TempleModels): void {
    const gate = meshNamed(m.gate, 'temple_gate');
    const lanterns = meshNamed(m.gate, 'lanterns');
    // The lanterns are a mesh of their own, so they can glow in their own colours.
    lanterns.material = glowing(lanterns.material as Material, STREET_LANTERN_GLOW);
    gate.castShadow = gate.receiveShadow = true;
    const censer = meshNamed(m.censer, 'censer');
    censer.castShadow = censer.receiveShadow = true;
    m.censer.scene.position.set(0, 0, CENSER_Z);
    group.add(m.gate.scene, m.censer.scene);
  }
  if (models) attach(models);

  const sticks = createSticks(sticksModel);
  for (const stick of sticks) {
    stick.visible = false;
    group.add(stick);
  }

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
    attach,
    updateSmoke(t) {
      let standing = 0;
      for (const stick of sticks) if (stick.visible) standing++;
      for (let i = 0; i < INCENSE_PUFFS; i++) {
        const puff = puffs[i]!;
        let age = t - SMOKE_AT_S - i * INCENSE_EVERY_S;
        if (age >= 0) age %= INCENSE_PUFFS * INCENSE_EVERY_S;
        puff.visible = age >= 0 && age < INCENSE_LIFE_S;
        if (!puff.visible) continue;
        // Each puff rises from the tip of one of the standing sticks (the middle of the
        // censer if there are none).
        let x = 0;
        let y = SAND_Y;
        let z = CENSER_Z;
        if (standing > 0) {
          let pick = i % standing;
          for (const stick of sticks) {
            if (!stick.visible || pick-- > 0) continue;
            x = stick.position.x;
            y = stick.position.y + STICK_TIP;
            z = stick.position.z;
            break;
          }
        }
        puff.position.set(
          x + Math.sin(age * 2.2 + i) * INCENSE_SWAY * age,
          y + age * INCENSE_RISE_SPEED,
          z + Math.cos(age * 1.7 + i * 2) * INCENSE_SWAY * age,
        );
        puff.scale.setScalar(INCENSE_SIZE + age * INCENSE_GROWTH);
        puff.material.opacity = INCENSE_OPACITY * Math.sin((Math.PI * age) / INCENSE_LIFE_S);
      }
    },
  };
}
