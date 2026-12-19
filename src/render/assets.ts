// Loads the character models before the game scene is made.

import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface Assets {
  /** The rigged player and his clips. */
  readonly player: GLTF;
  /** stick_1 to stick_3. */
  readonly sticks: GLTF;
  readonly childA: GLTF;
  readonly childB: GLTF;
  /** The three adults. */
  readonly crowd: readonly [GLTF, GLTF, GLTF];
  /** The three pairs, a to c. */
  readonly parentChild: readonly [GLTF, GLTF, GLTF];
  /** The three hawkers, a to c. */
  readonly hawker: readonly [GLTF, GLTF, GLTF];
  readonly stallBaozi: GLTF;
  readonly stallNoodle: GLTF;
  readonly dancer: GLTF;
  /** The lion pair: two lions side by side. */
  readonly lion: GLTF;
}

const ASSETS = `${import.meta.env.BASE_URL}assets/`;
const PLAYER_URL = `${ASSETS}characters/player.glb`;
const STICKS_URL = `${ASSETS}characters/joss_sticks.glb`;
const CHILD_A_URL = `${ASSETS}characters/child_a.glb`;
const CHILD_B_URL = `${ASSETS}characters/child_b.glb`;
const CROWD_URLS = ['a', 'b', 'c'].map((v) => `${ASSETS}characters/crowd_${v}.glb`);
const PARENT_CHILD_URLS = ['parent_child', 'parent_child_b', 'parent_child_c'].map(
  (n) => `${ASSETS}characters/${n}.glb`,
);
const HAWKER_URLS = ['hawker', 'hawker_b', 'hawker_c'].map((n) => `${ASSETS}characters/${n}.glb`);
const DANCER_URL = `${ASSETS}characters/dancer.glb`;
const LION_URL = `${ASSETS}characters/lion_pair.glb`;
const STALL_BAOZI_URL = `${ASSETS}props/stall_baozi.glb`;
const STALL_NOODLE_URL = `${ASSETS}props/stall_noodle.glb`;

/** Rejects if any file is missing or broken. */
export async function loadAssets(): Promise<Assets> {
  const loader = new GLTFLoader();
  const urls = [
    PLAYER_URL,
    STICKS_URL,
    CHILD_A_URL,
    CHILD_B_URL,
    ...CROWD_URLS,
    ...PARENT_CHILD_URLS,
    ...HAWKER_URLS,
    STALL_BAOZI_URL,
    STALL_NOODLE_URL,
    DANCER_URL,
    LION_URL,
  ];
  const f = await Promise.all(urls.map((url) => loader.loadAsync(url)));
  return {
    player: f[0]!,
    sticks: f[1]!,
    childA: f[2]!,
    childB: f[3]!,
    crowd: [f[4]!, f[5]!, f[6]!],
    parentChild: [f[7]!, f[8]!, f[9]!],
    hawker: [f[10]!, f[11]!, f[12]!],
    stallBaozi: f[13]!,
    stallNoodle: f[14]!,
    dancer: f[15]!,
    lion: f[16]!,
  };
}
