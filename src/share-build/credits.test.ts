import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CREDITS, isLicenceLink, SELF_MADE } from './credits';

const AUDIO_DIR = new URL('../../public/assets/audio/', import.meta.url);

describe('the sound credits', () => {
  it('has an entry for every file in public/assets/audio/', () => {
    const files = readdirSync(AUDIO_DIR).filter((f) => !f.startsWith('.'));
    const accounted = [...CREDITS.map((c) => c.file), ...SELF_MADE];
    expect(files.filter((f) => !accounted.includes(f))).toEqual([]);
  });

  it('does not list a self-made file, and does not credit one twice', () => {
    expect(CREDITS.map((c) => c.file).filter((f) => SELF_MADE.has(f))).toEqual([]);
  });

  it('has no self-made mark for a file that is not there', () => {
    const files = readdirSync(AUDIO_DIR);
    expect([...SELF_MADE].filter((f) => !files.includes(f))).toEqual([]);
  });

  it('has no entry for a file that is not there', () => {
    const files = readdirSync(AUDIO_DIR);
    expect(CREDITS.map((c) => c.file).filter((f) => !files.includes(f))).toEqual([]);
  });

  it('has one entry per file', () => {
    const credited = CREDITS.map((c) => c.file);
    expect(new Set(credited).size).toBe(credited.length);
  });

  it('links every title and every licence that has a page, over https', () => {
    for (const { title, author, licence } of CREDITS) {
      expect(title.url).toMatch(/^https:\/\//);
      if (author.url) expect(author.url).toMatch(/^https:\/\//);
      if (licence && isLicenceLink(licence)) expect(licence.url).toMatch(/^https:\/\//);
    }
  });
});
