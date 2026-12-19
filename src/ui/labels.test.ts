import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { LABELS } from './labels';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

test('the static title in index.html says what the labels module says', () => {
  expect(html).toContain(`<h1>${LABELS.title.zh}</h1>`);
  expect(html).toContain(`<p class="sub">${LABELS.title.en}</p>`);
  expect(html).toContain(
    `<p class="hint"><span class="zh">${LABELS.loading.zh}</span><span class="en">${LABELS.loading.en}</span></p>`,
  );
  expect(html).toContain(`aria-label="${LABELS.loading.zh} ${LABELS.loading.en}"`);
});

test('every label has both languages', () => {
  for (const { zh, en } of Object.values(LABELS)) {
    expect(zh).not.toBe('');
    expect(en).not.toBe('');
  }
});
