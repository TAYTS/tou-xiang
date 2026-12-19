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
  readonly parentChild: GLTF;
  readonly hawker: GLTF;
  readonly stallBaozi: GLTF;
  readonly stallNoodle: GLTF;
}

const ASSETS = `${import.meta.env.BASE_URL}assets/`;
const PLAYER_URL = `${ASSETS}characters/player.glb`;
const STICKS_URL = `${ASSETS}characters/joss_sticks.glb`;
const CHILD_A_URL = `${ASSETS}characters/child_a.glb`;
const CHILD_B_URL = `${ASSETS}characters/child_b.glb`;
const PARENT_CHILD_URL = `${ASSETS}characters/parent_child.glb`;
const HAWKER_URL = `${ASSETS}characters/hawker.glb`;
const STALL_BAOZI_URL = `${ASSETS}props/stall_baozi.glb`;
const STALL_NOODLE_URL = `${ASSETS}props/stall_noodle.glb`;

/** Rejects if any file is missing or broken. */
export async function loadAssets(): Promise<Assets> {
  const loader = new GLTFLoader();
  const [player, sticks, childA, childB, parentChild, hawker, stallBaozi, stallNoodle] =
    await Promise.all(
      [
        PLAYER_URL,
        STICKS_URL,
        CHILD_A_URL,
        CHILD_B_URL,
        PARENT_CHILD_URL,
        HAWKER_URL,
        STALL_BAOZI_URL,
        STALL_NOODLE_URL,
      ].map((url) => loader.loadAsync(url)),
    );
  return {
    player: player!,
    sticks: sticks!,
    childA: childA!,
    childB: childB!,
    parentChild: parentChild!,
    hawker: hawker!,
    stallBaozi: stallBaozi!,
    stallNoodle: stallNoodle!,
  };
}
