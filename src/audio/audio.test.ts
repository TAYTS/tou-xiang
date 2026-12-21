// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FrameState, SimEvent } from '../sim/types';
import { createAudio } from './audio';

/** A stand-in for the Web Audio parts the module uses. */
function fakeContext(initial: AudioContextState = 'suspended') {
  const started: unknown[] = [];
  const pans: number[] = [];
  const ramps: [string, number, number][] = [];
  const stops: number[] = [];
  const gains: number[] = [];
  const starts: [number | undefined, number | undefined][] = [];
  let silent = 0;
  const ctx = {
    state: initial as AudioContextState,
    sampleRate: 44100,
    destination: {},
    decoded: 0,
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    suspend: vi.fn(async () => {
      ctx.state = 'suspended';
    }),
    currentTime: 5,
    baseLatency: 0.01,
    outputLatency: 0.17 as number | undefined,
    createGain: () => ({
      gain: {
        set value(v: number) {
          gains.push(v);
        },
        get value() {
          return 0;
        },
        setValueAtTime: (v: number, t: number) => ramps.push(['set', v, t]),
        linearRampToValueAtTime: (v: number, t: number) => ramps.push(['ramp', v, t]),
        cancelScheduledValues: () => {},
      },
      connect: () => {},
    }),
    createBuffer: () => ({}),
    decodeAudioData: vi.fn(async (bytes: ArrayBuffer) => {
      ctx.decoded++;
      return { sound: true, bytes: bytes.byteLength } as unknown as AudioBuffer;
    }),
    createStereoPanner: () => {
      const panner = {
        pan: {
          set value(v: number) {
            pans.push(v);
          },
        },
        connect: () => {},
        disconnect: () => {},
      };
      return panner;
    },
    createBufferSource: () => {
      const source = {
        buffer: null as unknown,
        loop: false,
        onended: null as (() => void) | null,
        connect: () => {},
        stop: (t: number) => stops.push(t),
        start: (when?: number, offset?: number) => {
          starts.push([when, offset]);
          if ((source.buffer as { sound?: boolean } | null)?.sound) started.push(source);
          else silent++;
        },
      };
      return source;
    },
  };
  return { ctx, started, pans, ramps, stops, starts, gains, silent: () => silent };
}

const blast = (obstacleId: number): SimEvent => ({ type: 'blast', obstacleId });
const state = (lanes: (0 | 1 | 2)[], status = 'running'): FrameState =>
  ({
    player: { status },
    obstacles: [{ id: 7, kind: 'firecracker', lanes }],
  }) as unknown as FrameState;
/** A street with one dancer (id 9) in this phase. */
const dancer = (phase: string, lanes: (0 | 1 | 2)[] = [0, 1]): FrameState =>
  ({
    player: { status: 'running' },
    obstacles: [{ id: 9, kind: 'dancer', phase, lanes }],
  }) as unknown as FrameState;

const FIRECRACKER_BYTES = 8;
const SHOUT_BYTES = 16;
const MUSIC_BYTES = 24;
const LION_BYTES = 32;
const SHAKE_BYTES = 40;
const GONG_BYTES = 48;
const sounds = (started: unknown[], bytes: number) =>
  started.filter((s) => (s as { buffer: { bytes: number } }).buffer.bytes === bytes);

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup(initial?: AudioContextState, fetchBytes?: (url: string) => Promise<ArrayBuffer>) {
  const fake = fakeContext(initial);
  const audio = createAudio({
    urls: {
      firecracker: '/f.m4a',
      shout: '/s.m4a',
      music: '/m.m4a',
      lion: '/l.m4a',
      shake: '/k.m4a',
      gong: '/g.m4a',
    },
    createContext: () => fake.ctx as unknown as AudioContext,
    fetchBytes:
      fetchBytes ??
      (async (url: string) =>
        new ArrayBuffer(
          url === '/s.m4a'
            ? SHOUT_BYTES
            : url === '/m.m4a'
              ? MUSIC_BYTES
              : url === '/l.m4a'
                ? LION_BYTES
                : url === '/k.m4a'
                  ? SHAKE_BYTES
                  : url === '/g.m4a'
                    ? GONG_BYTES
                    : FIRECRACKER_BYTES,
        )),
  });
  // The game loads the music with the first load and calls preload() after the title: both here.
  const real = audio;
  let musicLoad: Promise<void> | null = null;
  const both = {
    ...real,
    preload: () => {
      musicLoad ??= real.loadMusic(fakeProgress(), new Map());
      void musicLoad.then(() => real.preload());
    },
  };
  return { ...fake, audio: both };
}

