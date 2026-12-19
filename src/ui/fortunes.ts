// Fortune tiers and blessings. The only copy of these texts: the result
// card reads it, and so will the share pages.

import type { Text } from './labels';

/** Sticks left at the end of the run; 0 means the runner fell. */
type FortuneTier = 0 | 1 | 2 | 3;

interface Fortune {
  readonly label: Text;
  readonly blessings: readonly Text[];
}

export const FORTUNES: Readonly<Record<FortuneTier, Fortune>> = {
  3: {
    label: { zh: '上上签', en: 'Supreme fortune' },
    blessings: [
      { zh: '心想事成', en: 'May all your wishes come true' },
      { zh: '大吉大利', en: 'Great luck and great gain' },
      { zh: '鸿运当头', en: 'Good fortune is yours' },
    ],
  },
  2: {
    label: { zh: '上签', en: 'Great fortune' },
    blessings: [
      { zh: '万事如意', en: 'May all go as you wish' },
      { zh: '年年有余', en: 'Plenty, year after year' },
      { zh: '步步高升', en: 'Rise higher with every step' },
    ],
  },
  1: {
    label: { zh: '中签', en: 'Good fortune' },
    blessings: [
      { zh: '平安是福', en: 'Peace is a blessing' },
      { zh: '岁岁平安', en: 'Safe and well, year after year' },
      { zh: '知足常乐', en: 'Content and always happy' },
    ],
  },
  // A fall shows the label only.
  0: { label: { zh: '再接再厉', en: 'Try again, keep going!' }, blessings: [] },
};

/** `pick` in [0, 1) is the seeded number from the `fortune_draw` event. Tier 0 has no line, so it throws. */
export function blessingText(tier: FortuneTier, pick: number): Text {
  const { blessings } = FORTUNES[tier];
  const text = blessings[Math.floor(pick * blessings.length)];
  if (text === undefined) throw new RangeError(`no blessing for pick ${pick} in tier ${tier}`);
  return text;
}
