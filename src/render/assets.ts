// Loads the character models before the game scene is made.

import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface Assets {
  /** The rigged player and his clips. */
  readonly player: GLTF;
  /** stick_1 to stick_3. */
  readonly sticks: GLTF;
}

const PLAYER_URL = `${import.meta.env.BASE_URL}assets/characters/player.glb`;
const STICKS_URL = `${import.meta.env.BASE_URL}assets/characters/joss_sticks.glb`;

/** Rejects if either file is missing or broken. */
export async function loadAssets(): Promise<Assets> {
  const loader = new GLTFLoader();
  const [player, sticks] = await Promise.all([
    loader.loadAsync(PLAYER_URL),
    loader.loadAsync(STICKS_URL),
  ]);
  return { player, sticks };
}