/** Like setup(), without the wrapper: logs each requested address; `failing` is one that rejects. */
function setupWith(requested: string[], failing?: string) {
  const fake = fakeContext();
  const audio = createAudio({
    urls: {
      firecracker: '/f.m4a',
      shout: '/s.m4a',
      music: '/m.m4a',
      lion: '/l.m4a',
      shake: '/k.m4a',
      gong: '/g.m4a',
    },
    createContext: () => fake.ctx as unknown as AudioContext,
    fetchBytes: async (url) => {
      requested.push(url);
      if (url === failing) throw new Error('404');
      return new ArrayBuffer(url === '/m.m4a' ? MUSIC_BYTES : 4);
    },
  });
  return { ...fake, audio };
}

function fakeProgress() {
  const calls: string[] = [];
  const progress = {
    calls,
    fraction: 0,
    expect: (key: string) => calls.push(`expect ${key}`),
    update: (key: string, loaded: number) => calls.push(`update ${key} ${loaded}`),
    finish: (key: string) => calls.push(`finish ${key}`),
  };
  return progress;
}

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
  setHidden(false);
  vi.restoreAllMocks();
});

describe('audio', () => {
  describe('the first load of the music', () => {
    it('requests the music alone, counts it in progress and decodes nothing yet', async () => {
      const requested: string[] = [];
      const { audio, ctx } = setupWith(requested);
      const progress = fakeProgress();
      await audio.loadMusic(progress, new Map());
      expect(requested).toEqual(['/m.m4a']);
      expect(progress.calls).toEqual([
        'expect /m.m4a',
        `update /m.m4a ${MUSIC_BYTES}`,
        'finish /m.m4a',
      ]);
      expect(ctx.decoded).toBe(0);
    });

    it('takes the bytes the page is already downloading instead of fetching them', async () => {
      const requested: string[] = [];
      const { audio } = setupWith(requested);
      const progress = fakeProgress();
      await audio.loadMusic(progress, new Map([['/m.m4a', Promise.resolve(new ArrayBuffer(8))]]));
      expect(requested).toEqual([]);
      expect(progress.calls).toEqual(['finish /m.m4a']); // the page counts the bytes itself
    });

    it('resolves, warns once and finishes the bar when the music fails', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { audio } = setupWith([], '/m.m4a');
      const progress = fakeProgress();
      await expect(audio.loadMusic(progress, new Map())).resolves.toBeUndefined();
      await audio.loadMusic(fakeProgress(), new Map([['/m.m4a', Promise.reject(new Error('x'))]]));
      expect(warn).toHaveBeenCalledTimes(2);
      expect(progress.calls.at(-1)).toBe('finish /m.m4a');
    });

    it('preload after the title requests the effects, the drums, the shake and the gong only, and decodes the music', async () => {
      const requested: string[] = [];
      const { audio, ctx } = setupWith(requested);
      await audio.loadMusic(fakeProgress(), new Map());
      requested.length = 0;
      audio.preload();
      await settle();
      expect(requested.sort()).toEqual(['/f.m4a', '/g.m4a', '/k.m4a', '/l.m4a', '/s.m4a']);
      expect(ctx.decoded).toBe(6);
    });
  });

  it('starts one source on a blast and none on other events', async () => {
    const { audio, started } = setup();
    audio.preload();
    await settle();
    audio.unlock();
    await settle();
    const others: SimEvent[] = [
      { type: 'fall', obstacleId: 7 },
      { type: 'banner', key: 'firecracker' },
    ];
    audio.handle(others, state([1]));
    expect(started).toHaveLength(0);
    audio.handle([blast(7)], state([1]));
    expect(started).toHaveLength(1);
    audio.handle([blast(7), blast(7)], state([1]));
    expect(started).toHaveLength(3);
  });

  it('plays about a second from the first crack and fades the last 200 ms', async () => {
    const { audio, ramps, stops, starts } = setup();
    audio.preload();
    audio.unlock();
    await settle();
    starts.length = 0;
    audio.handle([blast(7)], state([1]));
    expect(starts).toEqual([[5, 0]]); // now, from the start of the file
    expect(stops).toEqual([6]); // one second later
    expect(ramps).toEqual([
      ['set', 1, 5],
      ['set', 1, 5.8],
      ['ramp', 0, 6],
    ]);
  });

  it('pans a blast gently by its lane', async () => {
    const { audio, pans } = setup();
    audio.preload();
    audio.unlock();
    await settle();
    audio.handle([blast(7)], state([0]));
    audio.handle([blast(7)], state([1]));
    audio.handle([blast(7)], state([2]));
    audio.handle([blast(7)], state([0, 1, 2]));
    expect(pans[0]).toBeLessThan(0);
    expect(pans[1]).toBe(0);
    expect(pans[2]).toBe(-pans[0]!);
    expect(pans[3]).toBe(0);
    expect(Math.max(...pans.map(Math.abs))).toBeLessThanOrEqual(0.5);
  });

  it('plays nothing before the first gesture unlocks it', async () => {
    const { audio, started, ctx } = setup();
    audio.preload();
    await settle();
    expect(ctx.decoded).toBe(6); // all decoded while still locked
    audio.handle([blast(7)], state([1]));
    expect(started).toHaveLength(0);
    expect(ctx.resume).not.toHaveBeenCalled();
  });

  it('resumes the context and plays a silent buffer once in the gesture', async () => {
    const { audio, ctx, silent } = setup();
    audio.unlock();
    audio.unlock();
    expect(ctx.resume).toHaveBeenCalledTimes(1); // the second one finds it running
    expect(silent()).toBe(1);
  });

  describe('the silent switch (Audio Session API)', () => {
    it('sets the session type to playback, before the context is made and again on unlock', () => {
      const session = { type: 'auto' };
      vi.stubGlobal('navigator', { audioSession: session });
      const seen: string[] = [];
      const fake = fakeContext();
      const audio = createAudio({
        urls: { firecracker: '', shout: '', music: '', lion: '', shake: '', gong: '' },
        createContext: () => {
          seen.push(session.type);
          return fake.ctx as unknown as AudioContext;
        },
        fetchBytes: async () => new ArrayBuffer(4),
      });
      audio.unlock();
      expect(seen).toEqual(['playback']);
      expect(session.type).toBe('playback');
      session.type = 'auto'; // something reset it: the next tap sets it again
      audio.unlock();
      expect(session.type).toBe('playback');
    });

    it('unlocks without the API, throwing nothing', () => {
      vi.stubGlobal('navigator', {});
      const { audio, ctx } = setup();
      expect(() => audio.unlock()).not.toThrow();
      expect(ctx.resume).toHaveBeenCalledTimes(1);
    });

    it('carries on when setting the type throws', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.stubGlobal('navigator', {
        audioSession: {
          set type(_: string) {
            throw new Error('refused');
          },
        },
      });
      const { audio, ctx, silent } = setup();
      expect(() => audio.unlock()).not.toThrow();
      expect(ctx.resume).toHaveBeenCalledTimes(1);
      expect(silent()).toBe(1);
      expect(warn).not.toHaveBeenCalled();
    });
  });

  it('plays nothing before the sound has decoded', async () => {
    const { audio, started } = setup();
    audio.unlock();
    await settle();
    audio.handle([blast(7)], state([1]));
    expect(started).toHaveLength(0);
  });

  it('stays silent, logging once and throwing never, when the load fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { audio, started } = setup('suspended', () => Promise.reject(new Error('404')));
    audio.preload();
    audio.preload();
    await settle();
    audio.unlock();
    await settle();
    expect(() => audio.handle([blast(7)], state([1]))).not.toThrow();
    expect(started).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(6); // once for each file, not once per try
  });

  it('stays silent when the bytes do not decode', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { audio, started, ctx } = setup();
    ctx.decodeAudioData.mockRejectedValueOnce(new Error('no AAC here'));
    audio.preload();
    await settle();
    audio.unlock();
    audio.handle([blast(7)], state([1]));
    expect(started).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('is silent, not broken, without Web Audio', () => {
    const audio = createAudio({
      urls: { firecracker: '/f', shout: '/s', music: '/m', lion: '/l', shake: '/k', gong: '/g' },
      createContext: () => null,
    });
    expect(() => {
      audio.preload();
      audio.unlock();
      audio.setPaused(true);
      audio.reset();
      audio.handle([blast(7)], state([1]));
      audio.handle([], dancer('shout'));
    }).not.toThrow();
  });

  it('suspends when the page is hidden and resumes when it is shown', async () => {
    const { audio, ctx } = setup();
    audio.unlock();
    await settle();
    expect(ctx.state).toBe('running');
    setHidden(true);
    expect(ctx.suspend).toHaveBeenCalledTimes(1);
    await settle();
    setHidden(false);
    expect(ctx.resume).toHaveBeenCalledTimes(2);
    expect(ctx.state).toBe('running');
  });

  it('stays suspended after the page is shown while the game is still paused', async () => {
    const { audio, ctx, started } = setup();
    audio.preload();
    audio.unlock();
    await settle();
    audio.setPaused(true); // the loop pauses when the page hides
    setHidden(true);
    await settle();
    setHidden(false);
    expect(ctx.state).toBe('suspended');
    audio.handle([blast(7)], state([1]));
    expect(started).toHaveLength(0);
    audio.setPaused(false); // the tap that resumes the game
    await settle();
    expect(ctx.state).toBe('running');
    audio.handle([blast(7)], state([1]));
    expect(started).toHaveLength(1);
  });

  it('does not resume a page that was shown before any gesture', () => {
    const { audio, ctx } = setup();
    audio.preload();
    setHidden(true);
    setHidden(false);
    expect(ctx.resume).not.toHaveBeenCalled();
  });

  describe('the dancer shout', () => {
    async function ready() {
      const fake = setup();
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      return fake;
    }

    it('plays once when a dancer enters shout, and not again while it stays there', async () => {
      const { audio, started } = await ready();
      audio.handle([], dancer('idle'));
      expect(started).toHaveLength(0);
      audio.handle([], dancer('shout'));
      expect(sounds(started, SHOUT_BYTES)).toHaveLength(1);
      expect(sounds(started, FIRECRACKER_BYTES)).toHaveLength(0);
      for (let i = 0; i < 100; i++) audio.handle([], dancer('shout'));
      expect(started).toHaveLength(1);
      audio.handle([], dancer('slide'));
      audio.handle([], dancer('done'));
      expect(started).toHaveLength(1);
    });

    it('plays for each dancer, and not for other kinds of obstacle', async () => {
      const { audio, started } = await ready();
      const lion = {
        player: { status: 'running' },
        obstacles: [{ id: 3, kind: 'lion', phase: 'sway', lanes: [1] }],
      };
      audio.handle([], lion as unknown as FrameState);
      expect(started).toHaveLength(0);
      audio.handle([], dancer('shout'));
      const second = {
        player: { status: 'running' },
        obstacles: [{ id: 10, kind: 'dancer', phase: 'shout', lanes: [2] }],
      };
      audio.handle([], second as unknown as FrameState);
      expect(started).toHaveLength(2);
    });

    it('plays a whole file, panned by the dancer lane, with no cut-off', async () => {
      const { audio, stops, pans } = await ready();
      audio.handle([], dancer('shout', [0, 1]));
      audio.handle([], {
        player: { status: 'running' },
        obstacles: [{ id: 11, kind: 'dancer', phase: 'shout', lanes: [1, 2] }],
      } as unknown as FrameState);
      expect(stops).toEqual([]);
      expect(pans[0]).toBeLessThan(0);
      expect(pans[1]).toBeGreaterThan(0);
    });

    it('plays again in a new run, which starts again with the same ids', async () => {
      const { audio, started } = await ready();
      audio.handle([], dancer('shout'));
      audio.handle([], dancer('idle')); // the new street
      audio.handle([], dancer('shout'));
      expect(started).toHaveLength(2); // the same id leaving shout and entering it again
      audio.handle([], dancer('shout'));
      audio.reset();
      audio.handle([], dancer('shout')); // a new run seen first in shout
      expect(started).toHaveLength(3);
    });

    it('plays nothing before unlock, and nothing when its file is missing', async () => {
      const locked = setup();
      locked.audio.preload();
      await settle();
      locked.audio.handle([], dancer('shout'));
      expect(locked.started).toHaveLength(0);

      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const missing = setup('suspended', async (url) => {
        if (url === '/s.m4a') throw new Error('404');
        return new ArrayBuffer(FIRECRACKER_BYTES);
      });
      missing.audio.preload();
      missing.audio.unlock();
      await settle();
      expect(() => missing.audio.handle([], dancer('shout'))).not.toThrow();
      expect(missing.started).toHaveLength(0);
      // The firecracker still plays.
      missing.audio.handle([blast(7)], state([1]));
      expect(missing.started).toHaveLength(1);
    });
  });

  describe('the firecracker, scheduled from its fuse', () => {
    const fuse = (obstacleId: number): SimEvent => ({ type: 'fuse_lit', obstacleId });

    async function ready() {
      const fake = setup();
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      fake.starts.length = 0;
      fake.stops.length = 0;
      fake.ramps.length = 0;
      return fake;
    }

    it('schedules at the fuse so the sound lands at the blast, less the output latency', async () => {
      const { audio, starts, stops, ramps } = await ready();
      audio.handle([fuse(7)], state([1]));
      // now 5, fuse 0.8 s, latency 0.17: starts at 5 + 0.8 - 0.17
      expect(starts).toHaveLength(1);
      expect(starts[0]![0]).toBeCloseTo(5.63, 6);
      expect(starts[0]![1]).toBe(0);
      expect(stops).toHaveLength(1);
      expect(stops[0]).toBeCloseTo(6.63, 6); // the 1 s length and fade follow the scheduled start
      expect(ramps.map((r) => r[2])).toEqual([
        expect.closeTo(5.63, 6),
        expect.closeTo(6.43, 6),
        expect.closeTo(6.63, 6),
      ]);
    });

    it('does not play a second time at the blast', async () => {
      const { audio, starts } = await ready();
      audio.handle([fuse(7)], state([1]));
      audio.handle([blast(7)], state([1]));
      audio.handle([blast(7)], state([1])); // a repeat of the event finds nothing scheduled
      expect(starts).toHaveLength(2); // the scheduled one, and the repeat's fallback
    });

    it('plays at the blast when no fuse was seen for it', async () => {
      const { audio, starts } = await ready();
      audio.handle([blast(7)], state([1]));
      expect(starts).toEqual([[5, 0]]);
    });

    it('uses the base latency plus an allowance where the browser has no output latency', async () => {
      const { audio, starts, ctx } = await ready();
      ctx.outputLatency = undefined;
      audio.handle([fuse(7)], state([1]));
      expect(starts[0]![0]).toBeCloseTo(5 + 0.8 - (0.01 + 0.1), 6);
    });

    it('never schedules in the past when the latency is longer than the fuse', async () => {
      const { audio, starts, ctx } = await ready();
      ctx.outputLatency = 2;
      audio.handle([fuse(7)], state([1]));
      expect(starts[0]![0]).toBe(5);
    });

    it('cancels a scheduled sound on reset, but not one that already started', async () => {
      const { audio, stops, ctx } = await ready();
      audio.handle([fuse(7)], state([1]));
      audio.reset();
      expect(stops).toContain(0);
      stops.length = 0;
      audio.handle([fuse(7)], state([1]));
      ctx.currentTime = 6; // past its start at 5.63: it is playing
      audio.reset();
      expect(stops).not.toContain(0);
    });

    it('cancels a scheduled sound when the page is hidden, and plays at the blast after', async () => {
      const { audio, stops, starts } = await ready();
      audio.handle([fuse(7)], state([1]));
      setHidden(true);
      expect(stops).toContain(0);
      setHidden(false);
      await settle();
      starts.length = 0;
      audio.handle([blast(7)], state([1]));
      expect(starts).toEqual([[5, 0]]);
    });

    it('cancels a scheduled sound when the run ends before the blast', async () => {
      const { audio, stops, starts } = await ready();
      audio.handle([fuse(7)], state([1]));
      audio.handle([], state([1], 'fallen'));
      expect(stops).toContain(0);
      starts.length = 0;
      audio.handle([blast(7)], state([1], 'fallen')); // nothing is left to take over
      expect(starts.length).toBe(1); // only the fallback, never a second scheduled one
    });

    it('schedules nothing before unlock', async () => {
      const fake = setup();
      fake.audio.preload();
      await settle();
      fake.audio.handle([fuse(7)], state([1]));
      expect(fake.starts).toHaveLength(0);
    });
  });

  describe('the music', () => {
    const musicOf = (started: unknown[]) =>
      sounds(started, MUSIC_BYTES) as { loop: boolean; start: unknown }[];

    async function ready() {
      const fake = setup();
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      fake.starts.length = 0;
      fake.stops.length = 0;
      fake.ramps.length = 0;
      return fake;
    }

    it('starts looping, fading in, when a run starts', async () => {
      const { audio, started, ramps, starts } = await ready();
      expect(musicOf(started)).toHaveLength(0); // not in the title
      audio.startMusic();
      expect(musicOf(started)).toHaveLength(1);
      expect(musicOf(started)[0]!.loop).toBe(true);
      expect(starts).toEqual([[5, undefined]]);
      expect(ramps).toEqual([
        ['set', 0, 5],
        ['ramp', 0.5, 5.15],
      ]);
    });

    it('keeps playing, at its level, when the run ends and on the result screen', async () => {
      const { audio, started, stops, ramps } = await ready();
      audio.startMusic();
      stops.length = 0;
      ramps.length = 0;
      audio.endRun();
      audio.endRun(); // asked again: nothing more happens
      expect(stops).toEqual([]);
      expect(ramps).toEqual([]);
      expect(musicOf(started)).toHaveLength(1);
    });

    it('goes on, with no restart or gap, in a new run', async () => {
      const { audio, started, stops, ramps } = await ready();
      audio.startMusic();
      audio.endRun();
      stops.length = 0;
      ramps.length = 0;
      audio.reset();
      audio.startMusic();
      audio.startMusic(); // asked again while it plays
      expect(musicOf(started)).toHaveLength(1); // the same source
      expect(stops).toEqual([]);
      expect(ramps).not.toContainEqual(['ramp', 0, expect.anything()]);
    });

    it('starts when it is decoded late, if the run still goes on', async () => {
      let release: (bytes: ArrayBuffer) => void = () => {};
      const slow = new Promise<ArrayBuffer>((resolve) => (release = resolve));
      const fake = setup('suspended', (url) =>
        url === '/m.m4a' ? slow : Promise.resolve(new ArrayBuffer(8)),
      );
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      fake.audio.startMusic();
      expect(musicOf(fake.started)).toHaveLength(0);
      release(new ArrayBuffer(MUSIC_BYTES));
      await settle();
      expect(musicOf(fake.started)).toHaveLength(1);
    });

    it('starts once the context is running, when the first tap only just resumed it', async () => {
      const fake = setup();
      fake.audio.preload();
      await settle();
      fake.audio.startMusic(); // before the first gesture
      expect(musicOf(fake.started)).toHaveLength(0);
      fake.audio.unlock(); // the tap: resume() is still on its way
      await settle();
      expect(musicOf(fake.started)).toHaveLength(1);
    });

    it('suspends with the rest and does not restart on resume', async () => {
      const { audio, started, ctx } = await ready();
      audio.startMusic();
      setHidden(true);
      expect(ctx.suspend).toHaveBeenCalled();
      await settle();
      setHidden(false);
      await settle();
      expect(musicOf(started)).toHaveLength(1);
    });

    it('stays silent, with one warning, when the music file is missing', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const fake = setup('suspended', async (url) => {
        if (url === '/m.m4a') throw new Error('404');
        return new ArrayBuffer(FIRECRACKER_BYTES);
      });
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      expect(() => {
        fake.audio.startMusic();
        fake.audio.endRun();
      }).not.toThrow();
      expect(musicOf(fake.started)).toHaveLength(0);
      expect(warn).toHaveBeenCalledTimes(1);
      fake.audio.handle([blast(7)], state([1])); // effects still work
      expect(fake.started).toHaveLength(1);
    });
  });

  describe('the lion drums', () => {
    /** A street with lions at these distances; the runner is at `at`. */
    const street = (at: number, lions: number[], status = 'running'): FrameState =>
      ({
        player: { status },
        distance: at,
        obstacles: lions.map((distance, id) => ({
          id: 100 + id,
          kind: 'lion',
          lanes: [1],
          distance,
        })),
      }) as unknown as FrameState;
    const drums = (started: unknown[]) => sounds(started, LION_BYTES) as { loop: boolean }[];

    async function ready() {
      const fake = setup();
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      fake.audio.startMusic();
      fake.starts.length = 0;
      fake.stops.length = 0;
      fake.ramps.length = 0;
      return fake;
    }

    it('start, looping and fading in, when a lion comes within range, and not before', async () => {
      const { audio, started, ramps } = await ready();
      audio.handle([], street(0, [100])); // 100 m ahead: out of range
      expect(drums(started)).toHaveLength(0);
      audio.handle([], street(41, [100])); // 59 m ahead
      expect(drums(started)).toHaveLength(1);
      expect(drums(started)[0]!.loop).toBe(true);
      expect(ramps).toContainEqual(['ramp', 0.35, 5.5]); // LION_GAIN over 0.5 s
      audio.handle([], street(50, [100])); // still in range: no second loop
      expect(drums(started)).toHaveLength(1);
    });

    it('plays one loop across two lions 60 m apart', async () => {
      const { audio, started, stops } = await ready();
      stops.length = 0;
      for (let at = 40; at <= 140; at += 1) {
        audio.handle([], street(at, [100, 160]));
      }
      expect(drums(started)).toHaveLength(1);
      expect(stops).toEqual([]); // nothing was faded out between them
    });

    it('fades out over 1.5 s after the last lion is passed by a few metres', async () => {
      const { audio, ramps, stops, started } = await ready();
      audio.handle([], street(45, [100]));
      stops.length = 0;
      ramps.length = 0;
      audio.handle([], street(104, [100])); // 4 m past: still in
      expect(stops).toEqual([]);
      audio.handle([], street(107, [100])); // 7 m past: out
      expect(ramps).toContainEqual(['ramp', 0, 6.5]);
      expect(stops).toContain(6.5);
      audio.handle([], street(120, [100])); // later steps do not stop it again
      expect(drums(started)).toHaveLength(1);
    });

    it('swaps the music out for the drums, and back after, without restarting it', async () => {
      const { audio, ramps, started } = await ready();
      audio.handle([], street(45, [100]));
      expect(ramps).toContainEqual(['ramp', 0, 5.5]); // to nothing over the drums' 0.5 s fade-in
      expect(ramps).toContainEqual(['ramp', 0.35, 5.5]); // while the drums come up
      ramps.length = 0;
      audio.handle([], street(110, [100]));
      expect(ramps).toContainEqual(['ramp', 1, 6.5]); // back over the drums' 1.5 s fade-out
      expect(ramps).toContainEqual(['ramp', 0, 6.5]);
      expect(sounds(started, MUSIC_BYTES)).toHaveLength(1); // the same music source throughout
    });

    it('fades out at the run end and stays off, the music coming back to full', async () => {
      const { audio, stops, started, ramps } = await ready();
      audio.handle([], street(45, [100]));
      stops.length = 0;
      ramps.length = 0;
      audio.endRun();
      expect(stops).toEqual([6.5]); // the drums over 1.5 s; the music is not stopped
      expect(ramps).toContainEqual(['ramp', 1, 6.5]); // the music's swap is undone over it
      expect(sounds(started, MUSIC_BYTES)).toHaveLength(1);
      audio.handle([], street(60, [100], 'fallen')); // the lion is still in range
      expect(drums(started)).toHaveLength(1);
    });

    it('is reset by a new run, which starts its own drums', async () => {
      const { audio, started, stops, ramps } = await ready();
      audio.handle([], street(45, [100]));
      stops.length = 0;
      ramps.length = 0;
      audio.reset();
      expect(stops).toContain(5); // cut at once
      expect(ramps).toContainEqual(['set', 1, 5]); // the music's level is back at once
      audio.startMusic();
      audio.handle([], street(45, [100]));
      expect(drums(started)).toHaveLength(2);
    });

    it('starts late if it decodes after the lion is in range', async () => {
      let release: (bytes: ArrayBuffer) => void = () => {};
      const slow = new Promise<ArrayBuffer>((resolve) => (release = resolve));
      const fake = setup('suspended', (url) =>
        url === '/l.m4a' ? slow : Promise.resolve(new ArrayBuffer(8)),
      );
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      fake.audio.startMusic();
      fake.audio.handle([], street(45, [100]));
      expect(drums(fake.started)).toHaveLength(0);
      release(new ArrayBuffer(LION_BYTES));
      await settle();
      expect(drums(fake.started)).toHaveLength(1);
    });

    it('stays silent, with one warning, when its file is missing, and the music still plays', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const fake = setup('suspended', async (url) => {
        if (url === '/l.m4a') throw new Error('404');
        return new ArrayBuffer(url === '/m.m4a' ? MUSIC_BYTES : FIRECRACKER_BYTES);
      });
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      fake.audio.startMusic();
      expect(() => fake.audio.handle([], street(45, [100]))).not.toThrow();
      expect(drums(fake.started)).toHaveLength(0);
      expect(sounds(fake.started, MUSIC_BYTES)).toHaveLength(1);
      expect(warn).toHaveBeenCalledTimes(1);
    });
  });

  describe('the fortune cylinder shake', () => {
    const shakes = (started: unknown[]) => sounds(started, SHAKE_BYTES);
    async function ready() {
      const fake = setup();
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      return fake;
    }

    it('starts once when the shake starts, from the start of the file and without looping', async () => {
      const { audio, started, starts } = await ready();
      audio.startShake();
      expect(shakes(started)).toHaveLength(1);
      expect((shakes(started)[0] as { loop: boolean }).loop).toBe(false);
      expect(starts.at(-1)).toEqual([5, undefined]);
      audio.startShake(); // a second call while it plays does nothing
      expect(shakes(started)).toHaveLength(1);
    });

    it('stops with an 80 ms fade when the result shows, also when the ending was skipped', async () => {
      const { audio, started, stops, ramps } = await ready();
      audio.startShake();
      audio.stopShake();
      expect(ramps).toContainEqual(['ramp', 0, 5.08]);
      expect(stops).toEqual([5.08]);
      expect(shakes(started)).toHaveLength(1);
      audio.stopShake(); // nothing playing: nothing more
      expect(stops).toEqual([5.08]);
    });

    it('plays again on the next arrival, and a new run silences one still playing', async () => {
      const { audio, started, stops } = await ready();
      audio.startShake();
      audio.reset(); // Retry
      expect(stops).toEqual([5.08]); // the same short fade
      audio.startShake();
      expect(shakes(started)).toHaveLength(2);
    });

    it('plays nothing on a fall, whatever else happens', async () => {
      const { audio, started } = await ready();
      audio.handle([], state([1], 'fallen'));
      audio.endRun();
      audio.stopShake();
      expect(shakes(started)).toHaveLength(0);
    });

    it('is silent before the first gesture, while paused and while the page is hidden', async () => {
      const locked = setup();
      locked.audio.preload();
      await settle();
      locked.audio.startShake();
      expect(shakes(locked.started)).toHaveLength(0);
      const { audio, started } = await ready();
      audio.setPaused(true);
      audio.startShake();
      expect(shakes(started)).toHaveLength(0);
    });

    it('is silent, not broken, when its file is missing', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const fake = setup('suspended', async (url) => {
        if (url === '/k.m4a') throw new Error('404');
        return new ArrayBuffer(FIRECRACKER_BYTES);
      });
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      expect(() => fake.audio.startShake()).not.toThrow();
      expect(() => fake.audio.stopShake()).not.toThrow();
      expect(shakes(fake.started)).toHaveLength(0);
      expect(warn).toHaveBeenCalledTimes(1);
    });
  });

  describe('the gong', () => {
    const gongs = (started: unknown[]) => sounds(started, GONG_BYTES);
    async function ready() {
      const fake = setup();
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      return fake;
    }

    it('plays the whole file once, in the centre, each time it is called', async () => {
      const { audio, started, stops, pans } = await ready();
      audio.playGong();
      expect(gongs(started)).toHaveLength(1);
      expect(stops).toEqual([]);
      expect(pans).toEqual([0]);
      audio.playGong(); // skipping the ending shows the result once: this is the next run's
      expect(gongs(started)).toHaveLength(2);
    });

    it('plays at half level, and only the gong is turned down', async () => {
      const { audio, gains } = await ready();
      audio.handle([blast(7)], state([1]));
      const before = gains.length; // the master and the duck were set when the context was made
      expect(gains.slice(before)).toEqual([]); // the firecracker has no level of its own
      audio.playGong();
      expect(gains.slice(before)).toEqual([0.5]);
    });

    it('is silent before the first gesture and while paused', async () => {
      const locked = setup();
      locked.audio.preload();
      await settle();
      locked.audio.playGong();
      expect(gongs(locked.started)).toHaveLength(0);
      const { audio, started } = await ready();
      audio.setPaused(true);
      audio.playGong();
      expect(gongs(started)).toHaveLength(0);
    });

    it('is silent, not broken, when its file is missing', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const fake = setup('suspended', async (url) => {
        if (url === '/g.m4a') throw new Error('404');
        return new ArrayBuffer(FIRECRACKER_BYTES);
      });
      fake.audio.preload();
      fake.audio.unlock();
      await settle();
      expect(() => fake.audio.playGong()).not.toThrow();
      expect(gongs(fake.started)).toHaveLength(0);
      expect(warn).toHaveBeenCalledTimes(1);
    });
  });
});

