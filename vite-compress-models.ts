import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import type { Plugin } from 'vite';

async function* glbFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* glbFiles(path);
    else if (entry.name.endsWith('.glb')) yield path;
  }
}

/**
 * After the bundle is written, replaces every .glb that Vite copied from public/
 * into the output folder with a meshopt-compressed one. The sources stay as they are.
 */
export function compressModels(): Plugin {
  let outDir = '';
  return {
    name: 'compress-models',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    async closeBundle() {
      await MeshoptEncoder.ready;
      await MeshoptDecoder.ready;
      const io = new NodeIO()
        .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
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
        await writeFile(path, await io.writeBinary(doc));
      }
    },
  };
}
