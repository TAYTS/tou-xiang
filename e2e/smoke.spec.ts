// Smoke test of the built game (dist/) in headless Chromium: the game starts and runs, the shared
// fortune page and the 404 page show, and none of them logs an error.

import { expect, test } from './fixtures.ts';

const RUN_MS = 5000;

test('the game loads, starts a run and plays 5 seconds without errors', async ({
  page,
  problems,
  hasTouch,
}, testInfo) => {
  await page.goto('/');
  await expect(page).toHaveTitle('头香 Tou Xiang');

  // Loaded: the game's own title screen has taken over from the static one and the bar is gone,
  // leaving the "tap to start" hint.
  const title = page.locator('.screen.title');
  await expect(title.locator('.loadbar')).toHaveCount(0, { timeout: 60_000 });
  await expect(title.locator('.hint .en')).toHaveText('Tap to start');

  // Tap to start, as a finger on a phone and a click on a desktop.
  if (hasTouch) await page.touchscreen.tap(100, 300);
  else await page.mouse.click(100, 300);

  // The run has begun: the title is gone and the HUD is up.
  const hud = page.locator('.hud');
  await expect(hud).toBeVisible();
  await expect(title).toHaveCount(0);
  const progress = hud.locator('.progress b');
  const before = await progress.evaluate((bar) => (bar as HTMLElement).style.transform);

  // A run takes this long in real time; there is no event to wait for.
  await page.waitForTimeout(RUN_MS);

  // The game moved forward (the runner is on the street, not stuck) and drew into the canvas.
  const after = await progress.evaluate((bar) => (bar as HTMLElement).style.transform);
  expect(after, 'the progress bar did not move: the run is stuck').not.toBe(before);
  const canvas = page.locator('#game');
  expect(await canvas.evaluate((c) => (c as HTMLCanvasElement).width)).toBeGreaterThan(0);

  await page.screenshot({ path: testInfo.outputPath('game.png') });
  expect(problems.list).toEqual([]);
});

test('/f/3-2 shows the fortune page', async ({ page, problems }) => {
  const response = await page.goto('/f/3-2');
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/上上签/);
  await expect(page.getByRole('link', { name: /去抢头香/ })).toHaveAttribute('href', '/');
  expect(problems.list).toEqual([]);
});

test('/manifest.webmanifest is served as a manifest with working icons', async ({
  page,
  request,
}) => {
  await page.goto('/');
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const response = await request.get(href ?? '');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/manifest+json');
  const manifest = (await response.json()) as { icons: { src: string }[] };
  for (const icon of manifest.icons) expect((await request.get(icon.src)).status()).toBe(200);
});

test.describe('a missing path', () => {
  test.use({ allowStatus: [404] });

  test('/nope answers 404 and shows the 404 page', async ({ page, problems }) => {
    const response = await page.goto('/nope');
    expect(response?.status()).toBe(404);
    await expect(page).toHaveTitle(/找不到这一页/);
    await expect(page.locator('.tier .zh')).toHaveText('找不到这一页');
    expect(problems.list).toEqual([]);
  });
});
