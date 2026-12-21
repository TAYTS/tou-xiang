// The game's phases (title -> running -> ending -> result), retry, and the wiring of the
// sim to drawing and UI.

import { createEndingRun, parseEndFlag, type Sticks } from './devEnding';
import { createAudio } from './audio/audio';
import type { InputAction } from './input';
import { createLoop } from './loop';
import { loadAssets, loadLateAssets, loadTempleAssets } from './render/assets';
import { ENDING_S, FALL_DELAY_S, laneX, SHAKE_S, SKIP_GUARD_S } from './render/config';
import { createGameScene, type GameScene } from './render/scene';
import { createSim } from './sim/step';
import { STEP_DT, type FrameState, type Input, type Lane, type Sim } from './sim/types';
import type { UiBridge } from './ui/bridge.svelte';
import type { LoadProgress } from './ui/loadProgress';
import { createUi } from './ui/ui';

// Before the title the models load; if that fails the page offers a reload.
// After an arrival: ending (temple) -> shake (签筒) -> result. After a fall: ending -> result.
type Phase = 'loading' | 'failed' | 'title' | 'running' | 'ending' | 'shake' | 'result';

const newSeed = () => Math.floor(Math.random() * 0x1_0000_0000);

interface Game {
  /** Loads the models, then builds the first street and starts the frames. */
  start(progress: LoadProgress, files: ReadonlyMap<string, Promise<ArrayBuffer>>): void;
  onAction(action: InputAction): void;
  /** Call when the window changes size. */
  resize(): void;
  /** The sim state of the current run. */
  readonly state: FrameState;
}

