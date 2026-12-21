import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const source = (name: string): Promise<string> => readFile(new URL(name, import.meta.url), 'utf8');

describe('Vercel Web Analytics', () => {
  it('is loaded by the code after the title, not by the first script', async () => {
    expect(await source('./main.ts')).not.toContain('@vercel/analytics');
    expect(await source('./boot.ts')).toContain("from '@vercel/analytics'");
  });

  it('starts only in the production build', async () => {
    expect(await source('./boot.ts')).toMatch(/if \(import\.meta\.env\.PROD\) inject\(/);
  });

  it('is not in index.html, whose title must show before any script', async () => {
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).not.toContain('insights');
  });
});

describe('Vercel Speed Insights', () => {
  it('is loaded by the code after the title, not by the first script', async () => {
    expect(await source('./main.ts')).not.toContain('@vercel/speed-insights');
    expect(await source('./boot.ts')).toContain("from '@vercel/speed-insights'");
  });

  it('starts only in the production build', async () => {
    expect(await source('./boot.ts')).toMatch(
      /if \(import\.meta\.env\.PROD\) injectSpeedInsights\(/,
    );
  });
});
