// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBridge } from '../bridge.svelte';
import App from './App.svelte';

let app: ReturnType<typeof mount> | null = null;
afterEach(() => {
  if (app) unmount(app);
  app = null;
});

function setup(onRetry = () => {}, onMute = () => {}) {
  const bridge = createBridge();
  const target = document.createElement('div');
  app = mount(App, {
    target,
    props: { view: bridge.view, onRetry, onToggleMute: onMute },
  });
  return { write: bridge.write, ui: target };
}

describe('App', () => {
  it('starts on the title with the loading bar', () => {
    const { ui, write } = setup();
    expect(ui.querySelector('.title .hint .zh')?.textContent).toBe('加载中…');
    expect(ui.querySelector('.title .hint .en')?.textContent).toBe('Loading…');
    expect(ui.querySelector('.loadbar')).not.toBeNull();
    write.loadFraction = 0.5;
    flushSync();
    expect(ui.querySelector<HTMLElement>('.loadbar b')?.style.transform).toBe('scaleX(0.5)');
  });

  it('drops the bar and changes the hint when loading is done or has failed', () => {
    const { ui, write } = setup();
    write.load = 'ready';
    flushSync();
    expect(ui.querySelector('.loadbar')).toBeNull();
    expect(ui.querySelector('.title .hint')?.textContent).toContain('Tap to start');
    write.load = 'failed';
    flushSync();
    expect(ui.querySelector('.title .hint')?.textContent).toContain('Tap to retry');
  });

  it('shows the HUD in a run: lost sticks, progress and the warning', () => {
    const { ui, write } = setup();
    write.phase = 'run';
    write.sticks = 1;
    write.progress = 250;
    write.warning = true;
    flushSync();
    expect(ui.querySelector('.title')).toBeNull();
    expect(ui.querySelectorAll('.sticks i.lost')).toHaveLength(2);
    expect(ui.querySelector('.sticks')?.getAttribute('aria-label')).toBe('香 1');
    expect(ui.querySelector<HTMLElement>('.progress b')?.style.transform).toBe('scaleX(0.25)');
    expect(ui.querySelector('.warning')).not.toBeNull();
  });

  it('splits the banner at its commas and restarts it on each new one', () => {
    const { ui, write } = setup();
    write.phase = 'run';
    write.banner = {
      zh: '千里之行，始于足下',
      en: 'A journey of a thousand miles begins with one step',
    };
    write.bannerSeq = 1;
    flushSync();
    const first = ui.querySelector('.banner');
    expect([...ui.querySelectorAll('.banner span')].map((s) => s.textContent)).toEqual([
      '千里之行，',
      '始于足下',
    ]);
    expect(ui.querySelector('.banner .en')?.textContent).toBe(
      'A journey of a thousand miles begins with one step',
    );
    write.bannerSeq = 2;
    flushSync();
    expect(ui.querySelector('.banner')).not.toBe(first);
  });

  it('shows the skip hint over the ending and the shake, the 签筒 only in the shake', () => {
    const { ui, write } = setup();
    write.phase = 'ending';
    flushSync();
    expect(ui.querySelector('.skip .zh')?.textContent).toBe('点击跳过');
    expect(ui.querySelector('.skip .en')?.textContent).toBe('Tap to skip');
    expect(ui.querySelector('.qian')).toBeNull();
    write.phase = 'shake';
    flushSync();
    expect(ui.querySelector('.skip')).not.toBeNull();
    expect(ui.querySelector('.qian')).not.toBeNull();
    expect(ui.querySelector('.qian .en')?.textContent).toBe('Drawing your fortune…');
  });

  it('shows the result card and calls onRetry from the button', () => {
    const onRetry = vi.fn();
    const { ui, write } = setup(onRetry);
    write.phase = 'result';
    write.tier = 2;
    write.blessing = { zh: '万事如意', en: 'May all go as you wish' };
    write.heading = { zh: '头香', en: "You're first!" };
    write.arrived = true;
    flushSync();
    expect(ui.querySelector('.result.arrived')).not.toBeNull();
    expect(ui.querySelector('.tier .zh')?.textContent).toBe('上签');
    expect(ui.querySelector('.tier .en')?.textContent).toBe('Great fortune');
    expect(ui.querySelector('.blessing .en')?.textContent).toBe('May all go as you wish');
    expect(ui.querySelector('.retry .zh')?.textContent).toBe('再来一次');
    expect(ui.querySelector('.retry .en')?.textContent).toBe('Retry');
    ui.querySelector<HTMLButtonElement>('.retry')!.click();
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('shows the pause screen and marks the layer paused', () => {
    const { ui, write } = setup();
    write.paused = true;
    flushSync();
    expect(ui.querySelector('.paused .zh')?.textContent).toBe('点击继续');
    expect(ui.querySelector('.paused .en')?.textContent).toBe('Tap to resume');
    expect(ui.querySelector('#ui')?.classList.contains('is-paused')).toBe(true);
  });
});

describe('title guide', () => {
  afterEach(() => vi.unstubAllGlobals());
  const pointer = (coarse: boolean) =>
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: coarse && q === '(pointer: coarse)' }));

  it('shows once loading is done, not while loading or after it failed', () => {
    pointer(true);
    const { ui, write } = setup();
    expect(ui.querySelector('.guide')).toBeNull();
    write.load = 'ready';
    flushSync();
    expect(ui.querySelector('.title .guide')).not.toBeNull();
    write.load = 'failed';
    flushSync();
    expect(ui.querySelector('.guide')).toBeNull();
  });

  it('shows a swipe hand with arrowheads and the swipe line for touch', () => {
    pointer(true);
    const { ui, write } = setup();
    write.load = 'ready';
    flushSync();
    const guide = ui.querySelector('.guide')!;
    expect(guide.querySelector('.hand')).not.toBeNull();
    expect(guide.querySelectorAll('.chevron')).toHaveLength(2);
    expect(guide.querySelector('.touch-dot')).not.toBeNull();
    expect(guide.querySelector('.zh')?.textContent).toBe('左右滑动躲开');
    expect(guide.querySelector('.en')?.textContent).toBe('Swipe left or right to dodge');
  });

  it('shows the two keys and the key line without touch', () => {
    pointer(false);
    const { ui, write } = setup();
    write.load = 'ready';
    flushSync();
    const guide = ui.querySelector('.guide')!;
    expect(guide.querySelector('.hand')).toBeNull();
    expect([...guide.querySelectorAll('.key')].map((k) => k.textContent)).toEqual(['←', '→']);
    expect(guide.querySelector('.en')?.textContent).toBe('Press ← → to dodge');
  });

  it('takes no pointer input', () => {
    pointer(true);
    const style = document.createElement('style');
    style.textContent = readFileSync('src/ui/ui.css', 'utf8');
    document.head.append(style);
    const { ui, write } = setup();
    document.body.append(ui);
    write.load = 'ready';
    flushSync();
    expect(getComputedStyle(ui.querySelector('.guide')!).pointerEvents).toBe('none');
    ui.remove();
    style.remove();
  });

  it('is gone when the run starts', () => {
    pointer(true);
    const { ui, write } = setup();
    write.load = 'ready';
    flushSync();
    write.phase = 'run';
    flushSync();
    expect(ui.querySelector('.guide')).toBeNull();
  });
});