export function createGame(canvas: HTMLCanvasElement, bridge: UiBridge): Game {
  const ui = createUi(bridge.write);
  // Only listens to the sim's events; never changes the game.
  const audio = createAudio({
    urls: {
      firecracker: `${import.meta.env.BASE_URL}assets/audio/firecracker.m4a`,
      shout: `${import.meta.env.BASE_URL}assets/audio/shout.m4a`,
      music: `${import.meta.env.BASE_URL}assets/audio/music.m4a`,
      lion: `${import.meta.env.BASE_URL}assets/audio/lion.m4a`,
      gong: `${import.meta.env.BASE_URL}assets/audio/gong.m4a`,
      shake: `${import.meta.env.BASE_URL}assets/audio/shake.m4a`,
    },
  });
  bridge.onRetry = retry;
  bridge.onToggleMute = toggleMute;
  bridge.write.muted = audio.muted;

  // Made once the models have loaded.
  let gameScene: GameScene | null = null;
  let sim: Sim;
  let phase: Phase = 'loading';
  let endingS = 0; // time since the run ended
  const pending: Input[] = []; // lane changes waiting for a sim step
  // Dev only: `?end` jumps to the ending on start; the script then keeps steering the runner.
  const endSticks = import.meta.env.DEV ? parseEndFlag(location.search) : null;
  let devInput: ((state: FrameState) => Input) | null = null;
  if (import.meta.env.DEV && endSticks !== null)
    console.info(`?end=${endSticks}: tap start to jump`);
  // Lane tween one step back, to smooth it the same way as the distance.
  let prevLaneT = 1;
  let fromLane: Lane = 1;

  const loop = createLoop({
    running: () => phase !== 'title',
    // Nothing moves on the title and result screens.
    canPause: () =>
      phase !== 'loading' && phase !== 'failed' && phase !== 'title' && phase !== 'result',
    step,
    frame,
    setPaused: (paused) => {
      ui.setPaused(paused);
      audio.setPaused(paused);
    },
  });

  /** Builds a new street. It stands still until begin(). */
  function newRun(): void {
    const seed = newSeed();
    sim = createSim(seed, newSeed());
    if (import.meta.env.DEV) console.log('run', { seed });
    loop.reset();
    audio.reset();
    endingS = 0;
    pending.length = 0;
    prevLaneT = 1;
    fromLane = sim.state.player.fromLane;
    gameScene?.reset();
  }

  /** Dev only (`?end`): swaps in a street played ahead to the temple. Never stops the start. */
  function jumpToEnding(sticks: Sticks): void {
    try {
      const run = createEndingRun(sticks, newSeed());
      if (!run) {
        console.warn(`?end=${sticks}: no street fits, starting a normal run`);
        return;
      }
      sim = run.sim;
      devInput = run.input;
      console.log('run', { end: sticks, distance: sim.state.distance });
      loop.reset();
      audio.reset();
      prevLaneT = 1;
      fromLane = sim.state.player.fromLane;
    } catch (error) {
      console.warn(`?end=${sticks}: the jump failed, starting a normal run`, error);
    }
  }

  function begin(): void {
    if (import.meta.env.DEV && endSticks !== null) jumpToEnding(endSticks);
    phase = 'running';
    ui.startRun();
    audio.startMusic();
  }

  /** The button or the M key. A click is a gesture too, so it unlocks sound for a later unmute. */
  function toggleMute(): void {
    audio.setMuted(!audio.muted);
    bridge.write.muted = audio.muted;
    audio.unlock();
  }

  function retry(): void {
    if (phase !== 'result') return;
    newRun();
    begin();
  }

  function step(): void {
    const { player } = sim.state;
    const { lane, laneT } = player;
    sim.step(pending.shift() ?? devInput?.(sim.state) ?? null, STEP_DT);
    // A new change starts its tween from 0.
    prevLaneT = player.lane === lane && player.fromLane === fromLane ? laneT : 0;
    fromLane = player.fromLane;

    if (import.meta.env.DEV) {
      for (const event of sim.events) console.log(event.type, event);
    }
    ui.handle(sim.events);
    gameScene?.handle(sim.events, sim.state);
    audio.handle(sim.events, sim.state);
    if (phase === 'running' && (player.status === 'fallen' || player.status === 'arrived')) {
      phase = 'ending';
      audio.endRun();
      if (player.status === 'arrived') ui.showEnding();
    }
  }

  function draw(frameS: number): void {
    const { state } = sim;
    const { player } = state;
    const { alpha } = loop;
    const z = state.prevDistance + (state.distance - state.prevDistance) * alpha;
    const t = prevLaneT + (player.laneT - prevLaneT) * alpha;
    const eased = t * t * (3 - 2 * t);
    const from = laneX(player.fromLane);
    const x = from + (laneX(player.lane) - from) * eased;
    gameScene?.render(state, x, z, frameS, endingS);
  }

  function frame(frameS: number): void {
    // Keeps counting on the result screen, so the smoke goes on rising behind it.
    if (phase !== 'title' && phase !== 'running') endingS += frameS;
    draw(frameS);
    ui.update(sim.state);
    advanceEnding();
  }

  function advanceEnding(): void {
    const { status } = sim.state.player;
    if (status === 'arrived') {
      if (phase === 'ending' && endingS >= ENDING_S) {
        phase = 'shake';
        ui.showShake();
        audio.startShake();
      } else if (phase === 'shake' && endingS >= ENDING_S + SHAKE_S) {
        showResult();
      }
    } else if (phase === 'ending' && endingS >= FALL_DELAY_S) {
      showResult();
    }
  }

  function showResult(): void {
    phase = 'result';
    audio.stopShake();
    if (sim.state.player.status === 'arrived') audio.playGong(); // not after a fall
    ui.showResult(sim.state.player.status);
  }

  function skipEnding(): void {
    if (sim.state.player.status !== 'arrived' || endingS < SKIP_GUARD_S) return;
    endingS = Math.max(endingS, ENDING_S + SHAKE_S); // the scene jumps to its last pose
    showResult();
  }

  function resize(): void {
    if (!gameScene) return;
    gameScene.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio);
    if (loop.paused) draw(0); // resizing clears the canvas and no loop is running
  }

  return {
    start(progress, files) {
      newRun();
      ui.setLoadState('loading');
      // The music's bytes are part of the first load, counted in the bar; it never fails the load.
      Promise.all([loadAssets(progress, files), audio.loadMusic(progress, files)])
        .then(([assets]) => {
          gameScene = createGameScene(canvas, assets);
          gameScene.reset();
          resize();
          phase = 'title';
          ui.setLoadState('ready');
          loop.start();
          // After the title is up: decodes the music and loads the effects, which never compete with the first street.
          audio.preload();
          // The first dancer is some 50 s into a run and the temple is past 90 s, so these load
          // while the title is up: the dancer and lions first, the temple once they are in.
          loadLateAssets()
            .then((late) => gameScene?.attachLate(late))
            .catch((error: unknown) => console.error(error))
            .then(() => loadTempleAssets())
            .then(
              (temple) => gameScene?.attachTemple(temple),
              (error: unknown) => console.error(error),
            );
        })
        .catch((error: unknown) => {
          console.error(error);
          phase = 'failed';
          ui.setLoadState('failed');
        });
    },
    onAction(action) {
      if (action === 'mute') {
        toggleMute();
        return;
      }
      const press = action === 'tap' || action === 'confirm';
      // A tap or key is the gesture browsers want before they allow sound.
      if (press) audio.unlock();
      if (loop.paused) {
        if (press) loop.resume();
      } else if (phase === 'loading') {
        // Nothing to start yet.
      } else if (phase === 'failed') {
        if (press) location.reload();
      } else if (phase === 'title') {
        if (press) begin();
      } else if (phase === 'result') {
        // A tap retries only on the button (its click handler); Enter works anywhere.
        if (action === 'confirm') retry();
      } else if (phase === 'ending' || phase === 'shake') {
        if (press) skipEnding();
      } else if (phase === 'running' && !press) {
        pending.push(action);
      }
    },
    resize,
    get state() {
      return sim.state;
    },
  };
}
