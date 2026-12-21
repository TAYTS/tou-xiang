// The sounds in the game and where each came from, for the credits page. One entry per file in
// public/assets/audio/, keyed by file name, unless the author made it (SELF_MADE); credits.test.ts fails when a file is neither.
// tools/audio/SOURCES.md records the same sources for the repository. Imports carry their .ts
// extension and are types only, so `make fonts` can read this file as it is (fontChars.ts).

import type { Text } from '../ui/labels.ts';

interface Link {
  readonly name: string;
  readonly url: string;
}

export interface Credit {
  /** The file in public/assets/audio/. */
  readonly file: string;
  /** What the sound is in the game. */
  readonly what: Text;
  /** The sound's own title and its page. */
  readonly title: Link;
  /** Who made or uploaded it, linked when there is a page for them. */
  readonly author: { readonly name: string; readonly url?: string };
  /** The licence and its page; left out when nothing is known about the terms. */
  readonly licence?: Link | Text;
  /** The file was cut, looped or compressed from the original. */
  readonly edited: boolean;
}

/** Is this licence a link? */
export function isLicenceLink(licence: Link | Text): licence is Link {
  return 'url' in licence;
}

/** The note on a sound that is not the original. */
export const EDITED: Text = { zh: '已剪辑', en: 'edited' };

/** The words beside each line of an entry. */
export const CREDIT_FIELDS = {
  author: { zh: '作者', en: 'Author' },
  licence: { zh: '许可', en: 'Licence' },
} as const satisfies Record<string, Text>;

/** Sounds the game's author made, which need no credit and are not listed on the page. */
export const SELF_MADE: ReadonlySet<string> = new Set(['shake.m4a']);

export const CREDITS: readonly Credit[] = [
  {
    file: 'firecracker.m4a',
    what: { zh: '爆竹', en: 'Firecracker' },
    title: {
      name: 'Firecrackers Crackling',
      url: 'https://freesound.org/people/CAT-FOX_ALEX/sounds/867807/',
    },
    author: { name: 'CAT-FOX_ALEX', url: 'https://freesound.org/people/CAT-FOX_ALEX/' },
    licence: { name: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
    edited: true,
  },
  {
    file: 'shout.m4a',
    what: { zh: '闪身步!', en: 'Dancer shout' },
    title: {
      name: '閃身步',
      url: 'https://www.myinstants.com/en/instant/shan-shen-bu-15532/',
    },
    // Uploaded to Myinstants; nothing says who made it or under what terms.
    author: { name: 'papa93596 (Myinstants)' },
    edited: true,
  },
  {
    file: 'music.m4a',
    what: { zh: '背景音乐', en: 'Background music' },
    title: {
      name: 'Chinese Lunar New Year',
      url: 'https://pixabay.com/music/china-chinese-lunar-new-year-465871/',
    },
    author: { name: 'ViacheslavStarostin' },
    licence: {
      name: 'Pixabay Content License',
      url: 'https://pixabay.com/service/license-summary/',
    },
    edited: true,
  },
  {
    file: 'lion.m4a',
    what: { zh: '舞狮锣鼓', en: 'Lion dance drums' },
    title: {
      name: 'MUSPubl_EXT-DRUM_Hawaii Chinese New Year Dragon Dance Music',
      url: 'https://freesound.org/people/YouMightLikeThis/sounds/786494/',
    },
    author: { name: 'YouMightLikeThis', url: 'https://freesound.org/people/YouMightLikeThis/' },
    licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    edited: true,
  },
  {
    file: 'gong.m4a',
    what: { zh: '铜锣', en: 'Gong' },
    title: {
      name: 'high gong.wav',
      url: 'https://freesound.org/people/Omachronic/sounds/130352/',
    },
    author: { name: 'Omachronic', url: 'https://freesound.org/people/Omachronic/' },
    licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    edited: true,
  },
];
