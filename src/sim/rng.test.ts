import { expect, test } from 'vitest';
import { createRng, randomInt } from './rng';

test('same seed, same sequence', () => {
  const a = createRng(42);
  const b = createRng(42);
  for (let i = 0; i < 100; i++) expect(a()).toBe(b());
});

test('values stay in range', () => {
  const rng = createRng(7);
  for (let i = 0; i < 1000; i++) {
    const n = randomInt(rng, 3);
    expect([0, 1, 2]).toContain(n);
  }
});
