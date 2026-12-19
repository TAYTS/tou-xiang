// @vitest-environment happy-dom
import { mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { Text } from '../labels';
import FortuneCard from './FortuneCard.svelte';

let target: HTMLElement;
let app: ReturnType<typeof mount>;
function render(props: {
  tier: 0 | 1 | 2 | 3;
  blessing: Text | null;
  title: Text | null;
}): HTMLElement {
  target = document.createElement('div');
  app = mount(FortuneCard, { target, props });
  return target;
}
afterEach(() => unmount(app));

const text = (root: HTMLElement, selector: string) => root.querySelector(selector)?.textContent;

describe('FortuneCard', () => {
  it('shows the title, the tier label and the blessing, each with its English', () => {
    const root = render({
      tier: 3,
      blessing: { zh: '心想事成', en: 'May all your wishes come true' },
      title: { zh: '头香!', en: "You're first!" },
    });
    expect(text(root, 'h2 .zh')).toBe('头香!');
    expect(text(root, 'h2 .en')).toBe("You're first!");
    expect(text(root, '.tier .zh')).toBe('上上签');
    expect(text(root, '.tier .en')).toBe('Supreme fortune');
    expect(text(root, '.blessing .zh')).toBe('心想事成');
    expect(text(root, '.blessing .en')).toBe('May all your wishes come true');
  });

  it('leaves out the title and the blessing when they are null', () => {
    const root = render({ tier: 0, blessing: null, title: null });
    expect(root.querySelector('h2')).toBeNull();
    expect(root.querySelector('.blessing')).toBeNull();
    expect(text(root, '.tier .zh')).toBe('再接再厉');
    expect(text(root, '.tier .en')).toBe('Try again, keep going!');
  });
});
