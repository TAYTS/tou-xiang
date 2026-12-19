// Draws a fortune to a PNG on a 2D canvas, as the front of a red envelope. It takes plain inputs and reads no game
// state, so the preview images can use it too.

import { PALETTE, css } from '../render/palette';
import type { Text } from './labels';
import { LABELS } from './labels';

export interface ShareImageInput {
  /** Sticks left, 3 to 0 (0 is the fall). The label already says it, so it is not drawn. */
  readonly tier: 0 | 1 | 2 | 3;
  readonly label: Text;
  /** The blessing line; null for the fall. */
  readonly blessing: Text | null;
  /** The line above the card; null to leave it out. */
  readonly heading: Text | null;
  /** The full link; its host and path are printed at the bottom. Leave it out for no link line. */
  readonly url?: string;
}

const WIDTH = 1080;
const HEIGHT = 1350;
/** How far the gold border sits in from the picture's edges. */
const INSET = 28;
// The same fonts as ui.css.
const FONT =
  "system-ui, -apple-system, 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', sans-serif";

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line === '' ? word : `${line} ${word}`;
    if (line !== '' && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line !== '') lines.push(line);
  if (lines.length !== 2) return lines;
  // Two lines: move the break to where they are most even, so no single word is left alone.
  const words = text.split(' ');
  let best = lines;
  let bestWidth = Infinity;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const widest = Math.max(ctx.measureText(pair[0]!).width, ctx.measureText(pair[1]!).width);
    if (widest < bestWidth) [best, bestWidth] = [pair, widest];
  }
  return best;
}

/**
 * Draws one line centred on what is inked and not on its advance width, which side bearings and
 * letter spacing skew.
 */
function inkCentred(ctx: CanvasRenderingContext2D, text: string, y: number): void {
  ctx.textAlign = 'left';
  const m = ctx.measureText(text);
  ctx.fillText(text, WIDTH / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, y);
  ctx.textAlign = 'center';
}

/**
 * One Text: the Chinese, then the English beneath it, `enRatio` of its size. Returns the y below
 * it. With `draw` false it only measures, so the card can be sized to its text.
 */
function pair(
  ctx: CanvasRenderingContext2D,
  text: Text,
  y: number,
  zhSize: number,
  weight: number,
  maxWidth: number,
  enRatio = 0.4,
  draw = true,
): number {
  const enSize = Math.round(zhSize * enRatio);
  ctx.font = `${weight} ${zhSize}px ${FONT}`;
  if (draw) inkCentred(ctx, text.zh, y + zhSize);
  y += zhSize * 1.1;
  ctx.font = `${weight === 800 ? 600 : 400} ${enSize}px ${FONT}`;
  ctx.globalAlpha = 0.85;
  for (const line of wrap(ctx, text.en, maxWidth)) {
    y += enSize * 1.25;
    if (draw) inkCentred(ctx, line, y);
  }
  ctx.globalAlpha = 1;
  return y;
}

/**
 * The top flap of the envelope: a darker red with swooping sides that end in a point. The curve
 * runs from the inset border to the inset border; `fill` also covers the margin outside it.
 */
function flapPath(ctx: CanvasRenderingContext2D, tipY: number, fill: boolean): void {
  const edgeY = tipY - 140;
  ctx.beginPath();
  if (fill) {
    ctx.moveTo(0, 0);
    ctx.lineTo(0, edgeY);
    ctx.lineTo(INSET, edgeY);
  } else ctx.moveTo(INSET, edgeY);
  ctx.quadraticCurveTo(WIDTH / 3, edgeY + 20, WIDTH / 2, tipY);
  ctx.quadraticCurveTo((WIDTH * 2) / 3, edgeY + 20, WIDTH - INSET, edgeY);
  if (fill) {
    ctx.lineTo(WIDTH, edgeY);
    ctx.lineTo(WIDTH, 0);
    ctx.closePath();
  }
}