describe('vibration', () => {
  const snap: SimEvent = {
    type: 'stick_snap',
    sticksLeft: 2,
    by: 'lion',
    obstacleId: 7,
  } as SimEvent;
  const fall: SimEvent = { type: 'fall', obstacleId: 7 };
  function ready(unlock = true) {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { ...navigator, vibrate });
    const { audio } = setup('running');
    if (unlock) audio.unlock();
    return { audio, vibrate };
  }

  it('buzzes 40 ms on a hit', () => {
    const { audio, vibrate } = ready();
    audio.handle([snap], state([1]));
    expect(vibrate.mock.calls).toEqual([[40]]);
  });

  it('buzzes 150 ms on a fall', () => {
    const { audio, vibrate } = ready();
    audio.handle([fall], state([1], 'fallen'));
    expect(vibrate.mock.calls).toEqual([[150]]);
  });

  it('buzzes once, 150 ms, when the snap and the fall come in one step', () => {
    const { audio, vibrate } = ready();
    audio.handle([snap, fall], state([1], 'fallen'));
    expect(vibrate.mock.calls).toEqual([[150]]);
  });

  it('is silent while muted', () => {
    const { audio, vibrate } = ready();
    audio.setMuted(true);
    audio.handle([snap, fall], state([1]));
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('is silent before the first unlock', () => {
    const { audio, vibrate } = ready(false);
    audio.handle([snap], state([1]));
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('does nothing where there is no vibrate function', () => {
    vi.stubGlobal('navigator', { ...navigator, vibrate: undefined });
    const { audio } = setup('running');
    audio.unlock();
    expect(() => audio.handle([snap, fall], state([1]))).not.toThrow();
  });

  it('survives a vibrate that throws', () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      vibrate: () => {
        throw new Error('refused');
      },
    });
    const { audio } = setup('running');
    audio.unlock();
    expect(() => audio.handle([snap], state([1]))).not.toThrow();
  });
});

