// Every screen label, as a Chinese line with its English line beneath. Fortunes and proverbs have
// their own modules (fortunes.ts, proverbs.ts); the components and ui.ts take all text from these
// three. The static title in index.html and the entry's failure hint in main.ts repeat some of it;
// labels.test.ts keeps the title in step.

/** One line of player-facing text. The Chinese leads; the English sits beneath it, smaller. */
export interface Text {
  readonly zh: string;
  readonly en: string;
}

export const LABELS = {
  /** The name: Chinese only, with the romanised title beneath it. */
  title: { zh: '头香', en: 'TOU XIANG' },
  loading: { zh: '加载中…', en: 'Loading…' },
  start: { zh: '点击开始', en: 'Tap to start' },
  loadFailed: { zh: '加载失败，点击重试', en: 'Tap to retry' },
  skip: { zh: '点击跳过', en: 'Tap to skip' },
  resume: { zh: '点击继续', en: 'Tap to resume' },
  retry: { zh: '再来一次', en: 'Retry' },
  drawing: { zh: '求签中…', en: 'Drawing your fortune…' },
  first: { zh: '头香', en: "You're first!" },
  share: { zh: '分享', en: 'Share' },
  saved: { zh: '已下载', en: 'Saved' },
  savedLink: { zh: '已下载，链接已复制', en: 'Saved, link copied' },
  // The shared fortune pages and the missing-page screen.
  play: { zh: '去抢头香', en: 'Play now' },
  notFound: { zh: '找不到这一页', en: 'Page not found' },
  tagline: { zh: '抢头香', en: 'a Chinese New Year runner' },
  /** The result screen's link to the page that credits the sounds. */
  credits: { zh: '鸣谢', en: 'Credits' },
} as const satisfies Record<string, Text>;

/**
 * The mute button's names, for what a press does. In-game only: kept apart from LABELS so the
 * share pages' build-only fonts (cut from LABELS) need not hold these characters.
 */
export const MUTE_LABELS = {
  mute: { zh: '静音', en: 'Mute' },
  unmute: { zh: '开声', en: 'Sound on' },
} as const satisfies Record<string, Text>;

/**
 * The how-to-play guide's lines. On the title only: kept apart from LABELS so the share pages'
 * build-only fonts (cut from LABELS) need not hold these characters.
 */
export const GUIDE_LABELS = {
  swipe: { zh: '左右滑动躲开', en: 'Swipe left or right to dodge' },
  keys: { zh: '按 ← → 键躲开', en: 'Press ← → to dodge' },
} as const satisfies Record<string, Text>;

/** What a shared fortune says: 我抽到了上签 · I drew Great fortune. One line, both languages. */
export function drewMessage(label: Text): string {
  return `我抽到了${label.zh} · I drew ${label.en}`;
}