/** The front of a red envelope (红包): body, flap, gold border, corners and the seal. */
function envelope(ctx: CanvasRenderingContext2D, tipY: number, sealR: number): void {
  const body = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  body.addColorStop(0, css(PALETTE.lantern_red));
  body.addColorStop(0.7, css(PALETTE.lantern_red));
  body.addColorStop(1, css(PALETTE.deep_red));
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // The flap, with a soft shadow on the body beneath it.
  ctx.save();
  ctx.shadowColor = css(PALETTE.hair_black);
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = css(PALETTE.deep_red);
  flapPath(ctx, tipY, true);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = css(PALETTE.gold);
  ctx.lineWidth = 6;
  flapPath(ctx, tipY, false);
  ctx.stroke();

  // The thin gold border, inset from the edges, over body and flap.
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(INSET, INSET, WIDTH - INSET * 2, HEIGHT - INSET * 2, 36);
  ctx.stroke();

  // Corner ornaments on the two bottom corners: two quarter rings.
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    const cx = side < 0 ? INSET + 18 : WIDTH - INSET - 18;
    const cy = HEIGHT - INSET - 18;
    for (const r of [44, 70]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, side < 0 ? -Math.PI / 2 : Math.PI, side < 0 ? 0 : Math.PI * 1.5);
      ctx.stroke();
    }
  }

  // The seal: a gold disc on the tip of the flap, with 福 in red.
  ctx.save();
  ctx.shadowColor = css(PALETTE.hair_black);
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = css(PALETTE.gold);
  ctx.beginPath();
  ctx.arc(WIDTH / 2, tipY, sealR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = css(PALETTE.deep_red);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(WIDTH / 2, tipY, sealR - 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = css(PALETTE.lantern_red);
  ctx.font = `800 ${Math.round(sealR * 1.15)}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('福', WIDTH / 2, tipY + 4);
  ctx.textBaseline = 'alphabetic';
}

function paint(ctx: CanvasRenderingContext2D, input: ShareImageInput): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const tipY = 400;
  const sealR = 58;
  envelope(ctx, tipY, sealR);

  // The heading sits on the flap, above the seal.
  if (input.heading) {
    ctx.fillStyle = css(PALETTE.gold);
    ctx.shadowColor = css(PALETTE.hair_black);
    ctx.shadowOffsetX = ctx.shadowOffsetY = 5;
    pair(ctx, input.heading, 45, 130, 800, 800);
    ctx.shadowColor = 'transparent';
    ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
  }

  // Without the link line the footer sits lower, so the bottom does not look empty.
  const slack = input.url ? 0 : 60;
  const footerY = 1170 + slack;

  // The card: the slip in the envelope, as tall as its text needs and centred between the seal
  // and the footer. The text starts large (the English 70% of the Chinese) and only shrinks when a
  // long blessing would not fit between them.
  const cardW = 940;
  const textW = cardW - 80;
  const top = tipY + sealR + 30;
  const bottom = footerY - 80 - 30;
  const padTop = 30;
  const padBottom = 45;
  const gap = 36;
  let scale = 1;
  const content = (draw: boolean, cardY: number): number => {
    const label = Math.round(132 * scale);
    const blessing = Math.round(91 * scale);
    ctx.fillStyle = css(PALETTE.deep_red);
    let y = pair(ctx, input.label, cardY + padTop, label, 800, textW, 0.7, draw);
    if (input.blessing) {
      ctx.fillStyle = css(PALETTE.hair_black);
      y = pair(ctx, input.blessing, y + gap, blessing, 700, textW, 0.7, draw);
    }
    return y;
  };
  while (scale > 0.5 && content(false, 0) + padBottom > bottom - top) scale -= 0.04;
  const cardH = Math.round(content(false, 0) + padBottom);
  const cardX = (WIDTH - cardW) / 2;
  const cardY = Math.round(top + (bottom - top - cardH) / 2);
  ctx.fillStyle = css(PALETTE.wall_cream);
  ctx.strokeStyle = css(PALETTE.deep_red);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = css(PALETTE.gold);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(cardX - 10, cardY - 10, cardW + 20, cardH + 20, 30);
  ctx.stroke();
  content(true, cardY);

  // The footer: the game, and where it is when the picture is shared.
  ctx.fillStyle = css(PALETTE.gold);
  ctx.font = `800 96px ${FONT}`;
  inkCentred(ctx, LABELS.title.zh, footerY);
  ctx.fillStyle = css(PALETTE.wall_cream);
  ctx.font = `600 34px ${FONT}`;
  inkCentred(ctx, LABELS.title.en.split('').join(' '), footerY + 52);
  if (input.url) {
    let where = input.url;
    try {
      const u = new URL(input.url);
      where = u.host + u.pathname;
    } catch {
      // Not a full address: print it as it is.
    }
    ctx.font = `400 34px ${FONT}`;
    ctx.globalAlpha = 0.8;
    inkCentred(ctx, where, footerY + 112);
    ctx.globalAlpha = 1;
  }
}

/** The fortune as a 1080 x 1350 PNG. It waits for the fonts, so the Chinese renders. */
export async function renderShareImage(input: ShareImageInput): Promise<Blob> {
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2D canvas');
  paint(ctx, input);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no PNG'))), 'image/png');
  });
}
