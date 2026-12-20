// The files at the site's root that are made at build time: the icons, robots.txt and sitemap.xml,
// and the site address written into index.html. Loaded by the build only.

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import sharp from 'sharp';
import { PALETTE, css } from '../render/palette';
import { registerShareFonts, SHARE_FONT_FAMILY } from './shareFonts';

/** What index.html has where the site's address goes. */
const PLACEHOLDER = '{{SITE_URL}}';

/** The icon links of every page: the game, the fortune pages and the 404 page. */
export const ICON_LINKS = [
  '<link rel="icon" href="/favicon.ico" sizes="48x48 32x32 16x16" />',
  '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
] as const;

/** index.html with the site's address (no trailing slash) filled in. */
export function fillSiteUrl(html: string, siteUrl: string): string {
  return html.replaceAll(PLACEHOLDER, siteUrl);
}

const ICON_SIZES = [16, 32, 48] as const;
const TOUCH_ICON_SIZE = 180;
const SUPERSAMPLE = 8;

/** 头 in gold on the full night-blue square. Phones and tabs round the corners themselves. */
async function iconPng(size: number): Promise<Buffer> {
  // Drawn 8 times larger and scaled down, so the strokes stay smooth at 16 px.
  const big = size * SUPERSAMPLE;
  const png = drawIcon(big);
  return sharp(png).resize(size, size, { kernel: 'lanczos3' }).png().toBuffer();
}

function drawIcon(size: number): Buffer {
  registerShareFonts();
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = css(PALETTE.night_navy);
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = css(PALETTE.gold);
  ctx.font = `800 ${size * 0.8}px '${SHARE_FONT_FAMILY}'`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  // Centre the drawn glyph, not its line box.
  const m = ctx.measureText('头');
  const x = size / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2;
  const y = size / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  ctx.fillText('头', x, y);
  return canvas.toBuffer('image/png');
}

/** An .ico holding the given PNG pictures: a 6-byte header, a 16-byte entry each, then the data. */
function ico(images: readonly { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size, at); // width; sizes here are under 256
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4); // colour planes
    header.writeUInt16LE(32, at + 6); // bits per pixel
    header.writeUInt32LE(png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.png)]);
}

/** Everything is allowed; the fortune pages say noindex themselves. */
function robotsTxt(siteUrl: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
}

/** Only the game's own page; the fortune pages stay out. */
function sitemapXml(siteUrl: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${siteUrl}/</loc>
  </url>
</urlset>
`;
}

/** Writes favicon.ico, apple-touch-icon.png, robots.txt and sitemap.xml; returns their paths. */
export async function buildSiteFiles(outDir: string, siteUrl: string): Promise<string[]> {
  const files: Record<string, string | Buffer> = {
    'favicon.ico': ico(
      await Promise.all(ICON_SIZES.map(async (size) => ({ size, png: await iconPng(size) }))),
    ),
    'apple-touch-icon.png': await iconPng(TOUCH_ICON_SIZE),
    'robots.txt': robotsTxt(siteUrl),
    'sitemap.xml': sitemapXml(siteUrl),
  };
  await mkdir(outDir, { recursive: true });
  for (const [name, data] of Object.entries(files)) await writeFile(join(outDir, name), data);
  return Object.keys(files);
}
