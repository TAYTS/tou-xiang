import { describe, expect, it } from 'vitest';
import { FORTUNES } from './fortunes';
import { fortunePath, parseFortunePath } from './shareLink';

const PATHS = [
  '/f/0-1',
  '/f/1-1',
  '/f/1-2',
  '/f/1-3',
  '/f/2-1',
  '/f/2-2',
  '/f/2-3',
  '/f/3-1',
  '/f/3-2',
  '/f/3-3',
];

describe('share links', () => {
  it('gives each of the ten fortunes its path, and reads it back', () => {
    const seen: string[] = [];
    for (const tier of [0, 1, 2, 3] as const) {
      const { blessings } = FORTUNES[tier];
      const cases = tier === 0 ? [null] : blessings;
      cases.forEach((blessing, i) => {
        const path = fortunePath(tier, blessing);
        expect(path).toBe(`/f/${tier}-${i + 1}`);
        expect(parseFortunePath(path)).toEqual({ tier, blessing });
        seen.push(path);
      });
    }
    expect(seen).toEqual([...PATHS].sort());
  });

  it('refuses a blessing that is not in its tier, and paths that are not fortunes', () => {
    expect(() => fortunePath(2, FORTUNES[3].blessings[0]!)).toThrow(RangeError);
    for (const path of ['/f/0-2', '/f/4-1', '/f/3-4', '/f/3-0', '/f/', '/x/3-1', '/f/3-1/'])
      expect(parseFortunePath(path)).toBeNull();
  });
});
