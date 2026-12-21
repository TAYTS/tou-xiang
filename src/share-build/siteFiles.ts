// The files at the site's root that are made at build time: the icons, the manifest, robots.txt and sitemap.xml,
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
/** Glyph size of the maskable icon: small enough that a circle mask leaves all of 头 showing. */
const MASKABLE_GLYPH_SCALE = 0.5;

/** The game's description, as in index.html. */
const SITE_DESCRIPTION =
  '抢头香小游戏：除夕夜穿过灯笼老街，第一个把香插进庙里。A Chinese New Year (CNY) game: race down a lantern-lit street to place the first joss stick.';

/** The home-screen icons the manifest lists. */
const MANIFEST_ICONS = [
  { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
] as const;

/** The web app manifest: lets a phone add the game to the home screen and run it full screen. */
function webManifest(): string {
  const night = css(PALETTE.night_navy);
  return `${JSON.stringify(
    {
      name: '头香 Tou Xiang',
      short_name: '头香',
      description: SITE_DESCRIPTION,
      lang: 'zh-CN',
      id: '/',
      start_url: '/',
      scope: '/',
      display: 'fullscreen',
      display_override: ['fullscreen', 'standalone'],
      orientation: 'portrait',
      background_color: night,
      theme_color: night,
      icons: MANIFEST_ICONS,
    },
    null,
    2,
  )}\n`;
}

/** 头 in gold on the full night-blue square. Phones and tabs round the corners themselves. */
async function iconPng(size: number, glyphScale = 0.8): Promise<Buffer> {
  // Drawn 8 times larger and scaled down, so the strokes stay smooth at 16 px.
  const big = size * SUPERSAMPLE;
  const png = drawIcon(big, glyphScale);
  return sharp(png).resize(size, size, { kernel: 'lanczos3' }).png().toBuffer();
}

function drawIcon(size: number, glyphScale: number): Buffer {
  registerShareFonts();
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = css(PALETTE.night_navy);
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = css(PALETTE.gold);
  ctx.font = `800 ${size * glyphScale}px '${SHARE_FONT_FAMILY}'`;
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

/** The game's own page and the credits; the fortune pages stay out. */
function sitemapXml(siteUrl: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${siteUrl}/</loc>
  </url>
  <url>
    <loc>${siteUrl}/credits/</loc>
  </url>
</urlset>
`;
}

/** Writes the icons, manifest.webmanifest, robots.txt and sitemap.xml; returns their paths. */
export async function buildSiteFiles(outDir: string, siteUrl: string): Promise<string[]> {
  const files: Record<string, string | Buffer> = {
    'favicon.ico': ico(
      await Promise.all(ICON_SIZES.map(async (size) => ({ size, png: await iconPng(size) }))),
    ),
    'apple-touch-icon.png': await iconPng(TOUCH_ICON_SIZE),
    'icon-192.png': await iconPng(192),
    'icon-512.png': await iconPng(512),
    'icon-maskable-512.png': await iconPng(512, MASKABLE_GLYPH_SCALE),
    'manifest.webmanifest': webManifest(),
    'robots.txt': robotsTxt(siteUrl),
    'sitemap.xml': sitemapXml(siteUrl),
  };
  await mkdir(outDir, { recursive: true });
  for (const [name, data] of Object.entries(files)) await writeFile(join(outDir, name), data);
  return Object.keys(files);
}
