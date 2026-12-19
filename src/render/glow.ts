// A glowing copy of a model's material, for lanterns.

import type { Color, Material } from 'three';

/**
 * A clone of `material` that shines in its own colours at `intensity`. Above 1 the colours
 * pass the bloom threshold. The original stays as it was.
 */
export function glowing(material: Material, intensity: number): Material {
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
    glow.emissiveIntensity = intensity;
  }
  return glow;
}
