// Banner texts.

import type { Text } from './labels';
import type { BannerKey } from '../sim/types';

/** The sim does not emit `generic` yet. */
const GENERIC_PROVERBS: readonly Text[] = [
  { zh: '失败乃成功之母', en: 'Failure is the mother of success' },
  { zh: '千里之行，始于足下', en: 'A journey of a thousand miles begins with one step' },
  { zh: '有志者，事竟成', en: "Where there's a will, there's a way" },
];

const MORE_HASTE: Text = { zh: '欲速则不达', en: 'More haste, less speed' };

const PROVERBS: Readonly<Record<Exclude<BannerKey, 'generic' | 'first_snap'>, Text>> = {
  child: MORE_HASTE,
  parent_child: MORE_HASTE,
  stall: { zh: '吃一堑，长一智', en: 'Every fall makes you wiser' },
  dancer: { zh: '塞翁失马，焉知非福', en: 'A loss may be a blessing in disguise' },
  firecracker: {
    zh: '不经一番寒彻骨，怎得梅花扑鼻香',
    en: "No plum blossom's scent without the winter's cold",
  },
  lion: { zh: '好事多磨', en: 'Good things take time' },
};

/** `pick` in [0, 1) chooses the generic line. */
export function proverbText(key: BannerKey, pick = Math.random()): Text {
  // first_snap is never emitted and has no line of its own.
  if (key !== 'generic' && key !== 'first_snap') return PROVERBS[key];
  return GENERIC_PROVERBS[Math.floor(pick * GENERIC_PROVERBS.length)]!;
}
