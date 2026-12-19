// Loads the character models before the game scene is made.

import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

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
  /** The 20 m road with its walkways. */
  readonly streetChunk: GLTF;
  /** The four shophouse fronts, a to d. */
  readonly shophouse: readonly [GLTF, GLTF, GLTF, GLTF];
  readonly lanternRed: GLTF;
  readonly lanternYuanbao: GLTF;
  readonly stool: GLTF;
  readonly tableRound: GLTF;
  /** The gate, the forecourt and the hall front, with the four gate lanterns as a mesh of their own. */
  readonly templeGate: GLTF;
  readonly censer: GLTF;
  readonly firecracker: GLTF;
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
const STREET_CHUNK_URL = `${ASSETS}env/street_chunk.glb`;
const SHOPHOUSE_URLS = ['a', 'b', 'c', 'd'].map((v) => `${ASSETS}env/shophouse_${v}.glb`);
const LANTERN_RED_URL = `${ASSETS}props/lantern_red.glb`;
const LANTERN_YUANBAO_URL = `${ASSETS}props/lantern_yuanbao.glb`;
const STOOL_URL = `${ASSETS}props/stool.glb`;
const TEMPLE_GATE_URL = `${ASSETS}env/temple_gate.glb`;
const CENSER_URL = `${ASSETS}env/censer.glb`;
const FIRECRACKER_URL = `${ASSETS}props/firecracker_rig.glb`;
const TABLE_ROUND_URL = `${ASSETS}props/table_round.glb`;

/** Rejects if any file is missing or broken. */
export async function loadAssets(): Promise<Assets> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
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
    STREET_CHUNK_URL,
    ...SHOPHOUSE_URLS,
    LANTERN_RED_URL,
    LANTERN_YUANBAO_URL,
    STOOL_URL,
    TABLE_ROUND_URL,
    TEMPLE_GATE_URL,
    CENSER_URL,
    FIRECRACKER_URL,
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
    streetChunk: f[17]!,
    shophouse: [f[18]!, f[19]!, f[20]!, f[21]!],
    lanternRed: f[22]!,
    lanternYuanbao: f[23]!,
    stool: f[24]!,
    tableRound: f[25]!,
    templeGate: f[26]!,
    censer: f[27]!,
    firecracker: f[28]!,
  };
}
