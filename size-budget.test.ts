import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { checkBudget, enforceBudget, LIMITS, measureGroups } from './size-budget';

const later = new Set(['characters/dancer.glb']);

test('files are sorted into groups, and the first street leaves out what loads later', () => {
  const sizes = measureGroups(
    [
      { path: 'index.html', wire: 1 },
      { path: 'assets/index-a.js', wire: 10 },
      { path: 'assets/game-b.js', wire: 100 },
      { path: 'assets/style.css', wire: 1000 },
      { path: 'assets/characters/player.glb', wire: 10_000 },
      { path: 'assets/characters/dancer.glb', wire: 100_000 },
      { path: 'sounds/drum.mp3', wire: 1_000_000 },
      { path: 'f/3-2/index.html', wire: 10_000_000 },
      { path: 'f/3-2/preview.png', wire: 100_000_000 },
      { path: '404.html', wire: 1_000_000_000 },
      { path: 'og.png', wire: 10_000_000_000 },
      { path: 'favicon.ico', wire: 100_000_000_000 },
      { path: 'apple-touch-icon.png', wire: 1_000_000_000_000 },
      { path: 'robots.txt', wire: 10_000_000_000_000 },
      { path: 'sitemap.xml', wire: 100_000_000_000_000 },
    ],
    later,
  );
  expect(sizes).toEqual({
    code: 110,
    models: 110_000,
    audio: 1_000_000,
    'first street': 1 + 110 + 1000 + 10_000,
    'share pages': 111_111_110_000_000,
  });
});

test('a group at its limit passes and one byte over fails, naming group, size and limit', () => {
  const ok = { code: 0, models: 0, audio: 0, 'first street': 0, 'share pages': 0 };
  expect(checkBudget({ ...ok, models: LIMITS.models }).failures).toEqual([]);
  const { failures, table } = checkBudget({ ...ok, models: LIMITS.models + 1 });
  expect(failures).toEqual(['Size limit broken: models is 3.50 MB gzipped, limit 3.50 MB.']);
  expect(table).toContain('OVER');
  expect(checkBudget({ ...ok, 'first street': LIMITS['first street'] * 2 }).failures[0]).toMatch(
    /first street is 5\.00 MB .* limit 2\.50 MB/,
  );
});

const dirs: string[] = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

async function output(files: Record<string, Buffer>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'size-budget-'));
  dirs.push(dir);
  for (const [path, bytes] of Object.entries(files)) {
    await mkdir(join(dir, path, '..'), { recursive: true });
    await writeFile(join(dir, path), bytes);
  }
  return dir;
}

test('an output folder within the limits passes and prints the table', async () => {
  const dir = await output({
    'index.html': Buffer.from('<html>'),
    'assets/a.js': Buffer.from('x'),
  });
  const lines: string[] = [];
  await enforceBudget(dir, later, (t) => lines.push(t));
  expect(lines.join('')).toMatch(/audio\s+0\.00 MB/);
});

test('an oversized model in the output fails the check', async () => {
  // Random bytes do not compress, so this weighs 4 MB on the wire.
  const dir = await output({ 'assets/characters/big.glb': randomBytes(4_000_000) });
  await expect(enforceBudget(dir, later, () => {})).rejects.toThrow(
    /models is 4\.00 MB gzipped, limit 3\.50 MB/,
  );
});
