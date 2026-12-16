// The three joss sticks, made from the loaded model. The hand and the censer each get
// their own set; geometry and the palette material are shared with the loaded model.

import { Color, Mesh, MeshBasicMaterial, type Material, type Object3D } from 'three';
import { STICK_TIP_GLOW } from './config';
import { PALETTE } from './palette';

/**
 * Which of the three sticks (0 is stick_1) are shown when `count` are left:
 * stick_3 goes first, then stick_1; stick_2 is the last one.
 */
export function stickShown(index: number, count: number): boolean {
  return index === 1 ? count >= 1 : index === 0 ? count >= 2 : count >= 3;
}

/** stick_1 to stick_3, copied from `source`. Their tips glow, and they cast shadows. */
export function createSticks(source: Object3D): readonly Object3D[] {
  // Colours above 1 pass the bloom threshold.
  const tipGlow = new MeshBasicMaterial({
    color: new Color(PALETTE.amber_light).multiplyScalar(STICK_TIP_GLOW),
  });
  return [1, 2, 3].map((n) => {
    const original = source.getObjectByName(`stick_${n}`);
    if (!original) throw new Error(`Model has no stick_${n}`);
    const stick = original.clone();
    stick.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.castShadow = true;
      if ((object.material as Material).name === 'ember') object.material = tipGlow;
    });
    return stick;
  });
}
