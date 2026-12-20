import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runnerImport, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

/** Where the site lives, unless SITE_URL says otherwise. Links in the pages and previews use it. */
const DEFAULT_SITE_URL = 'https://touxiang.tayts.me';

function siteUrl(): string {
  const url = (process.env.SITE_URL ?? DEFAULT_SITE_URL).replace(/\/+$/, '');
  if (!/^https?:\/\/[^\s/]+$/.test(url)) throw new Error(`SITE_URL is not an origin: ${url}`);
  return url;
}

type SiteFiles = typeof import('./src/share-build/siteFiles.ts');
let siteFiles: Promise<SiteFiles> | undefined;

function loadSiteFiles(root: string): Promise<SiteFiles> {
  siteFiles ??= runnerImport<SiteFiles>(join(root, 'src/share-build/siteFiles.ts'), {
    configFile: false,
    logLevel: 'error',
  }).then(({ module }) => module);
  return siteFiles;
}

/** Writes the site's address into the tags of index.html, for the build and the dev server. */
export function siteTags(): Plugin {
  let root = '';
  return {
    name: 'site-tags',
    configResolved(config) {
      root = config.root;
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html) {
        return (await loadSiteFiles(root)).fillSiteUrl(html, siteUrl());
      },
    },
  };
}

/**
 * After the bundle is written, adds the page of each shared fortune (/f/3-2), its 600 x 315 link
 * preview and the 404 page to the output folder. Chat apps read the tags of those pages, so there
 * is no server and no client-side router. It runs before the size check, which counts them apart.
 */
export function sharePages(): Plugin {
  let root = '';
  let outDir = '';
  return {
    name: 'share-pages',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = join(root, config.build.outDir);
    },
    closeBundle: {
      sequential: true,
      async handler() {
        // The build code imports a Svelte component, which this config cannot; load it as the
        // server would.
        const { module } = await runnerImport<
          typeof import('./src/share-build/buildSharePages.ts')
        >(join(root, 'src/share-build/buildSharePages.ts'), {
          configFile: false,
          plugins: [svelte()],
          logLevel: 'error',
        });
        const css = [
          await readFile(join(root, 'src/ui/ui.css'), 'utf8'),
          await readFile(join(root, 'src/share-build/page.css'), 'utf8'),
        ].join('\n');
        const { files } = await module.buildSharePages(outDir, siteUrl(), css);
        console.log(`share pages: ${files.length} files in ${outDir}/f and 404.html`);
        const site = await (await loadSiteFiles(root)).buildSiteFiles(outDir, siteUrl());
        console.log(`site files: ${site.join(', ')}`);
      },
    },
  };
}
