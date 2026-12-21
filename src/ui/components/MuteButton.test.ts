// @vitest-environment happy-dom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachInput } from '../../input';
import { createBridge } from '../bridge.svelte';
import App from './App.svelte';

const actions: string[] = [];
attachInput((a) => actions.push(a));

let app: ReturnType<typeof mount> | null = null;
afterEach(() => {
  if (app) unmount(app);
  app = null;
  actions.length = 0;
});

function setup() {
  const onToggleMute = vi.fn();
  const bridge = createBridge();
  const target = document.createElement('div');
  document.body.append(target);
  app = mount(App, { target, props: { view: bridge.view, onRetry: () => {}, onToggleMute } });
  const button = () => target.querySelector<HTMLButtonElement>('.mute')!;
  return { write: bridge.write, onToggleMute, button };
}

function tap(button: Element): void {
  for (const type of ['pointerdown', 'pointerup'])
    button.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1 }));
  button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

describe('mute button', () => {
  it('shows on the title, in a run and on the result, labelled by what it does', () => {
    const { write, button } = setup();
    for (const phase of ['title', 'run', 'ending', 'shake', 'result'] as const) {
      write.phase = phase;
      flushSync();
      expect(button()).not.toBeNull();
    }
    expect(button().getAttribute('aria-label')).toBe('静音 Mute');
    write.muted = true;
    flushSync();
    expect(button().getAttribute('aria-label')).toBe('开声 Sound on');
  });

  it('toggles on a tap and sends no input to the game', () => {
    const { button, onToggleMute } = setup();
    tap(button());
    expect(onToggleMute).toHaveBeenCalledOnce();
    expect(actions).toEqual([]);
  });

  it('keeps Enter and Space from the game, so they press the button instead', () => {
    const { button } = setup();
    for (const key of ['Enter', ' '])
      button().dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      );
    expect(actions).toEqual([]);
  });

  it('lets M through to the game, from the button too', () => {
    const { button } = setup();
    button().dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'M' }));
    expect(actions).toEqual(['mute', 'mute']);
  });
});
