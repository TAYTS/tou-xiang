// A small static server for dist/ that answers the way Vercel does for this site (vercel.json has
// cleanUrls): /f/3-2 serves f/3-2.html, and an unknown path gets dist/404.html with status 404.
// `vite preview` does neither, so the browser tests use this instead.

import { once } from 'node:events';
import { existsSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize, sep } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};

const isFile = (path: string): boolean => existsSync(path) && statSync(path).isFile();

/** The file Vercel would serve for this path, or undefined for a 404. */
function resolve(pathname: string): string | undefined {
  const path = normalize(pathname);
  const base = join(DIST, path);
  if (base !== DIST.slice(0, -1) && !base.startsWith(DIST)) return undefined;
  const candidates = path.endsWith(sep)
    ? [join(base, 'index.html')]
    : [base, `${base}.html`, join(base, 'index.html')];
  return candidates.find(isFile);
}

export interface DistServer {
  readonly url: string;
  close(): Promise<void>;
}

/** Starts the server on a free port of the machine. */
export async function serveDist(): Promise<DistServer> {
  if (!isFile(join(DIST, 'index.html'))) throw new Error('dist/ is missing: run `npm run build`');
  const server: Server = createServer((req, res) => {
    const found = resolve(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname));
    const file = found ?? join(DIST, '404.html');
    readFile(file).then(
      (data) => {
        res.writeHead(found ? 200 : 404, {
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
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    close: async () => {
      server.close();
      server.closeAllConnections();
      await once(server, 'close');
    },
  };
}
