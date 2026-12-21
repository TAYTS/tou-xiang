// What the build lets the page weigh. Sizes are gzipped, which is what goes over the wire.

import { readdir, readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { extname, join, relative } from 'node:path';

const MB = 1_000_000;

/** The limits, bytes gzipped. The build fails when a group goes over its own. */
export const LIMITS = {
  /** All JavaScript. */
  code: 0.5 * MB,
  /** All .glb files, those loaded after the title as well. */
  models: 3.5 * MB,
  /** All sound files. */
  audio: 2 * MB,
  /** Everything loaded before the title is ready: the page, CSS, code and the first models. */
  'first street': 2.5 * MB,
  /** The fortune pages, the icons, the site's preview picture and the crawlers' files: none of it is on the way to the title. */
  'share pages': 3 * MB,
} as const;

export type Group = keyof typeof LIMITS;

/** What only a shared link, a crawler or a tab's icon loads: /f/..., the 404 page and the root files. */
const SITE_FILES = new Set([
  '404.html',
  'og.png',
  'favicon.ico',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'manifest.webmanifest',
  'robots.txt',
  'sitemap.xml',
]);
const isSharePage = (path: string): boolean => path.startsWith('f/') || SITE_FILES.has(path);

const AUDIO = new Set(['.mp3', '.ogg', '.opus', '.wav', '.m4a', '.aac', '.flac', '.weba']);

export interface FileWeight {
  /** Path inside the output folder, with forward slashes. */
  readonly path: string;
  /** Size gzipped, bytes. */
  readonly wire: number;
}

/** Totals per group. `later` holds the models loaded after the title, as `characters/dancer.glb`. */
export function measureGroups(
  files: readonly FileWeight[],
  later: ReadonlySet<string>,
): Record<Group, number> {
  const sizes: Record<Group, number> = {
    code: 0,
    models: 0,
    audio: 0,
    'first street': 0,
    'share pages': 0,
  };
  for (const { path, wire } of files) {
    const ext = extname(path);
    if (isSharePage(path)) {
      sizes['share pages'] += wire;
      continue;
    }
    if (ext === '.js') sizes.code += wire;
    else if (ext === '.glb') sizes.models += wire;
    else if (AUDIO.has(ext)) sizes.audio += wire;
    // Sound files load after the title, and so do the models in `later`.
    if (AUDIO.has(ext) || (ext === '.glb' && later.has(path.replace(/^assets\//, '')))) continue;
    sizes['first street'] += wire;
  }
  return sizes;
}

export interface BudgetReport {
  /** One line per group. */
  readonly table: string;
  /** One message per group over its limit; empty when all is well. */
  readonly failures: readonly string[];
}

const mb = (bytes: number) => `${(bytes / MB).toFixed(2)} MB`;

export function checkBudget(sizes: Readonly<Record<Group, number>>): BudgetReport {
  const groups = Object.keys(LIMITS) as Group[];
  const width = Math.max(...groups.map((g) => g.length));
  const failures: string[] = [];
  const lines = ['size (gzipped)'.padEnd(width) + '  size      limit'];
  for (const group of groups) {
    const size = sizes[group];
    const limit = LIMITS[group];
    const over = size > limit;
    lines.push(
      `${group.padEnd(width)}  ${mb(size).padEnd(8)}  ${mb(limit).padEnd(8)}  ${over ? 'OVER' : 'ok'}`,
    );
    if (over)
      failures.push(`Size limit broken: ${group} is ${mb(size)} gzipped, limit ${mb(limit)}.`);
  }
  return { table: lines.join('\n'), failures };
}

async function* filesIn(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* filesIn(path);
    else yield path;
  }
}

/** Every file in the output folder, gzipped. */
export async function weighOutput(outDir: string): Promise<FileWeight[]> {
  const files: FileWeight[] = [];
  for await (const path of filesIn(outDir)) {
    const bytes = await readFile(path);
    files.push({
      path: relative(outDir, path).split('\\').join('/'),
      wire: gzipSync(bytes, { level: 9 }).length,
    });
  }
  return files;
}

/** Prints the table; throws, naming each group over its limit, when there is one. */
export async function enforceBudget(
  outDir: string,
  later: ReadonlySet<string>,
  log: (text: string) => void = console.log,
): Promise<void> {
  const { table, failures } = checkBudget(measureGroups(await weighOutput(outDir), later));
  log(`\n${table}\n`);
  if (failures.length > 0) throw new Error(failures.join('\n'));
}
