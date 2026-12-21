// Sound. It listens to the events of each sim step and plays; it reads the sim's state and never
// changes it. No three.js: Web Audio only. A failed load leaves the game silent.

import { FIRECRACKER_WARN_S, LION_START_S, TOP_SPEED } from '../sim/tuning';
import type { FrameState, ObstacleView, SimEvent } from '../sim/types';
import type { LoadProgress } from '../ui/loadProgress';

/** The gong's level, 0..1 (before the master level): it is loud against the other effects. */
const GONG_GAIN = 0.5;

/** Master level, 0..1: the firecracker is loud against a phone speaker. */
const MASTER_GAIN = 0.7;
/** Muting and unmuting ramp the master level over this long, seconds: quick, but no click. */
const MUTE_RAMP_S = 0.04;
/** Where the mute choice is kept for the visit. */
const MUTE_KEY = 'touxiang.muted';
/** Largest pan, -1..1, for a sound in the outer lanes: a nudge, not a hard side. */
const MAX_PAN = 0.35;

/**
 * What to allow for the speaker when the browser does not say (Safari has no `outputLatency`):
 * added to `baseLatency`, seconds.
 */
const FALLBACK_OUTPUT_LATENCY_S = 0.1;

/** The music's level under the effects, 0..1 (before the master level). */
const MUSIC_GAIN = 0.5;
/** The music fades in over this long when a run starts, seconds. */
const MUSIC_FADE_IN_S = 0.15;

/** The lion drums' level, 0..1 (before the master level). */
const LION_GAIN = 0.35;
/** The drums fade in over this long, seconds. */
const LION_FADE_IN_S = 0.5;
/** The drums fade out over this long, seconds. */
const LION_FADE_OUT_S = 1.5;
/**
 * The drums play while a lion is this far ahead of the runner or less, metres: where a lion starts
 * to sway at top speed (TOP_SPEED x LION_START_S = 56 m) and a little more, so the drums are
 * heard just before the lion is seen. Lions are 60 m apart, so the next one is in range soon
 * after the last is passed and one loop goes on.
 */
const LION_AUDIO_AHEAD_M = TOP_SPEED * LION_START_S + 4;
/** ...and this far past it, metres. */
const LION_AUDIO_PASSED_M = 6;
/**
 * The music's level while the drums play, as a share of its own level: 0, the lion drums take its
 * place. It goes down over the drums' fade-in and comes back over their fade-out, so the two cross.
 * The music keeps running underneath, so it carries on from where it was.
 */
const MUSIC_UNDER_DRUMS = 0;

/** The fortune cylinder's rattle: level 0..1 (before the master level), and how it starts and stops, seconds. */
const SHAKE_GAIN = 1;
const SHAKE_FADE_IN_S = 0.01;
const SHAKE_FADE_OUT_S = 0.08;

/** A stick snaps (a hit): the phone buzzes this long, milliseconds. */
const HIT_VIBRATE_MS = 40;
/** The runner falls: a longer buzz, milliseconds. */
const FALL_VIBRATE_MS = 150;

/** Effects play once per trigger; the music (below) is a loop. */
type EffectName = 'firecracker' | 'shout' | 'gong';
type SoundName = EffectName | 'music' | 'lion' | 'shake';

interface Cut {
  /** How long one play lasts, seconds; null plays the whole file. */
  readonly playS: number | null;
  /** The last part of it that fades to silence, seconds. */
  readonly fadeS: number;
  /** Where in the file it starts, seconds. */
  readonly offsetS: number;
  /** Level, 0..1, when it is not full. */
  readonly level?: number;
}

/** How each sound is played. The firecracker's file is 2 s; a blast lasts 0.5 s, so it takes 1 s. */
const CUTS: Readonly<Record<EffectName, Cut>> = {
  // The file's first crack is at 4 ms, so no offset.
  firecracker: { playS: 1, fadeS: 0.2, offsetS: 0 },
  // The file is cut to the shout and already fades out at its end.
  shout: { playS: null, fadeS: 0, offsetS: 0 },
  // The whole file: a gong strike that already fades out at its end.
  gong: { playS: null, fadeS: 0, offsetS: 0, level: GONG_GAIN },
};

/** What preload() fetches after the title: the music is part of the first load (loadMusic). */
const NAMES: readonly SoundName[] = ['firecracker', 'shout', 'lion', 'shake', 'gong'];

interface PlayingLoop {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
}

