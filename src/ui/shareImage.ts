// Draws a fortune on a 2D canvas, as the front of a red envelope. It takes plain inputs and reads no game
// state, and draws on any 2D context, so the build can paint the link previews in Node.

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

/** Where things sit on one size of picture. */
export interface ShareLayout {
  readonly width: number;
  readonly height: number;
  /** How far the gold border sits in from the picture's edges. */
  readonly inset: number;
  /** The y of the flap's point, and so of the seal's centre. */
  readonly tipY: number;
  readonly sealR: number;
  /** How far the flap's top edge sits above its point. */
  readonly flapDrop: number;
  readonly cardW: number;
  /** The card's text size at full scale: tier label, then blessing. */
  readonly labelSize: number;
  readonly blessingSize: number;
  /** The heading sits on the flap, above the seal. */
  readonly headingY: number;
  readonly headingSize: number;
  /** The name 头香 TOU XIANG at the foot of the picture. */
  readonly nameSize: number;
  /** Space between the card and the bottom border, to keep clear of it. */
  readonly cardBottomGap: number;
  /** Radii of the two quarter rings in each bottom corner. */
  readonly ornaments: readonly [number, number];
  /** Gap between the seal and the card. */
  readonly cardTopGap: number;
}

/** The phone picture: 1080 x 1350. */
export const PORTRAIT: ShareLayout = {
  width: 1080,
  height: 1350,
  inset: 28,
  tipY: 400,
  sealR: 58,
  flapDrop: 140,
  cardW: 940,
  labelSize: 132,
  blessingSize: 91,
  headingY: 45,
  headingSize: 130,
  nameSize: 96,
  cardBottomGap: 110,
  ornaments: [44, 70],
  cardTopGap: 30,
};

/**
 * The pixel size of the link-preview PNG, 1.91:1. The build draws the PORTRAIT envelope scaled to the
 * full height, centred, with the page's night blue on both sides.
 */
export const PREVIEW_SIZE = { width: 600, height: 315 } as const;

/** The fonts of ui.css; the build passes the one it has registered. */
export const UI_FONT =
  "system-ui, -apple-system, 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', sans-serif";

/** The drawing calls used here; the browser's context and the build's both fit. */
type Ctx = CanvasRenderingContext2D;

interface Style {
  readonly layout: ShareLayout;
  readonly font: string;
  /** Output pixels per layout pixel; canvas shadows ignore the context's scale, so this sizes them. */
  readonly unit: number;
}

