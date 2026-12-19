// What the game tells the screens: the title, HUD, proverb banner, last-stick warning, ending
// hint, 签筒, result card and pause. It reads sim state and events and writes only the bridge's
// small state (bridge.svelte.ts); the Svelte components in components/ draw it. It never changes
// the sim.

import { blessingText } from './fortunes';
import { LABELS } from './labels';
import { proverbText } from './proverbs';
import type { UiState } from './bridge.svelte';
import type { FrameState, PlayerView, SimEvent } from '../sim/types';

interface Ui {
  /** A run begins: HUD only. */
  startRun(): void;
  /** Call after every sim step, as events last one step. */
  handle(events: readonly SimEvent[]): void;
  /** Call once per frame. */
  update(state: FrameState): void;
  /** Arrived: the HUD makes way for the temple ending. */
  showEnding(): void;
  /** The 签筒 shakes, before the card. */
  showShake(): void;
  showResult(status: PlayerView['status']): void;
  setPaused(paused: boolean): void;
  /** What the title's hint says: loading the models, ready to start, or the loading failed. */
  setLoadState(state: UiState['load']): void;
}

export function createUi(out: UiState): Ui {
  let draw: Extract<SimEvent, { type: 'fortune_draw' }> | null = null;

  /** The ending and the result show no banner and no warning. */
  function clearOverlays(): void {
    out.banner = null;
    out.warning = false;
  }

  return {
    startRun() {
      draw = null;
      clearOverlays();
      out.phase = 'run';
    },
    handle(events) {
      for (let i = 0; i < events.length; i++) {
        const event = events[i]!;
        if (event.type === 'banner') {
          out.banner = proverbText(event.key);
          out.bannerSeq++;
        } else if (event.type === 'fortune_draw') draw = event;
      }
    },
    update(state) {
      const { sticks, status } = state.player;
      if (out.sticks !== sticks) out.sticks = sticks;
      const done = Math.round((state.distance / state.routeLength) * 1000);
      if (out.progress !== done) out.progress = done;
      // Invulnerable counts as running: the warning starts with the second hit.
      const warn =
        out.phase === 'run' && sticks === 1 && status !== 'arrived' && status !== 'fallen';
      if (out.warning !== warn) out.warning = warn;
    },
    showEnding() {
      clearOverlays();
      out.phase = 'ending';
    },
    showShake() {
      out.phase = 'shake';
    },
    showResult(status) {
      if (!draw) return;
      const fell = status === 'fallen';
      clearOverlays();
      out.tier = draw.tier;
      out.blessing = draw.tier === 0 ? null : blessingText(draw.tier, draw.pick);
      // After a fall the card's label is the 再接再厉 headline, so it is not repeated above.
      out.heading = fell ? null : LABELS.first;
      out.arrived = !fell; // the card drops in
      out.phase = 'result';
    },
    setPaused(paused) {
      out.paused = paused;
    },
    setLoadState(state) {
      out.load = state;
    },
  };
}
