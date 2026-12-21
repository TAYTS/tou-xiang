import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PALETTE } from '../render/palette';
import { FORTUNES } from '../ui/fortunes';
import { buildSharePages } from './buildSharePages';
import { CREDITS } from './credits';

const SITE = 'https://example.test';
const PATHS = ['0-1', '1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '3-1', '3-2', '3-3'];

let out = '';
beforeAll(async () => {
  out = await mkdtemp(join(tmpdir(), 'share-pages-'));
  await buildSharePages(out, SITE, ':root { --gold: gold; }');
});
afterAll(() => rm(out, { recursive: true, force: true }));

const page = (n: string) => readFile(join(out, 'f', n, 'index.html'), 'utf8');
const meta = (html: string, key: string) =>
  new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1];

const ANALYTICS_QUEUE =
  'window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };';
const SPEED_INSIGHTS_QUEUE =
  'window.si = window.si || function () { (window.siq = window.siq || []).push(arguments); };';
/** The pages carry no game code: only the analytics and speed insights queues and their scripts. */
const scripts = (html: string): string[] =>
  [...html.matchAll(/<script\b[^>]*>[^<]*<\/script>/g)].map((m) => m[0].replace(/\s+/g, ' '));
const ANALYTICS_SCRIPTS = [
  `<script> ${ANALYTICS_QUEUE} </script>`,
  '<script defer src="/_vercel/insights/script.js"></script>',
  `<script> ${SPEED_INSIGHTS_QUEUE} </script>`,
  '<script defer src="/_vercel/speed-insights/script.js"></script>',
];

describe('share pages', () => {
  it('writes a page for each of the ten fortunes', async () => {
    for (const n of PATHS) expect((await page(n)).startsWith('<!doctype html>')).toBe(true);
  });

  it('writes each page twice, as <path>.html and as <path>/index.html, with the same HTML', async () => {
    for (const n of PATHS) {
      const flat = await readFile(join(out, 'f', `${n}.html`), 'utf8');
      expect(flat).toBe(await page(n));
    }
  });

  it('titles a page with its tier and blessing, and the fall with its label', async () => {
    expect(await page('2-2')).toContain('<title>上签 · 年年有余 | 头香 Tou Xiang</title>');
    expect(await page('0-1')).toContain('<title>再接再厉 | 头香 Tou Xiang</title>');
  });

  it('describes the fortune in both languages', async () => {
    expect(meta(await page('2-2'), 'description')).toBe(
      '我抽到了上签：年年有余 · I drew Great fortune: Plenty, year after year. 抢头香, a Chinese New Year runner.',
    );
  });

  it('keeps the page out of search and points its canonical link at the site', async () => {
    for (const n of PATHS) {
      const html = await page(n);
      expect(meta(html, 'robots')).toBe('noindex');
      expect(html).toContain(`<link rel="canonical" href="${SITE}/" />`);
    }
  });

  it('gives each page absolute Open Graph and Twitter tags', async () => {
    for (const n of PATHS) {
      const html = await page(n);
      expect(meta(html, 'og:url')).toBe(`${SITE}/f/${n}`);
      expect(meta(html, 'og:image')).toBe(`${SITE}/f/${n}/preview.png`);
      expect(meta(html, 'og:image:width')).toBe('600');
      expect(meta(html, 'og:image:height')).toBe('315');
      expect(meta(html, 'og:type')).toBe('website');
      expect(meta(html, 'og:site_name')).toBe('头香 Tou Xiang');
      expect(meta(html, 'og:image:alt')).toBeTruthy();
      expect(meta(html, 'twitter:card')).toBe('summary_large_image');
    }
  });

  it('shows the card, the heading for a draw only, and a link back to the game', async () => {
    const win = await page('3-1');
    expect(win).toContain(FORTUNES[3].blessings[0]!.zh);
    expect(win).toContain("You're first!");
    expect(win).toContain('<a class="play" href="/">');
    expect(scripts(win)).toEqual(ANALYTICS_SCRIPTS);
    expect(await page('0-1')).not.toContain("You're first!");
  });

  it('paints each preview as a 600 x 315 PNG under 300 kB', async () => {
    for (const n of PATHS) {
      const file = join(out, 'f', n, 'preview.png');
      const png = await readFile(file);
      expect(png.subarray(1, 4).toString()).toBe('PNG');
      expect(png.readUInt32BE(16)).toBe(600);
      expect(png.readUInt32BE(20)).toBe(315);
      expect((await stat(file)).size).toBeLessThan(300_000);
    }
  });

  it('fills both sides of a preview with the night blue and puts the envelope between them', async () => {
    for (const n of ['3-3', '0-1']) {
      const img = await loadImage(join(out, 'f', n, 'preview.png'));
      const ctx = createCanvas(img.width, img.height).getContext('2d');
      ctx.drawImage(img, 0, 0);
      const px = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data];
      const c = PALETTE.night_navy;
      const navy = [(c >> 16) & 255, (c >> 8) & 255, c & 255, 255];
      for (const y of [0, 100, img.height - 1]) {
        expect(px(0, y)).toEqual(navy);
        expect(px(img.width - 1, y)).toEqual(navy);
      }
      // The centre column is the envelope, from the top edge to the bottom.
      expect(px(img.width / 2, 0)).not.toEqual(navy);
      expect(px(img.width / 2, img.height - 1)).not.toEqual(navy);
    }
  });

  it('writes a bilingual 404 page that links to the game', async () => {
    const html = await readFile(join(out, '404.html'), 'utf8');
    expect(html).toContain('找不到这一页');
    expect(html).toContain('Page not found');
    expect(html).toContain('href="/"');
  });

  it('loads Vercel Web Analytics and Speed Insights on the fortune pages and the 404 page, and nothing else', async () => {
    for (const n of PATHS) expect(scripts(await page(n))).toEqual(ANALYTICS_SCRIPTS);
    expect(scripts(await readFile(join(out, '404.html'), 'utf8'))).toEqual(ANALYTICS_SCRIPTS);
  });
});

describe('credits page', () => {
  const credits = () => readFile(join(out, 'credits', 'index.html'), 'utf8');

  it('is written as credits/index.html and credits.html, with the same HTML', async () => {
    const flat = await readFile(join(out, 'credits.html'), 'utf8');
    expect(flat).toBe(await credits());
  });

  it('is titled 鸣谢 / Credits and links back to the game', async () => {
    const html = await credits();
    expect(html).toContain('<title>鸣谢 · Credits | 头香 Tou Xiang</title>');
    expect(html).toContain('<a class="play" href="/">');
    expect(html).toContain(`<link rel="canonical" href="${SITE}/credits/" />`);
  });

  it('lists every sound with its licence link, the CC BY one among them', async () => {
    const html = await credits();
    for (const { file } of CREDITS) expect(html).toContain(`class="credit" data-file="${file}"`);
    expect(html).toContain('href="https://creativecommons.org/licenses/by/4.0/"');
    expect(html).not.toContain('来源不明');
    expect(html.match(/已剪辑 \/ edited/g)).toHaveLength(CREDITS.length);
  });

  it('carries no game code, only the analytics scripts', async () => {
    expect(scripts(await credits())).toEqual(ANALYTICS_SCRIPTS);
  });
});
