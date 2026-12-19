// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { needsFile, shareFortune } from './share';

const file = new File(['png'], 'tou-xiang.png', { type: 'image/png' });
const url = 'https://example.test/f/2-1';
const input = { file, text: '我抽到了上签 · I drew Great fortune', url };

function setNavigator(props: Record<string, unknown>): void {
  for (const key of ['share', 'canShare', 'clipboard'])
    Object.defineProperty(navigator, key, { value: props[key], configurable: true });
}
function setPointer(coarse: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: coarse && query === '(pointer: coarse)',
  }));
}

afterEach(() => {
  setNavigator({});
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('shareFortune on a phone or tablet', () => {
  it('shares the picture, with the link on its own line in the text and no url', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setPointer(true);
    setNavigator({ share, canShare: () => true });
    expect(needsFile()).toBe(false);
    expect(await shareFortune(input)).toBe('files');
    expect(share).toHaveBeenCalledWith({ files: [file], text: `${input.text}\n${url}` });
  });

  it('shares the link alone when files cannot be shared, or there is no file', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setPointer(true);
    setNavigator({ share, canShare: () => false });
    expect(await shareFortune(input)).toBe('link');
    expect(share).toHaveBeenLastCalledWith({ text: input.text, url });
    setNavigator({ share, canShare: () => true });
    expect(await shareFortune({ ...input, file: null })).toBe('link');
    setNavigator({ share });
    expect(await shareFortune(input)).toBe('link');
  });

  it('calls share before any await, as iOS needs', () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setPointer(true);
    setNavigator({ share, canShare: () => true });
    void shareFortune(input);
    expect(share).toHaveBeenCalledTimes(1);
  });

  it('is not an error when the player cancels the share sheet', async () => {
    setPointer(true);
    const abort = new DOMException('cancelled', 'AbortError');
    setNavigator({ share: vi.fn().mockRejectedValue(abort), canShare: () => true });
    expect(await shareFortune(input)).toBe('cancelled');
  });

  it('passes on any other failure', async () => {
    setPointer(true);
    setNavigator({ share: vi.fn().mockRejectedValue(new Error('boom')) });
    await expect(shareFortune(input)).rejects.toThrow('boom');
  });
});

describe('shareFortune on a computer', () => {
  it('downloads the picture and copies the link, even when navigator.share exists', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const create = vi.fn().mockReturnValue('blob:x');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.useFakeTimers();
    setPointer(false);
    setNavigator({ share, canShare: () => true });
    expect(needsFile()).toBe(true);
    expect(await shareFortune(input)).toBe('download');
    expect(share).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledWith(file);
    expect(click).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(revoke).toHaveBeenCalledWith('blob:x');

    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({ share, clipboard: { writeText } });
    expect(await shareFortune(input)).toBe('download-copied');
    expect(writeText).toHaveBeenCalledWith(url);
    expect(share).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
