import { describe, expect, it } from 'vitest';
import { createLoadProgress, readWithProgress } from './loadProgress';

function make() {
  const seen: number[] = [];
  const progress = createLoadProgress((f) => seen.push(f));
  return { progress, seen };
}

describe('createLoadProgress', () => {
  it('starts at 0', () => {
    expect(make().progress.fraction).toBe(0);
  });

  it('weights files by their bytes', () => {
    const { progress } = make();
    progress.expect('big', 900);
    progress.expect('small', 100);
    progress.update('small', 100);
    expect(progress.fraction).toBeCloseTo(0.1);
    progress.update('big', 450);
    expect(progress.fraction).toBeCloseTo(0.55);
  });

  it('stays below 1 until every file has finished', () => {
    const { progress } = make();
    progress.expect('a', 100);
    progress.expect('b', 100);
    progress.update('a', 100);
    progress.update('b', 100);
    expect(progress.fraction).toBeLessThan(1);
    progress.finish('a');
    expect(progress.fraction).toBeLessThan(1);
    progress.finish('b');
    expect(progress.fraction).toBe(1);
  });

  it('never goes down, and ignores bytes past the known size', () => {
    const { progress } = make();
    progress.expect('a', 100);
    progress.expect('b', 100);
    progress.update('a', 80);
    const before = progress.fraction;
    progress.update('a', 50);
    expect(progress.fraction).toBe(before);
    progress.update('a', 5000); // a gzipped body can decode to more than its announced length
    expect(progress.fraction).toBeLessThanOrEqual(0.5);
  });

  it('takes the size the server announced when the build gave none', () => {
    const { progress } = make();
    progress.expect('a');
    progress.update('a', 50, 200);
    expect(progress.fraction).toBeCloseTo(0.25);
  });

  it('keeps the build size over a later announced one', () => {
    const { progress } = make();
    progress.expect('a', 100);
    progress.update('a', 50, 25);
    expect(progress.fraction).toBeCloseTo(0.5);
  });

  it('counts a file as much as its weight when that differs from its size', () => {
    const { progress } = make();
    progress.expect('code', 1000, 100); // 1000 bytes decoded, 100 on the wire
    progress.expect('model', 100);
    progress.update('code', 500);
    expect(progress.fraction).toBeCloseTo(0.25);
    progress.update('model', 100);
    expect(progress.fraction).toBeCloseTo(0.75);
  });

  it('falls back to counting files when no size is known', () => {
    const { progress } = make();
    for (const key of ['a', 'b', 'c', 'd']) progress.expect(key);
    progress.finish('a');
    expect(progress.fraction).toBeCloseTo(0.25);
    progress.finish('b');
    expect(progress.fraction).toBeCloseTo(0.5);
  });

  it('counts a file of unknown size as an average one beside known ones', () => {
    const { progress } = make();
    progress.expect('known', 100);
    progress.expect('unknown');
    progress.finish('known');
    expect(progress.fraction).toBeCloseTo(0.5);
  });

  it('calls back only when the fraction goes up', () => {
    const { progress, seen } = make();
    progress.expect('a', 100);
    progress.update('a', 40);
    progress.update('a', 40);
    progress.update('a', 10);
    expect(seen).toEqual([0.4]);
  });
});

describe('readWithProgress', () => {
  it('reports the running byte count of each piece', async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(30));
        controller.enqueue(new Uint8Array(20));
        controller.close();
      },
    });
    const counts: number[] = [];
    const bytes = await readWithProgress(new Response(body), (loaded) => counts.push(loaded));
    expect(counts).toEqual([30, 50]);
    expect(bytes.byteLength).toBe(50);
  });

  it('returns the bytes in order', async () => {
    const bytes = await readWithProgress(new Response(new Uint8Array([1, 2, 3])), () => {});
    expect([...new Uint8Array(bytes)]).toEqual([1, 2, 3]);
  });

  it('rejects a failed response', async () => {
    await expect(readWithProgress(new Response('', { status: 404 }), () => {})).rejects.toThrow();
  });
});
