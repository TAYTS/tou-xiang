// The small first script: it downloads the game's code and the first street's models, filling the
// title's bar as they arrive, then starts the game. Imports no three.js, so the title and bar show before that code has loaded.

import { inject } from '@vercel/analytics';
import { LABELS } from './ui/labels';
import { createLoadProgress, readWithProgress } from './ui/loadProgress';

/** Written into index.html by the build: the game chunk's address and the sizes of the files. */
interface Sizes {
  readonly chunk?: string;
  /** What the chunk costs on the wire (compressed), against its decoded size in `sizes`. */
  readonly chunkWire?: number;
  readonly sizes?: Readonly<Record<string, number>>;
}

function readSizes(): Sizes {
  const text = document.getElementById('boot-sizes')?.textContent;
  return text ? (JSON.parse(text) as Sizes) : {};
}

// Initialize Vercel Analytics
inject();

async function main(): Promise<void> {
  const bar = document.querySelector<HTMLElement>('.title .loadbar b');
  // Fills the static title's bar until the game's code takes the screens over.
  let fill = (fraction: number): void => {
    if (bar) bar.style.transform = `scaleX(${fraction})`;
  };
  const progress = createLoadProgress((fraction) => fill(fraction));
  const { chunk, chunkWire, sizes = {} } = readSizes();
  for (const [url, bytes] of Object.entries(sizes)) {
    progress.expect(url, bytes, url === chunk ? chunkWire : 0);
  }

  // The page preloads the models and the chunk; these reads take the preloaded responses and
  // count their bytes as they come, which the loader's own fetch of a preload does not show.
  const download = async (url: string): Promise<ArrayBuffer> => {
    const bytes = await readWithProgress(await fetch(url), (loaded) =>
      progress.update(url, loaded),
    );
    progress.finish(url);
    return bytes;
  };
  const files = new Map<string, Promise<ArrayBuffer>>();
  for (const url of Object.keys(sizes)) if (url !== chunk) files.set(url, download(url));
  if (chunk) {
    await download(chunk); // the import after it finds the file in the browser's cache
  }
  const { boot } = await import('./boot');
  boot(progress, files, (next) => (fill = next));
}

main().catch((error: unknown) => {
  console.error(error);
  // The game's own screens are not there; offer a reload on the title.
  const hint = document.querySelector('.title .hint');
  if (hint) {
    const zh = document.createElement('span');
    zh.className = 'zh';
    zh.textContent = LABELS.loadFailed.zh;
    const en = document.createElement('span');
    en.className = 'en';
    en.textContent = LABELS.loadFailed.en;
    hint.replaceChildren(zh, en);
  }
  document.querySelector('.title .loadbar')?.setAttribute('hidden', '');
  window.addEventListener('pointerup', () => location.reload());
});