interface AudioOptions {
  /** Where each sound is served. */
  readonly urls: Readonly<Record<SoundName, string>>;
  /** For tests: a stand-in for `new AudioContext()`. Null means this browser has no Web Audio. */
  readonly createContext?: () => AudioContext | null;
  /** For tests: a stand-in for fetching the file's bytes. */
  readonly fetchBytes?: (url: string) => Promise<ArrayBuffer>;
}

interface Audio {
  /**
   * Part of the first load, before the title. Fetches the music's bytes (or takes those the page
   * is already downloading, in `files`) and counts them in `progress`; makes no audio context and
   * decodes nothing. Never rejects: a failure is logged once and the game goes on without music.
   */
  loadMusic(
    progress: LoadProgress,
    files: ReadonlyMap<string, Promise<ArrayBuffer>>,
  ): Promise<void>;
  /**
   * Starts decoding the music (its bytes are already in) and fetching and decoding the effects
   * and the lion drums. Call once, after the title is up; a failure is logged once, then silence.
   */
  preload(): void;
  /** Call inside a user gesture (a tap or key): browsers allow sound only after one. */
  unlock(): void;
  /** A run starts: the music starts as soon as it is ready, or, if it already plays, goes on at full level. */
  startMusic(): void;
  /** The run is over: the lion drums fade out; the music keeps playing. */
  endRun(): void;
  /** A new run is being built: forget what was heard of the last one, except the music, which goes on. */
  reset(): void;
  /** The game pauses (a hidden page, until the next tap) or goes on. */
  setPaused(paused: boolean): void;
  /** Whether sound is muted. Starts as the visit left it. */
  readonly muted: boolean;
  /** Ramps the master level to 0 (or back) in 40 ms; nothing stops, so the music goes on where it is. Kept for the visit. */
  setMuted(muted: boolean): void;
  /** The fortune cylinder starts to shake: its rattle plays once, from the start. Silent if it is not ready or cannot play now. */
  startShake(): void;
  /** The shake is over (the result shows, or the ending is skipped): the rattle fades out in 80 ms. Safe to call when nothing plays. */
  stopShake(): void;
  /** The fortune is revealed after an arrival: the gong plays once, in the centre. Silent if it is not ready or cannot play now. */
  playGong(): void;
  /** Plays what one sim step calls for: its events, and a dancer that starts to shout. `state` places the sound in its lane. */
  handle(events: readonly SimEvent[], state: FrameState): void;
}

/** The Audio Session API (Safari 16.4+), which the DOM lib does not type: only what is used. */
interface AudioSessionLike {
  type: string;
}

/**
 * Makes the page's sound count as media playback, so it plays with the iPhone's silent switch on
 * (Web Audio is otherwise muted by it). Browsers without the API, or that refuse, are left as they were.
 */
function playInSilentMode(): void {
  try {
    const session = (navigator as { audioSession?: AudioSessionLike }).audioSession;
    if (session) session.type = 'playback';
  } catch {
    // No such API, or it refused: sound goes on as before.
  }
}

