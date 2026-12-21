import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join, relative } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import {
  EXTMeshoptCompression,
  EXTTextureWebP,
  KHRMeshQuantization,
} from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import type { HtmlTagDescriptor, Plugin } from 'vite';
import { enforceBudget } from './size-budget.ts';

/** Where the page keeps the sizes of what it loads; the build fills it in once the models are compressed. */
const SIZES_ID = 'boot-sizes';

/** Textures above this many bytes become WebP; the small palette textures stay exact PNGs. */
const WEBP_ABOVE_BYTES = 50_000;
const WEBP_QUALITY = 90;

/** Loaded after the title screen, so the page does not preload them. */
const LOADED_LATER = new Set([
  'characters/dancer.glb',
  'characters/lion_pair.glb',
  'env/temple_gate.glb',
  'env/censer.glb',
]);

/** The background music: part of the first load, though it is a sound, not a model. */
const MUSIC = 'assets/audio/music.m4a';

async function* glbFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* glbFiles(path);
    else if (entry.name.endsWith('.glb')) yield path;
  }
}

/**
 * Preloads the game's code and the .glb files the first screen needs. After the bundle is written,
 * replaces every .glb that Vite copied from public/ into the output folder with a
 * meshopt-compressed one (large textures as WebP), and writes the sizes of all of those into the
 * page, so the title's loading bar knows its total. The sources stay as they are. Last, fails the
 * build if what ships is over its size limits (size-budget.ts).
 */
export function compressModels(): Plugin {
  let outDir = '';
  let publicDir = '';
  let base = '/';
  let chunk: { href: string; bytes: number; wire: number } | null = null;
  return {
    name: 'compress-models',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
      publicDir = config.publicDir;
      base = config.base;
    },
    // The first script fetches the models once it runs; preloading them starts the downloads with
    // the page instead. Their addresses never change, so the page can name them up front.
    async transformIndexHtml(_html, ctx): Promise<HtmlTagDescriptor[]> {
      const tags: HtmlTagDescriptor[] = [];
      const models: HtmlTagDescriptor[] = [];
      for await (const path of glbFiles(publicDir)) {
        const file = relative(publicDir, path).split('\\').join('/');
        if (LOADED_LATER.has(file.replace(/^assets\//, ''))) continue;
        const href = base + file;
        models.push({
          tag: 'link',
          attrs: { rel: 'preload', as: 'fetch', crossorigin: '', href },
          injectTo: 'head',
        });
      }
      models.push({
        tag: 'link',
        attrs: { rel: 'preload', as: 'fetch', crossorigin: '', href: base + MUSIC },
        injectTo: 'head',
      });
      models.sort((a, b) => a.attrs!.href!.toString().localeCompare(b.attrs!.href!.toString()));
      // The game's code (three.js and all) is the one dynamic import of the small first script.
      // The first script reads this preloaded copy to count its bytes, then imports it from the cache.
      for (const file of Object.values(ctx.bundle ?? {})) {
        if (file.type === 'chunk' && file.isDynamicEntry) {
          chunk = {
            href: base + file.fileName,
            bytes: Buffer.byteLength(file.code),
            wire: gzipSync(file.code, { level: 9 }).length,
          };
          tags.push({
            tag: 'link',
            attrs: { rel: 'preload', as: 'fetch', crossorigin: '', href: chunk.href },
            injectTo: 'head',
          });
        }
      }
      // Sizes are known only after compression; closeBundle fills this in.
      tags.push({
        tag: 'script',
        attrs: { type: 'application/json', id: SIZES_ID },
        children: '{}',
        injectTo: 'head-prepend',
      });
      return [...tags, ...models];
    },
    async closeBundle() {
      async function writeSizes(): Promise<void> {
        const sizes: Record<string, number> = {};
        if (chunk) sizes[chunk.href] = chunk.bytes;
        for await (const path of glbFiles(outDir)) {
          const file = relative(outDir, path).split('\\').join('/');
          if (LOADED_LATER.has(file.replace(/^assets\//, ''))) continue;
          sizes[base + file] = (await stat(path)).size;
        }
        sizes[base + MUSIC] = (await stat(join(outDir, MUSIC))).size;
        const page = join(outDir, 'index.html');
        const html = await readFile(page, 'utf8');
        const json = JSON.stringify({ chunk: chunk?.href, chunkWire: chunk?.wire, sizes });
        await writeFile(
          page,
          html.replace(
            new RegExp(`(<script[^>]*id="${SIZES_ID}"[^>]*>)\\{\\}(</script>)`),
            (_, open: string, close: string) => `${open}${json}${close}`,
          ),
        );
      }

      await MeshoptEncoder.ready;
      await MeshoptDecoder.ready;
      const io = new NodeIO()
        .registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization])
        .registerDependencies({
          'meshopt.encoder': MeshoptEncoder,
          'meshopt.decoder': MeshoptDecoder,
        });
      for await (const path of glbFiles(outDir)) {
        const doc = await io.read(path);
        // What meshopt() does (reorder, quantize, mark as compressed), except that static models
        // keep float positions: quantized ones need a scale and offset on the mesh's node, and the
        // code reads a static mesh's geometry without its node. Skinned models ignore that node.
        const skinned = doc.getRoot().listSkins().length > 0;
        await doc.transform(
          reorder({ encoder: MeshoptEncoder, target: 'size' }),
          quantize({ pattern: skinned ? /.*/ : /^(?!POSITION$)/ }),
        );
        doc
          .createExtension(EXTMeshoptCompression)
          .setRequired(true)
          .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
        let webp = false;
        for (const texture of doc.getRoot().listTextures()) {
          const image = texture.getImage();
          if (!image || image.length <= WEBP_ABOVE_BYTES) continue;
          const converted = await sharp(image).webp({ quality: WEBP_QUALITY }).toBuffer();
          texture.setImage(new Uint8Array(converted)).setMimeType('image/webp');
          webp = true;
        }
        if (webp) doc.createExtension(EXTTextureWebP).setRequired(true);
        await writeFile(path, await io.writeBinary(doc));
      }
      await writeSizes();
      await enforceBudget(outDir, LOADED_LATER);
    },
  };
}
