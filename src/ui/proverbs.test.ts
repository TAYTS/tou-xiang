import { expect, test } from 'vitest';
import { proverbText } from './proverbs';

test('every banner key shows its proverb', () => {
  expect(proverbText('child')).toBe('欲速则不达');
  expect(proverbText('parent_child')).toBe('欲速则不达');
  expect(proverbText('stall')).toBe('吃一堑，长一智');
  expect(proverbText('dancer')).toBe('塞翁失马，焉知非福');
  expect(proverbText('firecracker')).toBe('不经一番寒彻骨，怎得梅花扑鼻香');
  expect(proverbText('lion')).toBe('好事多磨');
});

test('generic picks one of the three lines', () => {
  expect([0, 0.5, 0.999].map((pick) => proverbText('generic', pick))).toEqual([
    '失败乃成功之母',
    '千里之行，始于足下',
    '有志者，事竟成',
  ]);
});