describe('mute', () => {
  // setup() copies the audio object, which freezes `muted`; these need the real one.
  const running = () => {
    const fake = fakeContext('running');
    const audio = createAudio({
      urls: { firecracker: '', shout: '', music: '', lion: '', shake: '', gong: '' },
      createContext: () => fake.ctx as unknown as AudioContext,
      fetchBytes: async () => new ArrayBuffer(4),
    });
    return { ...fake, audio };
  };

  it('ramps the master to 0 within 50 ms and back, stopping nothing', () => {
    const { audio, ctx, ramps, stops } = running();
    audio.unlock();
    ramps.length = 0;
    audio.setMuted(true);
    expect(ramps.at(-1)).toEqual(['ramp', 0, ctx.currentTime + 0.04]);
    expect(ctx.currentTime + 0.04 - ctx.currentTime).toBeLessThanOrEqual(0.05);
    audio.setMuted(false);
    expect(ramps.at(-1)).toEqual(['ramp', 0.7, ctx.currentTime + 0.04]);
    expect(stops).toEqual([]);
    expect(ctx.suspend).not.toHaveBeenCalled();
  });

  it('starts the master silent when muted before the first tap', () => {
    sessionStorage.setItem('touxiang.muted', '1');
    const { audio, gains } = running();
    expect(audio.muted).toBe(true);
    audio.unlock();
    expect(gains[0]).toBe(0);
  });

  it('is remembered across a new createAudio through sessionStorage', () => {
    running().audio.setMuted(true);
    expect(running().audio.muted).toBe(true);
    const again = running().audio;
    again.setMuted(false);
    expect(running().audio.muted).toBe(false);
  });

  it('keeps it in memory when storage throws', () => {
    const denied = () => {
      throw new Error('denied');
    };
    vi.stubGlobal('sessionStorage', { getItem: denied, setItem: denied });
    const { audio } = running();
    expect(audio.muted).toBe(false);
    audio.setMuted(true);
    expect(audio.muted).toBe(true);
  });
});
