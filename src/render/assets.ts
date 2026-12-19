// Loads the models: those the first screen needs before the game scene is made, the rest
// (the dancer and lion pair, then the temple) after the title is up.

import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { LoadProgress } from '../ui/loadProgress';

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
  /** The 20 m road with its walkways. */
  readonly streetChunk: GLTF;
  /** The four shophouse fronts, a to d. */
  readonly shophouse: readonly [GLTF, GLTF, GLTF, GLTF];
  readonly lanternRed: GLTF;
  readonly lanternYuanbao: GLTF;
  readonly stool: GLTF;
  readonly tableRound: GLTF;
  readonly firecracker: GLTF;
}

/** The dancer and the lion pair: they come far into the run, so they load after the title. */
export interface LateAssets {
  readonly dancer: GLTF;
  /** Two lions side by side. */
  readonly lion: GLTF;
}

/** The models only the ending uses. */
export interface TempleAssets {
  /** The gate, the forecourt and the hall front, with the four gate lanterns as a mesh of their own. */
  readonly gate: GLTF;
  readonly censer: GLTF;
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

function createLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

/**
 * `files` holds models that are already downloading, by address (the page's first script does
 * that, so the title's bar can count their bytes); any other model is fetched here and reports
 * its bytes to `progress`. Rejects if any file is missing or broken.
 */
export async function loadAssets(
  progress: LoadProgress,
  files: ReadonlyMap<string, Promise<ArrayBuffer>>,
): Promise<Assets> {
  const loader = createLoader();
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
    STREET_CHUNK_URL,
    ...SHOPHOUSE_URLS,
    LANTERN_RED_URL,
    LANTERN_YUANBAO_URL,
    STOOL_URL,
    TABLE_ROUND_URL,
    FIRECRACKER_URL,
  ];
  const f = await Promise.all(
    urls.map(async (url) => {
      const bytes = files.get(url);
      if (bytes) return loader.parseAsync(await bytes, url.slice(0, url.lastIndexOf('/') + 1));
      progress.expect(url);
      const gltf = await loader.loadAsync(url, (event) =>
        progress.update(url, event.loaded, event.total),
      );
      progress.finish(url);
      return gltf;
    }),
  );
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
    streetChunk: f[15]!,
    shophouse: [f[16]!, f[17]!, f[18]!, f[19]!],
    lanternRed: f[20]!,
    lanternYuanbao: f[21]!,
    stool: f[22]!,
    tableRound: f[23]!,
    firecracker: f[24]!,
  };
}

/** Rejects if either file is missing or broken. */
export async function loadLateAssets(): Promise<LateAssets> {
  const loader = createLoader();
  const [dancer, lion] = await Promise.all([
    loader.loadAsync(DANCER_URL),
    loader.loadAsync(LION_URL),
  ]);
  return { dancer, lion };
}

/** Rejects if either file is missing or broken. */
export async function loadTempleAssets(): Promise<TempleAssets> {
  const loader = createLoader();
  const [gate, censer] = await Promise.all([
    loader.loadAsync(TEMPLE_GATE_URL),
    loader.loadAsync(CENSER_URL),
  ]);
  return { gate, censer };
}
