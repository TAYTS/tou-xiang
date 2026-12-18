/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { PALETTE } from './palette';

const SWATCH = 16;
const GRID = 4;

/** Decodes an 8-bit RGB or RGBA, non-interlaced PNG into rows of RGB bytes. */
function decodePng(bytes: Buffer) {
  let width = 0;
  let height = 0;
  let channels = 0;
  const idat: Buffer[] = [];
  for (let pos = 8; pos < bytes.length;) {
    const length = bytes.readUInt32BE(pos);
    const type = bytes.toString('ascii', pos + 4, pos + 8);
    const data = bytes.subarray(pos + 8, pos + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const depth = data[8];
      const colourType = data[9];
      if (depth !== 8 || (colourType !== 2 && colourType !== 6) || data[12] !== 0) {
        throw new Error('palette.png must be 8-bit RGB or RGBA, not interlaced');
      }
      channels = colourType === 2 ? 3 : 4;
    } else if (type === 'IDAT') {
      idat.push(data);
    }
    pos += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  const at = (buffer: Buffer, i: number) => buffer[i] ?? 0;
  for (let y = 0; y < height; y++) {
    const filter = at(raw, y * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const value = at(raw, y * (stride + 1) + 1 + i);
      const left = i >= channels ? at(pixels, y * stride + i - channels) : 0;
      const up = y > 0 ? at(pixels, (y - 1) * stride + i) : 0;
      const upLeft = y > 0 && i >= channels ? at(pixels, (y - 1) * stride + i - channels) : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = up;
      else if (filter === 3) predictor = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      }
      pixels[y * stride + i] = (value + predictor) & 0xff;
    }
  }
  return {
    width,
    rgbAt(x: number, y: number): [number, number, number] {
      const o = (y * width + x) * channels;
      return [at(pixels, o), at(pixels, o + 1), at(pixels, o + 2)];
    },
  };
}

const channelsOf = (hex: number): [number, number, number] => [
  (hex >> 16) & 0xff,
  (hex >> 8) & 0xff,
  hex & 0xff,
];

const colours = Object.entries(PALETTE);

test('PALETTE has the colours of public/assets/palette.png, swatch by swatch', () => {
  expect(colours).toHaveLength(GRID * GRID);
  const image = decodePng(
    readFileSync(new URL('../../public/assets/palette.png', import.meta.url)),
  );
  expect(image.width).toBe(SWATCH * GRID);
  colours.forEach(([name, hex], index) => {
    const x = (index % GRID) * SWATCH + SWATCH / 2;
    const y = Math.floor(index / GRID) * SWATCH + SWATCH / 2;
    const actual = image.rgbAt(x, y);
    const expected = channelsOf(hex);
    for (const c of [0, 1, 2] as const) {
      expect(
        Math.abs(actual[c] - expected[c]),
        `${name} (swatch ${index + 1})`,
      ).toBeLessThanOrEqual(1);
    }
  });
});

test('the palette custom properties in ui.css equal PALETTE, in order', () => {
  const css = readFileSync(new URL('../ui/ui.css', import.meta.url), 'utf8');
  const root = /:root\s*{([^}]*)}/.exec(css)?.[1] ?? '';
  const props = [...root.matchAll(/--([a-z-]+):\s*#([0-9a-f]{6})\s*;/g)].slice(0, colours.length);
  expect(props.map((m) => [m[1], parseInt(m[2] ?? '', 16)])).toEqual(
    colours.map(([name, hex]) => [name.replaceAll('_', '-'), hex]),
  );
});
