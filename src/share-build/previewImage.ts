// The link-preview pictures, painted in Node with the same drawing code as the phone picture.

import { readFileSync } from 'node:fs';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { drawShareImage, LANDSCAPE, PREVIEW_SIZE } from '../ui/shareImage';
import { FORTUNES } from '../ui/fortunes';
import type { Text } from '../ui/labels';

const FAMILY = 'Tou Xiang Share';
/** Each weight the drawing asks for has its own file: the font is subset to the game's texts. */
const WEIGHTS = [400, 600, 700, 800];

let registered = false;
function registerFonts(): void {
  if (registered) return;
  for (const weight of WEIGHTS) {
    const file = new URL(`./fonts/NotoSansSC-${weight}.ttf`, import.meta.url);
    if (!GlobalFonts.register(readFileSync(file), FAMILY)) throw new Error(`no font ${weight}`);
  }
  registered = true;
}

/** The 600 x 315 PNG of a fortune: the 1200 x 630 layout drawn at half size. */
export function previewImage(tier: 0 | 1 | 2 | 3, blessing: Text | null): Buffer {
  registerFonts();
  const canvas = createCanvas(PREVIEW_SIZE.width, PREVIEW_SIZE.height);
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  ctx.scale(PREVIEW_SIZE.width / LANDSCAPE.width, PREVIEW_SIZE.height / LANDSCAPE.height);
  drawShareImage(
    ctx,
    { tier, label: FORTUNES[tier].label, blessing, heading: null },
    LANDSCAPE,
    `'${FAMILY}', sans-serif`,
  );
  return canvas.toBuffer('image/png');
}
