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
  first: { zh: '头香!', en: "You're first!" },
} as const satisfies Record<string, Text>;
