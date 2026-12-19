import { expect, test } from 'vitest';
import { blessingText, FORTUNES } from './fortunes';

test('tiers and blessings are the agreed ones', () => {
  const pairs = (tier: 0 | 1 | 2 | 3) => [
    [FORTUNES[tier].label.zh, FORTUNES[tier].label.en],
    ...FORTUNES[tier].blessings.map((b) => [b.zh, b.en]),
  ];
  expect(pairs(3)).toEqual([
    ['上上签', 'Supreme fortune'],
    ['心想事成', 'May all your wishes come true'],
    ['大吉大利', 'Great luck and great gain'],
    ['鸿运当头', 'Good fortune is yours'],
  ]);
  expect(pairs(2)).toEqual([
    ['上签', 'Great fortune'],
    ['万事如意', 'May all go as you wish'],
    ['年年有余', 'Plenty, year after year'],
    ['步步高升', 'Rise higher with every step'],
  ]);
  expect(pairs(1)).toEqual([
    ['中签', 'Good fortune'],
    ['平安是福', 'Peace is a blessing'],
    ['岁岁平安', 'Safe and well, year after year'],
    ['知足常乐', 'Content and always happy'],
  ]);
  expect(pairs(0)).toEqual([['再接再厉', 'Try again, keep going!']]);
});

test('a pick in [0, 1) chooses a line, edges included', () => {
  expect(blessingText(3, 0)).toEqual({ zh: '心想事成', en: 'May all your wishes come true' });
  expect(blessingText(3, 0.9999999).zh).toBe('鸿运当头');
  expect(blessingText(2, 0).zh).toBe('万事如意');
  expect(blessingText(2, 0.32).zh).toBe('万事如意');
  expect(blessingText(2, 0.34).zh).toBe('年年有余');
  expect(blessingText(2, 0.66).zh).toBe('年年有余');
  expect(blessingText(2, 0.67).zh).toBe('步步高升');
  expect(() => blessingText(0, 0)).toThrow(RangeError);
  expect(() => blessingText(3, 1)).toThrow(RangeError);
  expect(() => blessingText(3, -0.1)).toThrow(RangeError);
});
