// The link-preview pictures, painted in Node with the same drawing code as the phone picture.

import { createCanvas } from '@napi-rs/canvas';
import { drawShareImage, LANDSCAPE, PREVIEW_SIZE } from '../ui/shareImage';
import { FORTUNES } from '../ui/fortunes';
import type { Text } from '../ui/labels';
import { registerShareFonts, SHARE_FONT_FAMILY } from './shareFonts';

/** The 600 x 315 PNG of a fortune: the 1200 x 630 layout drawn at half size. */
export function previewImage(tier: 0 | 1 | 2 | 3, blessing: Text | null): Buffer {
  registerShareFonts();
  const canvas = createCanvas(PREVIEW_SIZE.width, PREVIEW_SIZE.height);
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  ctx.scale(PREVIEW_SIZE.width / LANDSCAPE.width, PREVIEW_SIZE.height / LANDSCAPE.height);
  drawShareImage(
    ctx,
    { tier, label: FORTUNES[tier].label, blessing, heading: null },
    LANDSCAPE,
    `'${SHARE_FONT_FAMILY}', sans-serif`,
  );
  return canvas.toBuffer('image/png');
}
