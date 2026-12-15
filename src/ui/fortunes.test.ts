import { expect, test } from 'vitest';
import { blessingText, FORTUNES } from './fortunes';
import { BLESSINGS_PER_TIER } from '../sim/tuning';

test('tiers and blessings are the agreed ones', () => {
  expect(FORTUNES).toEqual({
    3: { label: '上上签', blessings: ['心想事成', '大吉大利', '鸿运当头'] },
    2: { label: '上签', blessings: ['万事如意', '年年有余', '步步高升'] },
    1: { label: '中签', blessings: ['平安是福', '岁岁平安', '知足常乐'] },
    0: { label: '再接再厉', blessings: [] },
  });
});

test('the sim draws from pools of the same size', () => {
  expect(BLESSINGS_PER_TIER).toEqual(
    ([0, 1, 2, 3] as const).map((t) => FORTUNES[t].blessings.length),
  );
});

test('blessing numbers are 1-based', () => {
  expect(blessingText(3, 1)).toBe('心想事成');
  expect(blessingText(1, 3)).toBe('知足常乐');
  expect(() => blessingText(0, 0)).toThrow(RangeError);
});
