// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FORTUNES } from './fortunes';
import { LABELS } from './labels';
import { renderShareImage, type ShareImageInput } from './shareImage';

/** A canvas context that records every text it is asked to draw and ignores the rest. */
function stubCanvas(): string[] {
  const texts: string[] = [];
  Object.defineProperty(document, 'fonts', {
    value: { ready: Promise.resolve() },
    configurable: true,
  });
  const ctx = new Proxy(
    {},
    {
      get: (_t, key) => {
        if (key === 'fillText') return (text: string) => texts.push(text);
        if (key === 'measureText')
          return (text: string) => ({
            width: text.length * 10,
            actualBoundingBoxLeft: 0,
            actualBoundingBoxRight: text.length * 10,
          });
        if (key === 'createLinearGradient') return () => ({ addColorStop: () => {} });
        return () => {};
      },
      set: () => true,
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => cb(new Blob(['png'])));
  return texts;
}

afterEach(() => vi.restoreAllMocks());

const base: ShareImageInput = {
  tier: 2,
  label: FORTUNES[2].label,
  blessing: FORTUNES[2].blessings[0]!,
  heading: LABELS.first,
};

describe('renderShareImage', () => {
  it('prints the link line when it has a url (the phone picture)', async () => {
    const texts = stubCanvas();
    await renderShareImage({ ...base, url: 'https://example.test/f/2-1' });
    expect(texts).toContain('example.test/f/2-1');
    expect(texts).toContain(LABELS.title.zh);
  });

  it('leaves the link line out without a url (the computer picture)', async () => {
    const texts = stubCanvas();
    await renderShareImage(base);
    expect(texts.some((t) => t.includes('/f/') || t.includes('example'))).toBe(false);
    expect(texts).toContain(LABELS.title.zh);
    expect(texts).toContain(LABELS.title.en.split('').join(' '));
  });

  it('draws the 福 seal on both, and the heading when there is one', async () => {
    const texts = stubCanvas();
    await renderShareImage({ ...base, heading: null });
    expect(texts).toContain('福');
    expect(texts).not.toContain(LABELS.first.en);
  });
});
