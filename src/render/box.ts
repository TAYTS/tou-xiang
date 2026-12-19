// A coloured box, the building block of the placeholder models.

import { BoxGeometry, BufferAttribute, type BufferGeometry, Color } from 'three';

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
