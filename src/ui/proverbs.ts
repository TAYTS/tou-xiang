// Banner texts.

import type { BannerKey } from '../sim/types';

/** The sim does not emit `generic` yet. */
const GENERIC_PROVERBS = ['失败乃成功之母', '千里之行，始于足下', '有志者，事竟成'] as const;

const PROVERBS: Readonly<Record<Exclude<BannerKey, 'generic' | 'first_snap'>, string>> = {
  child: '欲速则不达',
  parent_child: '欲速则不达',
  stall: '吃一堑，长一智',
  dancer: '塞翁失马，焉知非福',
  firecracker: '不经一番寒彻骨，怎得梅花扑鼻香',
  lion: '好事多磨',
};

/** `pick` in [0, 1) chooses the generic line. */
export function proverbText(key: BannerKey, pick = Math.random()): string {
  // first_snap is never emitted and has no line of its own.
  if (key !== 'generic' && key !== 'first_snap') return PROVERBS[key];
  return GENERIC_PROVERBS[Math.floor(pick * GENERIC_PROVERBS.length)]!;
}
