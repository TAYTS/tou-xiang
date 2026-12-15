// Fortune tiers and blessings. The only copy of these texts: the result
// card reads it, and so will the share pages.

/** Sticks left at the end of the run; 0 means the runner fell. */
type FortuneTier = 0 | 1 | 2 | 3;

interface Fortune {
  readonly label: string;
  readonly blessings: readonly string[];
}

export const FORTUNES: Readonly<Record<FortuneTier, Fortune>> = {
  3: { label: '上上签', blessings: ['心想事成', '大吉大利', '鸿运当头'] },
  2: { label: '上签', blessings: ['万事如意', '年年有余', '步步高升'] },
  1: { label: '中签', blessings: ['平安是福', '岁岁平安', '知足常乐'] },
  // A fall shows the label only.
  0: { label: '再接再厉', blessings: [] },
};

/** `pick` in [0, 1) is the seeded number from the `fortune_draw` event. Tier 0 has no line, so it throws. */
export function blessingText(tier: FortuneTier, pick: number): string {
  const { blessings } = FORTUNES[tier];
  const text = blessings[Math.floor(pick * blessings.length)];
  if (text === undefined) throw new RangeError(`no blessing for pick ${pick} in tier ${tier}`);
  return text;
}