function defaultContext(): AudioContext | null {
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

async function defaultFetch(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.arrayBuffer();
}

/** The visit's mute choice. Storage can throw (private mode, blocked cookies): then it is only kept in memory. */
function readMuted(): boolean {
  try {
    return sessionStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeMuted(muted: boolean): void {
  try {
    sessionStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Kept in memory only.
  }
}

export function createAudio(options: AudioOptions): Audio {
  const { urls, createContext = defaultContext, fetchBytes = defaultFetch } = options;

  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  const buffers: Partial<Record<SoundName, AudioBuffer>> = {};
  let unlocked = false;
  let muted = readMuted();
  let primed = false; // the silent buffer of the first gesture has played
  let paused = false; // the game's pause
  let hidden = false; // the page is not on screen
  let started = false;
  let musicBytes: ArrayBuffer | null = null; // fetched by loadMusic(), decoded by preload()
  // The music: wanted from the first run on, and it then plays on through the endings; `music` is its source while one plays.
  let musicWanted = false;
  let music: PlayingLoop | null = null;
  // The lion drums: wanted while a lion is in range of the runner; `lion` is the loop while it plays.
  let lionWanted = false;
  let lion: PlayingLoop | null = null;
  let runOver = false; // between endRun() and the next startMusic(): no drums
  let shake: PlayingLoop | null = null; // the cylinder's rattle while it plays
  let duck: GainNode | null = null; // the music goes through it, and it is closed for the drums
  // The phase each dancer was in at the last step, to see it start to shout. Reused, not rebuilt.
  const dancerPhase = new Map<number, ObstacleView['phase']>();
  // Firecracker sounds scheduled at their fuse, by obstacle id, until the blast takes them over.
  const scheduled = new Map<
    number,
    { readonly source: AudioBufferSourceNode; readonly at: number }
  >();

  /** The one context, made on first need. A suspended one can already decode. */
  function context(): AudioContext | null {
    if (ctx) return ctx;
    try {
      playInSilentMode();
      ctx = createContext();
      if (!ctx) return null;
      master = ctx.createGain();
      master.gain.value = masterLevel();
      master.connect(ctx.destination);
      duck = ctx.createGain();
      duck.gain.value = 1;
      duck.connect(master);
    } catch (error) {
      console.warn('audio: no sound', error);
      ctx = null;
    }
    return ctx;
  }

  /** Suspends while the page is hidden or the game is paused, otherwise lets sound run. */
  function sync(): void {
    if (!ctx || !unlocked) return;
    if (hidden || paused) {
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
    } else if (ctx.state !== 'running') {
      // 'suspended', or 'interrupted' on iOS after a call or a lock.
      ctx.resume().then(startLoopsIfWanted, () => {});
    }
  }

  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    if (hidden) cancelScheduled();
    sync();
  });

  async function loadMusic(
    progress: LoadProgress,
    files: ReadonlyMap<string, Promise<ArrayBuffer>>,
  ): Promise<void> {
    const url = urls.music;
    try {
      const pending = files.get(url);
      if (pending) {
        musicBytes = await pending; // the page counts its bytes as they come
      } else {
        progress.expect(url);
        musicBytes = await fetchBytes(url);
        progress.update(url, musicBytes.byteLength, musicBytes.byteLength);
      }
    } catch (error) {
      console.warn('audio: the music sound did not load', error);
    }
    progress.finish(url); // the bar must still reach the end
  }

  function preload(): void {
    if (started) return;
    started = true;
    const c = context();
    if (!c) return;
    // Each sound on its own: one that fails leaves the others playing.
    const loads: [SoundName, Promise<ArrayBuffer>][] = NAMES.map((name) => [
      name,
      fetchBytes(urls[name]),
    ]);
    if (musicBytes) loads.push(['music', Promise.resolve(musicBytes)]);
    musicBytes = null;
    for (const [name, bytes] of loads) {
      bytes
        .then((data) => c.decodeAudioData(data))
        .then((decoded) => {
          buffers[name] = decoded;
          if (name === 'music') startMusicIfWanted(); // the run began before it was ready
          if (name === 'lion') syncLion();
        })
        .catch((error: unknown) => console.warn(`audio: the ${name} sound did not load`, error));
    }
  }

  function unlock(): void {
    const c = context();
    if (!c) return;
    playInSilentMode(); // inside the tap, before the context resumes
    unlocked = true;
    sync();
    startLoopsIfWanted();
    if (primed) return;
    primed = true;
    // iOS only starts sound once something has been played inside a gesture.
    const silent = c.createBufferSource();
    silent.buffer = c.createBuffer(1, 1, c.sampleRate);
    silent.connect(c.destination);
    silent.start(0);
  }

  const masterLevel = () => (muted ? 0 : MASTER_GAIN);

  function setMuted(next: boolean): void {
    muted = next;
    writeMuted(next);
    if (!ctx || !master) return; // the master starts at the right level when it is made
    const { gain } = master;
    const now = ctx.currentTime;
    gain.cancelScheduledValues(now);
    if (ctx.state === 'running') {
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(masterLevel(), now + MUTE_RAMP_S);
    } else {
      gain.value = masterLevel(); // a suspended clock would hold the ramp until later
    }
  }

  function setPaused(next: boolean): void {
    paused = next;
    if (paused) cancelScheduled();
    sync();
  }

  function reset(): void {
    dancerPhase.clear();
    cancelScheduled();
    runOver = false;
    lionWanted = false;
    if (lion) stopLoop(lion, 0);
    lion = null;
    stopShake();
    duckTo(1, 0);
  }

  /** Starts `buffer` through its own gain, fading in to `level`, into `to`; it loops unless `loops` is false. */
  function startLoop(
    c: AudioContext,
    buffer: AudioBuffer,
    level: number,
    fadeInS: number,
    to: AudioNode,
    loops = true,
  ): PlayingLoop {
    const now = c.currentTime;
    const source = c.createBufferSource();
    source.buffer = buffer;
    source.loop = loops; // the files are cut to loop whole, so no loopStart or loopEnd
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(level, now + fadeInS);
    source.connect(gain);
    gain.connect(to);
    source.onended = () => gain.disconnect();
    source.start(now);
    return { source, gain };
  }

  /** Fades a loop out over `fadeS` seconds (0: at once) and stops it. */
  function stopLoop({ source, gain }: PlayingLoop, fadeS: number): void {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (fadeS > 0) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + fadeS);
    }
    source.stop(now + fadeS);
  }

  function canPlayLoops(): boolean {
    return !!ctx && !!master && unlocked && !paused && !hidden && ctx.state === 'running';
  }

  function startLoopsIfWanted(): void {
    startMusicIfWanted();
    syncLion();
  }

  /** Starts the music if a run wants it and it can play now. Safe to call again and again. */
  function startMusicIfWanted(): void {
    const buffer = buffers.music;
    if (!musicWanted || music || !buffer || !duck || !canPlayLoops()) return;
    music = startLoop(ctx!, buffer, MUSIC_GAIN, MUSIC_FADE_IN_S, duck);
  }

  /** Moves the music's duck level to `level` over `overS` seconds. */
  function duckTo(level: number, overS: number): void {
    if (!ctx || !duck) return;
    const now = ctx.currentTime;
    duck.gain.cancelScheduledValues(now);
    duck.gain.setValueAtTime(duck.gain.value, now);
    if (overS > 0) duck.gain.linearRampToValueAtTime(level, now + overS);
    else duck.gain.setValueAtTime(level, now);
  }

  /** Brings the drums in line with `lionWanted`: starts them, or fades them out. */
  function syncLion(): void {
    const buffer = buffers.lion;
    if (lionWanted && !lion && buffer && duck && canPlayLoops()) {
      lion = startLoop(ctx!, buffer, LION_GAIN, LION_FADE_IN_S, master!);
      duckTo(MUSIC_UNDER_DRUMS, LION_FADE_IN_S);
    } else if (!lionWanted && lion) {
      stopLoop(lion, LION_FADE_OUT_S);
      lion = null;
      duckTo(1, LION_FADE_OUT_S);
    }
  }

  /** Is a lion within the drums' range of the runner? */
  function lionInRange(state: FrameState): boolean {
    const { obstacles, distance } = state;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i]!;
      if (o.kind !== 'lion') continue;
      const ahead = o.distance - distance;
      if (ahead <= LION_AUDIO_AHEAD_M && ahead >= -LION_AUDIO_PASSED_M) return true;
    }
    return false;
  }

  function startMusic(): void {
    musicWanted = true;
    runOver = false;
    // Music that already plays is not restarted: it goes on, at full level (the lion state was
    // cleared by reset()). Otherwise it starts, fading in.
    if (music) duckTo(1, 0);
    else startMusicIfWanted();
  }

  function startShake(): void {
    const buffer = buffers.shake;
    if (shake || !buffer || !master || !canPlayLoops()) return;
    const playing = startLoop(ctx!, buffer, SHAKE_GAIN, SHAKE_FADE_IN_S, master, false);
    shake = playing;
    playing.source.onended = () => {
      playing.gain.disconnect();
      if (shake === playing) shake = null;
    };
  }

  function stopShake(): void {
    if (!shake) return;
    stopLoop(shake, SHAKE_FADE_OUT_S);
    shake = null;
  }

  function playGong(): void {
    play('gong', undefined);
  }

  function endRun(): void {
    runOver = true; // the drums go; the music plays on, back at full level over their fade-out
    lionWanted = false;
    syncLion();
  }

  /** Drops the sounds scheduled but not yet started; one that is playing plays out. */
  function cancelScheduled(): void {
    for (const { source, at } of scheduled.values()) {
      if (ctx && ctx.currentTime < at) source.stop(0);
    }
    scheduled.clear();
  }

  /** How long a sound takes to reach the speaker after it starts, seconds. */
  function outputLatency(c: AudioContext): number {
    const known = c.outputLatency;
    if (typeof known === 'number' && known > 0) return known;
    return (c.baseLatency || 0) + FALLBACK_OUTPUT_LATENCY_S;
  }

  /** -MAX_PAN..MAX_PAN from the lanes the obstacle covers; 0 when it is not in the state. */
  function panOf(obstacle: ObstacleView | undefined): number {
    if (!obstacle || obstacle.lanes.length === 0) return 0;
    let sum = 0;
    for (const lane of obstacle.lanes) sum += lane;
    return (sum / obstacle.lanes.length - 1) * MAX_PAN;
  }

  /** Starts a sound at context time `when` (not before now); returns its source, or null if it cannot play. */
  function play(
    name: EffectName,
    obstacle: ObstacleView | undefined,
    delayS = 0,
  ): { readonly source: AudioBufferSourceNode; readonly at: number } | null {
    const buffer = buffers[name];
    if (!ctx || !master || !buffer || !unlocked || paused || hidden) return null;
    if (ctx.state !== 'running') return null;
    const { playS, fadeS, offsetS, level } = CUTS[name];
    const now = ctx.currentTime;
    const at = Math.max(now, now + delayS);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    let tail: AudioNode = source;
    if (playS !== null) {
      // Plays playS of the file from `at`, the last fadeS of it fading out.
      const fade = ctx.createGain();
      fade.gain.setValueAtTime(1, at);
      fade.gain.setValueAtTime(1, at + playS - fadeS);
      fade.gain.linearRampToValueAtTime(0, at + playS);
      source.connect(fade);
      tail = fade;
    }
    if (level !== undefined) {
      const quiet = ctx.createGain();
      quiet.gain.value = level;
      tail.connect(quiet);
      tail = quiet;
    }
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = panOf(obstacle);
      tail.connect(panner);
      tail = panner;
    }
    tail.connect(master);
    const last = tail;
    source.onended = () => last.disconnect();
    source.start(at, offsetS);
    if (playS !== null) source.stop(at + playS);
    return { source, at };
  }

  /** Buzzes the phone where it can (Android browsers); never while muted or before the first tap. */
  function vibrate(ms: number): void {
    if (muted || !unlocked) return;
    try {
      if (typeof navigator.vibrate === 'function') navigator.vibrate(ms);
    } catch {
      // Refused: the game goes on without it.
    }
  }

  function handle(events: readonly SimEvent[], state: FrameState): void {
    // A run that has ended (a fall or the temple) drops the crackle still waiting for its blast.
    const { status } = state.player;
    if (status === 'fallen' || status === 'arrived') cancelScheduled();

    let hit = false;
    let fell = false;
    for (const event of events) {
      if (event.type === 'stick_snap') hit = true;
      else if (event.type === 'fall') fell = true;
      if (event.type === 'fuse_lit' && ctx) {
        // The blast comes FIRECRACKER_WARN_S after the fuse is lit. Start early by the time the
        // sound takes to reach the speaker, so it is heard with the flash.
        const o = state.obstacles.find((x) => x.id === event.obstacleId);
        const delayS = FIRECRACKER_WARN_S - outputLatency(ctx);
        const sound = play('firecracker', o, delayS);
        if (sound) scheduled.set(event.obstacleId, sound);
      } else if (event.type === 'blast') {
        // Already scheduled at its fuse: nothing more to play. Otherwise (no fuse seen, or it was
        // cancelled by a pause) play now.
        if (!scheduled.delete(event.obstacleId)) {
          play(
            'firecracker',
            state.obstacles.find((o) => o.id === event.obstacleId),
          );
        }
      }
    }
    // A fall in the same step as its snap buzzes once, with the fall's length.
    if (fell) vibrate(FALL_VIBRATE_MS);
    else if (hit) vibrate(HIT_VIBRATE_MS);
    // The lion drums follow how near the runner is to a lion. After the run's end they stay off.
    if (!runOver) {
      const near = lionInRange(state);
      if (near !== lionWanted) {
        lionWanted = near;
        syncLion();
      }
    }
    // There is no event for the dancer's shout: it is the change of its phase into 'shout'.
    const { obstacles } = state;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i]!;
      if (o.kind !== 'dancer') continue;
      const before = dancerPhase.get(o.id);
      if (before === o.phase) continue;
      dancerPhase.set(o.id, o.phase);
      if (o.phase === 'shout') play('shout', o);
    }
  }

  return {
    loadMusic,
    preload,
    unlock,
    startMusic,
    endRun,
    setPaused,
    get muted() {
      return muted;
    },
    setMuted,
    reset,
    startShake,
    stopShake,
    playGong,
    handle,
  };
}
