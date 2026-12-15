import { describe, expect, test } from 'vitest';
import { CHUNKS, START_CHUNK } from './chunks';
import { HIT_DEPTH_M } from './tuning';

const MARGIN_M = 4;
const MOVING = ['firecracker', 'dancer', 'lion'] as const;
const pieces = Object.values(CHUNKS).flat();

describe('street piece data', () => {
  test('ids are unique', () => {
    const seen = new Set<string>();
    for (const c of [START_CHUNK, ...pieces]) {
      expect(seen.has(c.id), `${c.id}: id is used by more than one piece`).toBe(false);
      seen.add(c.id);
    }
  });

  test('each piece is listed under its own section', () => {
    for (const [section, chunks] of Object.entries(CHUNKS)) {
      for (const c of chunks) {
        expect(
          c.section,
          `${c.id}: listed under '${section}' but its section is '${c.section}'`,
        ).toBe(section);
      }
    }
  });

  test('every section but the plaza has at least 3 pieces', () => {
    for (const [section, chunks] of Object.entries(CHUNKS)) {
      if (section === 'plaza') continue;
      expect(chunks.length, `${section}: needs at least 3 pieces`).toBeGreaterThanOrEqual(3);
    }
  });

  test.each(MOVING)('at least 3 pieces have a %s', (kind) => {
    const section = kind === 'lion' ? 'temple' : kind;
    const withIt = CHUNKS[section].filter((c) => c.obstacles.some((p) => p.kind === kind));
    expect(
      withIt.length,
      `${section}: only ${withIt.length} pieces have a ${kind} (needs 3)`,
    ).toBeGreaterThanOrEqual(3);
  });

  test('every hit zone stays 4 m from both ends of its piece', () => {
    for (const c of pieces) {
      for (const p of c.obstacles) {
        const half = HIT_DEPTH_M[p.kind] / 2;
        const need = `needs ${MARGIN_M} m`;
        expect(
          p.at - half,
          `${c.id}: ${p.kind} at ${p.at} m is too close to the start (${need})`,
        ).toBeGreaterThanOrEqual(MARGIN_M - 1e-9);
        expect(
          c.lengthM - (p.at + half),
          `${c.id}: ${p.kind} at ${p.at} m is too close to the end (${need})`,
        ).toBeGreaterThanOrEqual(MARGIN_M - 1e-9);
      }
    }
  });

  test('firecrackers cover two adjacent lanes and warn for at least 0.8 s', () => {
    for (const c of pieces) {
      for (const p of c.obstacles) {
        if (p.kind !== 'firecracker') continue;
        expect(
          p.warnS,
          `${c.id}: firecracker at ${p.at} m warns for ${p.warnS} s (needs 0.8 s)`,
        ).toBeGreaterThanOrEqual(0.8);
        expect(
          Math.abs(p.lanes[0] - p.lanes[1]),
          `${c.id}: firecracker at ${p.at} m covers lanes ${p.lanes.join(' and ')} (needs two adjacent lanes)`,
        ).toBe(1);
      }
    }
  });

  test('dancers slide one lane and warn for at least 0.6 s', () => {
    for (const c of pieces) {
      for (const p of c.obstacles) {
        if (p.kind !== 'dancer') continue;
        expect(
          p.warnS,
          `${c.id}: dancer at ${p.at} m warns for ${p.warnS} s (needs 0.6 s)`,
        ).toBeGreaterThanOrEqual(0.6);
        expect(
          Math.abs(p.lane - p.toLane),
          `${c.id}: dancer at ${p.at} m slides from lane ${p.lane} to ${p.toLane} (needs one lane)`,
        ).toBe(1);
      }
    }
  });

  test("a lion's pattern does not start with 'shake'", () => {
    for (const c of pieces) {
      for (const p of c.obstacles) {
        if (p.kind !== 'lion') continue;
        expect(p.pattern[0], `${c.id}: lion at ${p.at} m starts its pattern with 'shake'`).not.toBe(
          'shake',
        );
      }
    }
  });

  test('a lion has its piece to itself', () => {
    for (const c of pieces) {
      const lion = c.obstacles.find((p) => p.kind === 'lion');
      if (!lion) continue;
      expect(
        c.obstacles.length,
        `${c.id}: lion at ${lion.at} m shares its piece with ${c.obstacles.length - 1} other obstacle(s)`,
      ).toBe(1);
    }
  });
});
