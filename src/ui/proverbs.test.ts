import { expect, test } from 'vitest';
import { proverbText } from './proverbs';

test('every banner key shows its proverb with its English', () => {
  const more = { zh: '欲速则不达', en: 'More haste, less speed' };
  expect(proverbText('child')).toEqual(more);
  expect(proverbText('parent_child')).toEqual(more);
  expect(proverbText('stall')).toEqual({ zh: '吃一堑，长一智', en: 'Every fall makes you wiser' });
  expect(proverbText('dancer')).toEqual({
    zh: '塞翁失马，焉知非福',
    en: 'A loss may be a blessing in disguise',
  });
  expect(proverbText('firecracker')).toEqual({
    zh: '不经一番寒彻骨，怎得梅花扑鼻香',
    en: "No plum blossom's scent without the winter's cold",
  });
  expect(proverbText('lion')).toEqual({ zh: '好事多磨', en: 'Good things take time' });
});

test('generic picks one of the three lines', () => {
  expect([0, 0.5, 0.999].map((pick) => proverbText('generic', pick))).toEqual([
    { zh: '失败乃成功之母', en: 'Failure is the mother of success' },
    { zh: '千里之行，始于足下', en: 'A journey of a thousand miles begins with one step' },
    { zh: '有志者，事竟成', en: "Where there's a will, there's a way" },
  ]);
});
