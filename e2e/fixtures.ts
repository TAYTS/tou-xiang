import { test as base, expect, type Page } from '@playwright/test';
import { serveDist } from './server.ts';

/** What went wrong on a page, collected while it is open. */
export interface Problems {
  readonly list: string[];
}

/** True for the Vercel-only scripts (/_vercel/insights, /_vercel/speed-insights). They exist only
 *  on Vercel, so the local server answers them with 404 and they are not the game's fault. */
const isVercelOnly = (url: string): boolean => new URL(url).pathname.startsWith('/_vercel/');

function watch(page: Page, allowStatus: ReadonlySet<number>): Problems {
  const list: string[] = [];
  // Chromium logs "Failed to load resource" for every error status, so an answer that is allowed
  // (the 404 page's own) is allowed in the console too.
  const allowed = new Set<string>();
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const { url } = message.location();
    if (isVercelOnly(url || 'http://x/') || allowed.has(url)) return;
    list.push(`console error: ${message.text()}`);
  });
  page.on('pageerror', (error) => list.push(`page error: ${error.message}`));
  page.on('requestfailed', (request) => {
    if (isVercelOnly(request.url())) return;
    list.push(`request failed: ${request.url()} (${request.failure()?.errorText})`);
  });
  page.on('response', (response) => {
    if (isVercelOnly(response.url())) return;
    if (allowStatus.has(response.status())) allowed.add(response.url());
    else if (response.status() >= 400) {
      list.push(`response ${response.status()}: ${response.url()}`);
    }
  });
  return { list };
}

interface Fixtures {
  /** Watches the page for errors. Set `allowStatus` first for a page that answers 404 on purpose. */
  problems: Problems;
  allowStatus: readonly number[];
}

export const test = base.extend<Fixtures, { dist: string }>({
  // One server for all the tests of a worker, on a free port.
  dist: [
    async ({}, use) => {
      const server = await serveDist();
      await use(server.url);
      await server.close();
    },
    { scope: 'worker' },
  ],
  baseURL: ({ dist }, use) => use(dist),
  allowStatus: [[], { option: true }],
  problems: async ({ page, allowStatus }, use, testInfo) => {
    const problems = watch(page, new Set(allowStatus));
    await use(problems);
    // A test that fails on something else (the title never got ready) may have a cause in here.
    if (testInfo.status !== testInfo.expectedStatus && problems.list.length > 0) {
      console.log(`Seen on the page before the failure:\n  ${problems.list.join('\n  ')}`);
    }
  },
});

export { expect };
