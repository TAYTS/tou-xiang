import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildSiteFiles, fillSiteUrl, ICON_LINKS } from './siteFiles';

const SITE = 'https://example.test';
const root = new URL('../../', import.meta.url);

let out = '';
beforeAll(async () => {
  out = await mkdtemp(join(tmpdir(), 'site-files-'));
  await buildSiteFiles(out, SITE);
});
afterAll(() => rm(out, { recursive: true, force: true }));

const PNG_SIGNATURE = '89504e470d0a1a0a';
const pngSize = (png: Buffer) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });

describe('index.html tags', async () => {
  const html = fillSiteUrl(await readFile(new URL('index.html', root), 'utf8'), SITE);
  const meta = (key: string) =>
    new RegExp(`<meta\\s+(?:property|name)="${key}"\\s+content="([^"]*)"`).exec(html)?.[1];

  it('has no address left to fill in', () => {
    expect(html).not.toContain('{{');
  });

  it('describes the game in both languages', () => {
    const description = meta('description') ?? '';
    expect(description).toMatch(/抢头香/);
    expect(description).toMatch(/Chinese New Year \(CNY\)/);
    expect(meta('og:description')).toBe(description);
    expect(meta('twitter:description')).toBe(description);
  });

  it('keeps the plain title', () => {
    expect(html).toContain('<title>头香 Tou Xiang</title>');
    expect(meta('og:title')).toBe(meta('twitter:title'));
  });

  it('describes the game as structured data with absolute addresses', () => {
    const json = /<script type="application\/ld\+json">([^<]*)<\/script>/.exec(html)?.[1] ?? '';
    const data = JSON.parse(json) as Record<string, unknown>;
    expect(data['@type']).toBe('VideoGame');
    expect(data.url).toBe(`${SITE}/`);
    expect(data.image).toBe(`${SITE}/og.png`);
    expect(data.inLanguage).toEqual(['zh-CN', 'en']);
  });

  it('points the canonical link and og:url at the site root', () => {
    expect(html).toContain(`<link rel="canonical" href="${SITE}/" />`);
    expect(meta('og:url')).toBe(`${SITE}/`);
  });

  it('names the preview picture by absolute address and its size', () => {
    expect(meta('og:image')).toBe(`${SITE}/og.png`);
    expect(meta('twitter:image')).toBe(`${SITE}/og.png`);
    expect(meta('og:image:type')).toBe('image/png');
    expect(meta('og:image:width')).toBe('1200');
    expect(meta('og:image:height')).toBe('630');
    expect(meta('og:image:alt')).toBeTruthy();
    expect(meta('twitter:image:alt')).toBeTruthy();
    expect(meta('twitter:card')).toBe('summary_large_image');
  });

  it('sets the site name and locales', () => {
    expect(meta('og:site_name')).toBe('头香 Tou Xiang');
    expect(meta('og:type')).toBe('website');
    expect(meta('og:locale')).toBe('zh_CN');
    expect(meta('og:locale:alternate')).toBe('en_US');
  });

  it('links the same icons as the other pages', () => {
    for (const link of ICON_LINKS) expect(html).toContain(link);
    expect(html).not.toContain('href="data:,"');
  });
});

describe('icons', () => {
  it('writes favicon.ico with 16, 32 and 48 px PNG pictures', async () => {
    const ico = await readFile(join(out, 'favicon.ico'));
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 3]);
    const sizes: number[] = [];
    for (let i = 0; i < 3; i++) {
      const entry = 6 + 16 * i;
      const length = ico.readUInt32LE(entry + 8);
      const png = ico.subarray(ico.readUInt32LE(entry + 12), ico.readUInt32LE(entry + 12) + length);
      expect(png.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE);
      expect(pngSize(png)).toEqual({
        width: ico.readUInt8(entry),
        height: ico.readUInt8(entry + 1),
      });
      sizes.push(ico.readUInt8(entry));
    }
    expect(sizes).toEqual([16, 32, 48]);
  });

  it('writes apple-touch-icon.png at 180 x 180', async () => {
    const png = await readFile(join(out, 'apple-touch-icon.png'));
    expect(png.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE);
    expect(pngSize(png)).toEqual({ width: 180, height: 180 });
  });
});

describe('og.png', () => {
  it('is 1200 x 630 and under 300 kB', async () => {
    const png = await readFile(new URL('public/og.png', root));
    expect(png.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE);
    expect(pngSize(png)).toEqual({ width: 1200, height: 630 });
    expect(png.length).toBeLessThan(300_000);
  });
});

describe('crawler files', () => {
  it('lets everything in and names the sitemap', async () => {
    const robots = await readFile(join(out, 'robots.txt'), 'utf8');
    expect(robots).toContain('User-agent: *\nAllow: /\n');
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    expect(robots).not.toMatch(/Disallow/);
  });

  it('lists only the site root in the sitemap', async () => {
    const sitemap = await readFile(join(out, 'sitemap.xml'), 'utf8');
    expect([...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1])).toEqual([`${SITE}/`]);
  });
});
