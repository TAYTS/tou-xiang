// Writes the share pages and their preview pictures into the output folder: /f/<tier>-<n>/ for
// each of the ten fortunes, the credits page and 404.html. Loaded by the build only; nothing here ships to players.

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { render } from 'svelte/server';
import FortuneCard from '../ui/components/FortuneCard.svelte';
import { FORTUNES } from '../ui/fortunes';
import { LABELS, type Text } from '../ui/labels';
import { fortunePath, parseFortunePath } from '../ui/shareLink';
import { creditsPage, fortunePage, notFoundPage } from './fortunePages';
import { previewImage } from './previewImage';

export interface SharePagesResult {
  /** Paths written, relative to the output folder. */
  readonly files: readonly string[];
}

/** All ten fortunes, as their paths. */
function allPaths(): string[] {
  const paths = [fortunePath(0, null)];
  for (const tier of [1, 2, 3] as const) {
    for (const blessing of FORTUNES[tier].blessings) paths.push(fortunePath(tier, blessing));
  }
  return paths;
}

async function write(outDir: string, file: string, data: string | Buffer): Promise<void> {
  const path = join(outDir, file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data);
}

/** `css` is the game's stylesheet followed by the pages' own. */
export async function buildSharePages(
  outDir: string,
  siteUrl: string,
  css: string,
): Promise<SharePagesResult> {
  const files: string[] = [];
  for (const path of allPaths()) {
    const fortune = parseFortunePath(path);
    if (!fortune) throw new Error(`no fortune at ${path}`);
    const { tier } = fortune;
    const blessing: Text | null = fortune.blessing;
    const title = tier === 0 ? null : LABELS.first;
    const { body } = render(FortuneCard, { props: { tier, blessing, title } });
    const dir = path.slice(1);
    // Both forms of the address work: /f/3-2 is the .html file, /f/3-2/ the folder's index.
    const html = fortunePage({ tier, blessing, siteUrl, cardHtml: body, css });
    await write(outDir, `${dir}/index.html`, html);
    await write(outDir, `${dir}.html`, html);
    await write(outDir, `${dir}/preview.png`, previewImage(tier, blessing));
    files.push(`${dir}/index.html`, `${dir}.html`, `${dir}/preview.png`);
  }
  await write(outDir, '404.html', notFoundPage(css));
  files.push('404.html');
  // Both forms of the address work: /credits is the .html file, /credits/ the folder's index.
  const credits = creditsPage(siteUrl, css);
  await write(outDir, 'credits/index.html', credits);
  await write(outDir, 'credits.html', credits);
  files.push('credits/index.html', 'credits.html');
  return { files };
}
