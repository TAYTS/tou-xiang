// @vitest-environment happy-dom
import { mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import FortuneCard from './FortuneCard.svelte';

let target: HTMLElement;
let app: ReturnType<typeof mount>;
function render(props: { tier: 0 | 1 | 2 | 3; blessing: string; title: string }): HTMLElement {
  target = document.createElement('div');
  app = mount(FortuneCard, { target, props });
  return target;
}
afterEach(() => unmount(app));

describe('FortuneCard', () => {
  it('shows the title, the tier label and the blessing from plain props', () => {
    const root = render({ tier: 3, blessing: '心想事成', title: '头香!' });
    expect(root.querySelector('h2')?.textContent).toBe('头香!');
    expect(root.querySelector('.tier')?.textContent).toBe('上上签');
    expect(root.querySelector('.blessing')?.textContent).toBe('心想事成');
  });

  it('leaves out the title and the blessing when they are empty', () => {
    const root = render({ tier: 0, blessing: '', title: '' });
    expect(root.querySelector('h2')).toBeNull();
    expect(root.querySelector('.blessing')).toBeNull();
    expect(root.querySelector('.tier')?.textContent).toBe('再接再厉');
  });
});