function wrap(ctx: Ctx, text: string, maxWidth: number): string[] {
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
function inkCentred(st: Style, ctx: Ctx, text: string, y: number): void {
  ctx.textAlign = 'left';
  const m = ctx.measureText(text);
  ctx.fillText(
    text,
    st.layout.width / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
    y,
  );
  ctx.textAlign = 'center';
}

/**
 * One Text: the Chinese, then the English beneath it, `enRatio` of its size. Returns the y below
 * it. With `draw` false it only measures, so the card can be sized to its text.
 */
function pair(
  st: Style,
  ctx: Ctx,
  text: Text,
  y: number,
  zhSize: number,
  weight: number,
  maxWidth: number,
  enRatio = 0.4,
  draw = true,
): number {
  const enSize = Math.round(zhSize * enRatio);
  ctx.font = `${weight} ${zhSize}px ${st.font}`;
  if (draw) inkCentred(st, ctx, text.zh, y + zhSize);
  y += zhSize * 1.1;
  ctx.font = `${weight === 800 ? 600 : 400} ${enSize}px ${st.font}`;
  ctx.globalAlpha = 0.85;
  for (const line of wrap(ctx, text.en, maxWidth)) {
    y += enSize * 1.25;
    if (draw) inkCentred(st, ctx, line, y);
  }
  ctx.globalAlpha = 1;
  return y;
}

/**
 * The top flap of the envelope: a darker red with swooping sides that end in a point. The curve
 * runs from the inset border to the inset border; `fill` also covers the margin outside it.
 */
function flapPath(ctx: Ctx, l: ShareLayout, fill: boolean): void {
  const { width, inset, tipY } = l;
  const edgeY = tipY - l.flapDrop;
  ctx.beginPath();
  if (fill) {
    ctx.moveTo(0, 0);
    ctx.lineTo(0, edgeY);
    ctx.lineTo(inset, edgeY);
  } else ctx.moveTo(inset, edgeY);
  ctx.quadraticCurveTo(width / 3, edgeY + 20, width / 2, tipY);
  ctx.quadraticCurveTo((width * 2) / 3, edgeY + 20, width - inset, edgeY);
  if (fill) {
    ctx.lineTo(width, edgeY);
    ctx.lineTo(width, 0);
    ctx.closePath();
  }
}

/** The front of a red envelope (红包): body, flap, gold border, corners and the seal. */
function envelope(st: Style, ctx: Ctx): void {
  const { width, height, inset, tipY, sealR } = st.layout;
  const body = ctx.createLinearGradient(0, 0, 0, height);
  body.addColorStop(0, css(PALETTE.lantern_red));
  body.addColorStop(0.7, css(PALETTE.lantern_red));
  body.addColorStop(1, css(PALETTE.deep_red));
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, width, height);

  // The flap, with a soft shadow on the body beneath it.
  ctx.save();
  ctx.shadowColor = css(PALETTE.hair_black);
  ctx.shadowBlur = 30 * st.unit;
  ctx.shadowOffsetY = 12 * st.unit;
  ctx.fillStyle = css(PALETTE.deep_red);
  flapPath(ctx, st.layout, true);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = css(PALETTE.gold);
  ctx.lineWidth = 6;
  flapPath(ctx, st.layout, false);
  ctx.stroke();

  // The thin gold border, inset from the edges, over body and flap.
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(inset, inset, width - inset * 2, height - inset * 2, 36);
  ctx.stroke();

  // Corner ornaments on the two bottom corners: two quarter rings.
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    const cx = side < 0 ? inset + 18 : width - inset - 18;
    const cy = height - inset - 18;
    for (const r of st.layout.ornaments) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, side < 0 ? -Math.PI / 2 : Math.PI, side < 0 ? 0 : Math.PI * 1.5);
      ctx.stroke();
    }
  }

  // The seal: a gold disc on the tip of the flap, with 福 in red.
  ctx.save();
  ctx.shadowColor = css(PALETTE.hair_black);
  ctx.shadowBlur = 16 * st.unit;
  ctx.shadowOffsetY = 6 * st.unit;
  ctx.fillStyle = css(PALETTE.gold);
  ctx.beginPath();
  ctx.arc(width / 2, tipY, sealR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = css(PALETTE.deep_red);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(width / 2, tipY, sealR - 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = css(PALETTE.lantern_red);
  ctx.font = `800 ${Math.round(sealR * 1.15)}px ${st.font}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('福', width / 2, tipY + 4);
  ctx.textBaseline = 'alphabetic';
}

/** Paints the picture on a context already sized to the layout. */
function paint(st: Style, ctx: Ctx, input: ShareImageInput): void {
  const { width, tipY, sealR } = st.layout;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  envelope(st, ctx);

  // On the flap, above the seal: the heading.
  if (input.heading) {
    ctx.fillStyle = css(PALETTE.gold);
    ctx.shadowColor = css(PALETTE.hair_black);
    ctx.shadowOffsetX = ctx.shadowOffsetY = 5 * st.unit;
    pair(st, ctx, input.heading, st.layout.headingY, st.layout.headingSize, 800, 800);
    ctx.shadowColor = 'transparent';
    ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
  }

  // Without the link line the footer sits lower, so the bottom does not look empty.
  const slack = input.url ? 0 : 60;
  const footerY = 1170 + slack;

  // The card: the slip in the envelope, as tall as its text needs and centred between the seal
  // and the footer. The text starts large (the English 70% of the Chinese) and only shrinks when a
  // long blessing would not fit between them.
  const cardW = st.layout.cardW;
  const textW = cardW - 80;
  const top = tipY + sealR + st.layout.cardTopGap;
  const bottom = footerY - st.layout.cardBottomGap;
  const padTop = 30;
  const padBottom = 45;
  const gap = 36;
  let scale = 1;
  const content = (draw: boolean, cardY: number): number => {
    const label = Math.round(st.layout.labelSize * scale);
    const blessing = Math.round(st.layout.blessingSize * scale);
    ctx.fillStyle = css(PALETTE.deep_red);
    let y = pair(st, ctx, input.label, cardY + padTop, label, 800, textW, 0.7, draw);
    if (input.blessing) {
      ctx.fillStyle = css(PALETTE.hair_black);
      y = pair(st, ctx, input.blessing, y + gap, blessing, 700, textW, 0.7, draw);
    }
    return y;
  };
  const fits = (): boolean => content(false, 0) + padBottom <= bottom - top;
  while (scale > 0.5 && !fits()) scale -= 0.02;
  const cardH = Math.round(content(false, 0) + padBottom);
  const cardX = (width - cardW) / 2;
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
  ctx.font = `800 ${st.layout.nameSize}px ${st.font}`;
  inkCentred(st, ctx, LABELS.title.zh, footerY);
  ctx.fillStyle = css(PALETTE.wall_cream);
  ctx.font = `600 34px ${st.font}`;
  inkCentred(st, ctx, LABELS.title.en.split('').join(' '), footerY + 52);
  if (input.url) {
    let where = input.url;
    try {
      const u = new URL(input.url);
      where = u.host + u.pathname;
    } catch {
      // Not a full address: print it as it is.
    }
    ctx.font = `400 34px ${st.font}`;
    ctx.globalAlpha = 0.8;
    inkCentred(st, ctx, where, footerY + 112);
    ctx.globalAlpha = 1;
  }
}

/**
 * Draws the fortune on a context the size of `layout`. The browser and the build share it; the
 * caller sizes the canvas and loads the fonts. `unit` is the scale the caller applied to the context.
 */
export function drawShareImage(
  ctx: Ctx,
  input: ShareImageInput,
  layout: ShareLayout,
  font: string,
  unit = 1,
): void {
  paint({ layout, font, unit }, ctx, input);
}

/** The fortune as a 1080 x 1350 PNG. It waits for the fonts, so the Chinese renders. */
export async function renderShareImage(input: ShareImageInput): Promise<Blob> {
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = PORTRAIT.width;
  canvas.height = PORTRAIT.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2D canvas');
  drawShareImage(ctx, input, PORTRAIT, UI_FONT);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no PNG'))), 'image/png');
  });
}
