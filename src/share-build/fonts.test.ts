import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fontChars } from './fontChars';

const DIR = new URL('./fonts/', import.meta.url);

/** The code points a TrueType font maps, read from its cmap (formats 4 and 12). */
function mappedCodePoints(file: Buffer): Set<number> {
  const found = new Set<number>();
  const tables = file.readUInt16BE(4);
  let cmap = -1;
  for (let i = 0; i < tables; i++) {
    const at = 12 + i * 16;
    if (file.toString('latin1', at, at + 4) === 'cmap') cmap = file.readUInt32BE(at + 8);
  }
  if (cmap < 0) throw new Error('no cmap table');
  const subtables = file.readUInt16BE(cmap + 2);
  for (let i = 0; i < subtables; i++) {
    const start = cmap + file.readUInt32BE(cmap + 4 + i * 8 + 4);
    const format = file.readUInt16BE(start);
    if (format === 4) {
      const segs = file.readUInt16BE(start + 6) / 2;
      const ends = start + 14;
      const starts = ends + segs * 2 + 2;
      for (let s = 0; s < segs; s++) {
        const last = file.readUInt16BE(ends + s * 2);
        for (let c = file.readUInt16BE(starts + s * 2); c <= last && c < 0xffff; c++) found.add(c);
      }
    } else if (format === 12) {
      const groups = file.readUInt32BE(start + 12);
      for (let g = 0; g < groups; g++) {
        const at = start + 16 + g * 12;
        for (let c = file.readUInt32BE(at); c <= file.readUInt32BE(at + 4); c++) found.add(c);
      }
    }
  }
  return found;
}

const fonts = readdirSync(DIR).filter((f) => f.endsWith('.ttf'));

describe('the build-only fonts', () => {
  it('ships the four weights the drawing asks for', () => {
    expect(fonts).toEqual([400, 600, 700, 800].map((w) => `NotoSansSC-${w}.ttf`));
  });

  it.each(fonts)('%s has every character the previews and pages use', (name) => {
    const mapped = mappedCodePoints(readFileSync(new URL(name, DIR)));
    const missing = [...fontChars()].filter((c) => !mapped.has(c.codePointAt(0)!));
    expect(missing, `missing from ${name}; rebuild the font (fonts/README.md)`).toEqual([]);
  });
});
