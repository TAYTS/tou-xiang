// The link-preview pictures, painted in Node with the same drawing code as the phone picture.

import { createCanvas } from '@napi-rs/canvas';
import { PALETTE, css } from '../render/palette';
import { drawShareImage, PORTRAIT, PREVIEW_SIZE } from '../ui/shareImage';
import { FORTUNES } from '../ui/fortunes';
import { LABELS, type Text } from '../ui/labels';
import { registerShareFonts, SHARE_FONT_FAMILY } from './shareFonts';

/**
 * The PNG of a fortune: the phone picture's envelope scaled to the full height and centred, with
 * the page's night blue on both sides.
 */
export function previewImage(
  tier: 0 | 1 | 2 | 3,
  blessing: Text | null,
  size: { readonly width: number; readonly height: number } = PREVIEW_SIZE,
): Buffer {
  registerShareFonts();
  const canvas = createCanvas(size.width, size.height);
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = css(PALETTE.night_navy);
  ctx.fillRect(0, 0, size.width, size.height);
  const scale = size.height / PORTRAIT.height;
  ctx.translate((size.width - PORTRAIT.width * scale) / 2, 0);
  ctx.scale(scale, scale);
  drawShareImage(
    ctx,
    { tier, label: FORTUNES[tier].label, blessing, heading: tier === 0 ? null : LABELS.first },
    PORTRAIT,
    `'${SHARE_FONT_FAMILY}', sans-serif`,
    scale,
  );
  return canvas.toBuffer('image/png');
}
