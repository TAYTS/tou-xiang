// The fixed address of each fortune: /f/<tier>-<n>, with n the blessing's 1-based place in its
// tier's list. The fall is /f/0-1. Ten addresses in all.

import { FORTUNES } from './fortunes';
import type { Text } from './labels';

type Tier = 0 | 1 | 2 | 3;

interface SharedFortune {
  readonly tier: Tier;
  /** The blessing line; null for the fall. */
  readonly blessing: Text | null;
}

const PREFIX = '/f/';
const TIERS: readonly Tier[] = [0, 1, 2, 3];

/** The path of a drawn fortune. A blessing that is not in its tier's list throws. */
export function fortunePath(tier: Tier, blessing: Text | null): string {
  if (tier === 0) return `${PREFIX}0-1`;
  const index = FORTUNES[tier].blessings.findIndex((b) => b.zh === blessing?.zh);
  if (index < 0) throw new RangeError(`no such blessing in tier ${tier}`);
  return `${PREFIX}${tier}-${index + 1}`;
}

/** The fortune at a path, or null when the path is none of the ten. */
export function parseFortunePath(path: string): SharedFortune | null {
  for (const tier of TIERS) {
    if (tier === 0) {
      if (path === `${PREFIX}0-1`) return { tier, blessing: null };
      continue;
    }
    const { blessings } = FORTUNES[tier];
    for (let i = 0; i < blessings.length; i++) {
      if (path === `${PREFIX}${tier}-${i + 1}`) return { tier, blessing: blessings[i]! };
    }
  }
  return null;
}
