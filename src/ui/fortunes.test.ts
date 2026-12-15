import { expect, test } from 'vitest';
import { blessingText, FORTUNES } from './fortunes';

test('tiers and blessings are the agreed ones', () => {
  expect(FORTUNES).toEqual({
    3: { label: '上上签', blessings: ['心想事成', '大吉大利', '鸿运当头'] },
    2: { label: '上签', blessings: ['万事如意', '年年有余', '步步高升'] },
    1: { label: '中签', blessings: ['平安是福', '岁岁平安', '知足常乐'] },
    0: { label: '再接再厉', blessings: [] },
  });
});

test('a pick in [0, 1) chooses a line, edges included', () => {
  expect(blessingText(3, 0)).toBe('心想事成');
  expect(blessingText(3, 0.9999999)).toBe('鸿运当头');
  expect(blessingText(2, 0)).toBe('万事如意');
  expect(blessingText(2, 0.32)).toBe('万事如意');
  expect(blessingText(2, 0.34)).toBe('年年有余');
  expect(blessingText(2, 0.66)).toBe('年年有余');
  expect(blessingText(2, 0.67)).toBe('步步高升');
  expect(() => blessingText(0, 0)).toThrow(RangeError);
  expect(() => blessingText(3, 1)).toThrow(RangeError);
  expect(() => blessingText(3, -0.1)).toThrow(RangeError);
});
