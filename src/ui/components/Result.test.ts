// @vitest-environment happy-dom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachInput } from '../../input';
import { createBridge } from '../bridge.svelte';
import { FORTUNES } from '../fortunes';
import Result from './Result.svelte';
import { renderShareImage } from '../shareImage';

vi.mock('../shareImage', () => ({ renderShareImage: vi.fn(async () => new Blob(['png'])) }));

function setPointer(coarse: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: coarse && query === '(pointer: coarse)',
  }));
}

const actions: string[] = [];
attachInput((a) => actions.push(a));

let app: ReturnType<typeof mount> | null = null;
afterEach(() => {
  if (app) unmount(app);
  app = null;
  actions.length = 0;
  vi.unstubAllGlobals();
  for (const key of ['share', 'canShare', 'clipboard'])
    Object.defineProperty(navigator, key, { value: undefined, configurable: true });
});

async function setup(onRetry = vi.fn(), coarse = true) {
  setPointer(coarse);
  const bridge = createBridge();
  Object.assign(bridge.write, {
    phase: 'result',
    tier: 2,
    blessing: FORTUNES[2].blessings[1],
    heading: { zh: '头香', en: "You're first!" },
  });
  const target = document.createElement('div');
  document.body.append(target);
  app = mount(Result, { target, props: { view: bridge.view, onRetry } });
  flushSync();
  await new Promise((r) => setTimeout(r, 0)); // the picture is drawn
  return { target, onRetry };
}

function tap(button: Element): void {
  for (const type of ['pointerdown', 'pointerup'])
    button.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1 }));
  button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

describe('Result share button', () => {
  it('is labelled 分享 / Share and shows on the fell card too', async () => {
    const { target } = await setup();
    expect(target.querySelector('.share .zh')?.textContent).toBe('分享');
    expect(target.querySelector('.share .en')?.textContent).toBe('Share');
  });

  it('shows it on the fell card, whose link is /f/0-1', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    setPointer(true);
    const bridge = createBridge();
    Object.assign(bridge.write, { phase: 'result', tier: 0, blessing: null, heading: null });
    const target = document.createElement('div');
    app = mount(Result, { target, props: { view: bridge.view, onRetry: () => {} } });
    flushSync();
    tap(target.querySelector('.share')!);
    expect(share.mock.calls[0]![0].url).toBe(`${location.origin}/f/0-1`);
    expect(share.mock.calls[0]![0].files).toBeUndefined();
  });

  it('shares the picture with the fortune link on the first tap', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    const { target } = await setup();
    tap(target.querySelector('.share')!);
    expect(share).toHaveBeenCalledTimes(1);
    const data = share.mock.calls[0]![0];
    expect(data.url).toBeUndefined();
    expect(data.text).toBe(`我抽到了上签 · I drew Great fortune\n${location.origin}/f/2-2`);
    expect(data.files[0].type).toBe('image/png');
  });

  it('shares the link alone when files cannot be shared', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    const { target } = await setup();
    tap(target.querySelector('.share')!);
    expect(share.mock.calls[0]![0].files).toBeUndefined();
  });

  it('does not start a new run, nor send any input to the game', async () => {
    Object.defineProperty(navigator, 'share', {
      value: vi.fn().mockResolvedValue(undefined),
      configurable: true,
    });
    const { target, onRetry } = await setup();
    const button = target.querySelector('.share')!;
    tap(button);
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onRetry).not.toHaveBeenCalled();
    expect(actions).toEqual([]);
  });

  it('says Saved after a download on a desktop', async () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const { target } = await setup(vi.fn(), false);
    tap(target.querySelector('.share')!);
    await new Promise((r) => setTimeout(r, 0));
    flushSync();
    expect(target.querySelector('.note .zh')?.textContent).toBe('已下载');
    expect(target.querySelector('.note .en')?.textContent).toBe('Saved');
  });

  it('draws the phone picture with the link', async () => {
    vi.mocked(renderShareImage).mockClear();
    Object.defineProperty(navigator, 'share', { value: vi.fn(), configurable: true });
    await setup(vi.fn(), true);
    expect(vi.mocked(renderShareImage).mock.calls[0]![0].url).toBe(`${location.origin}/f/2-2`);
  });

  it('draws the computer picture without the link', async () => {
    vi.mocked(renderShareImage).mockClear();
    await setup(vi.fn(), false);
    expect(vi.mocked(renderShareImage).mock.calls[0]![0].url).toBeUndefined();
  });

  it('copies the link on a computer even though the picture has none', async () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { target } = await setup(vi.fn(), false);
    tap(target.querySelector('.share')!);
    await new Promise((r) => setTimeout(r, 0));
    flushSync();
    expect(writeText).toHaveBeenCalledWith(`${location.origin}/f/2-2`);
    expect(target.querySelector('.note .zh')?.textContent).toBe('已下载，链接已复制');
  });
});

describe('Result credits link', () => {
  it('links 鸣谢 / Credits to /credits/ without starting a run', async () => {
    const { target, onRetry } = await setup();
    const link = target.querySelector('a.credits')!;
    expect(link.getAttribute('href')).toBe('/credits/');
    expect(link.querySelector('.zh')?.textContent).toBe('鸣谢');
    expect(link.querySelector('.en')?.textContent).toBe('Credits');
    link.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1 }));
    link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onRetry).not.toHaveBeenCalled();
    expect(actions).toEqual([]);
  });
});
