// Makes public/og.png, the picture chat apps show when the game's address is shared: a screenshot
// of the title screen at 1200 x 630, taken from a fresh build in headless Chrome. Not part of
// `npm run build`; run it with `npm run og-image` when the look of the title changes.

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import sharp from 'sharp';

const WIDTH = 1200;
const HEIGHT = 630;
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = new URL('../public/og.png', import.meta.url).pathname;
const ROOT = new URL('..', import.meta.url).pathname;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
};

function run(command: string, args: string[], cwd: string): Promise<void> {
  const child = spawn(command, args, { cwd, stdio: 'inherit' });
  return once(child, 'exit').then(([code]) => {
    if (code !== 0) throw new Error(`${command} ${args.join(' ')} failed (${code})`);
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main(): Promise<void> {
  const work = await mkdtemp(join(tmpdir(), 'og-image-'));
  // Inside the project (and gitignored), because the build joins its output folder to the root.
  const buildName = '.cache/og-build';
  const build = join(ROOT, buildName);
  const profile = join(work, 'profile');
  let chrome: ReturnType<typeof spawn> | undefined;
  let server: ReturnType<typeof createServer> | undefined;
  try {
    // Its own build, so the person's dist/ and preview are left alone.
    await run('npx', ['vite', 'build', '--outDir', buildName, '--emptyOutDir'], ROOT);

    server = createServer((req, res) => {
      const path = normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname));
      let file = join(build, path.endsWith('/') ? `${path}index.html` : path);
      if (!file.startsWith(build) || !existsSync(file)) file = join(build, '404.html');
      readFile(file).then(
        (data) => {
          res.writeHead(200, {
            'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
          });
          res.end(data);
        },
        () => {
          res.writeHead(500);
          res.end();
        },
      );
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('no server port');
    const url = `http://127.0.0.1:${address.port}/`;

    chrome = spawn(
      CHROME,
      [
        '--headless=new',
        `--user-data-dir=${profile}`,
        '--disable-extensions',
        '--no-first-run',
        '--no-default-browser-check',
        '--remote-debugging-port=0',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        `--window-size=${WIDTH},${HEIGHT}`,
        'about:blank',
      ],
      { stdio: 'ignore' },
    );
    let debugPort = '';
    for (let i = 0; i < 100 && !debugPort; i++) {
      await sleep(200);
      try {
        debugPort =
          (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0] ?? '';
      } catch {
        // Chrome has not written it yet.
      }
    }
    if (!debugPort) throw new Error('Chrome did not start');

    const target = (await (
      await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })
    ).json()) as { webSocketDebuggerUrl: string };
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await once(socket, 'open');
    let nextId = 0;
    const pending = new Map<number, (result: unknown) => void>();
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data)) as { id?: number; result?: unknown };
      if (message.id !== undefined) pending.get(message.id)?.(message.result);
    });
    const send = <T>(method: string, params: object = {}): Promise<T> =>
      new Promise((resolve) => {
        const id = ++nextId;
        pending.set(id, resolve as (result: unknown) => void);
        socket.send(JSON.stringify({ id, method, params }));
      });
    const evaluate = async <T>(expression: string): Promise<T> => {
      const reply = await send<{ result: { value: T } }>('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      return reply.result.value;
    };

    await send('Emulation.setDeviceMetricsOverride', {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await send('Page.navigate', { url });

    // Ready: the loading bar is gone (the game's own title has taken over), then some frames drawn.
    const deadline = Date.now() + 90_000;
    for (;;) {
      if (
        await evaluate<boolean>(
          `!!document.querySelector('.title') && !document.querySelector('.loadbar')`,
        )
      ) {
        break;
      }
      if (Date.now() > deadline) throw new Error('the title did not finish loading');
      await sleep(250);
    }
    await evaluate(
      `new Promise((done) => { let n = 0; const tick = () => (++n >= 60 ? done(true) : requestAnimationFrame(tick)); tick(); })`,
    );
    const shot = await send<{ data: string }>('Page.captureScreenshot', { format: 'png' });
    socket.close();

    const png = await sharp(Buffer.from(shot.data, 'base64'))
      .png({ palette: true, quality: 90, effort: 10, colours: 256 })
      .toBuffer();
    const { width, height } = await sharp(png).metadata();
    if (width !== WIDTH || height !== HEIGHT) throw new Error(`picture is ${width} x ${height}`);
    await writeFile(OUT, png);
    console.log(`og-image: ${OUT} (${png.length} bytes)`);
  } finally {
    chrome?.kill();
    server?.close();
    await sleep(300);
    await rm(work, { recursive: true, force: true });
    await rm(build, { recursive: true, force: true });
  }
}

await main();
