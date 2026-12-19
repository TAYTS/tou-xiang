// HTML screens over the canvas: title, HUD, proverb banner, last-stick warning,
// ending hint, 签筒, result card and pause. Reads sim state and events; never changes them.
// The markup is in index.html, inside #ui, and its styles in ui.css, which index.html links.

import { blessingText, FORTUNES } from './fortunes';
import { proverbText } from './proverbs';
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
  setLoadState(state: 'loading' | 'ready' | 'failed'): void;
}

export function createUi(root: HTMLElement, onRetry: () => void): Ui {
  const find = (selector: string) => {
    const element = root.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`UI element missing in index.html: ${selector}`);
    return element;
  };
  const warning = find('.warning');
  const hud = find('.hud');
  const sticks = find('.sticks');
  const stickIcons = sticks.querySelectorAll('i');
  const progress = find('.progress b');
  const banner = find('.banner');
  const title = find('.title');
  const result = find('.result');
  const heading = find('.result h2');
  const tierLabel = find('.tier');
  const blessing = find('.blessing');
  const paused = find('.paused');
  const skip = find('.skip');
  const hint = find('.title .hint');
  const loadBar = find('.title .loadbar');
  const qian = find('.qian');
  find('.retry').addEventListener('click', onRetry);
  banner.addEventListener('animationend', () => (banner.hidden = true));

  let draw: Extract<SimEvent, { type: 'fortune_draw' }> | null = null;
  // Last values written to the page, so a frame with no change touches nothing.
  let shownSticks = -1;
  let shownProgress = -1; // thousandths of the route

  function showBanner(text: string): void {
    // One block per clause, so a long line wraps at its comma.
    banner.replaceChildren(
      ...text.split(/(?<=，)/).map((clause) => {
        const span = document.createElement('span');
        span.textContent = clause;
        return span;
      }),
    );
    banner.hidden = true;
    void banner.offsetWidth; // restarts the animation
    banner.hidden = false;
  }

  return {
    startRun() {
      draw = null;
      title.hidden = true;
      result.hidden = true;
      skip.hidden = true;
      qian.hidden = true;
      banner.hidden = true;
      warning.hidden = true;
      hud.hidden = false;
    },
    handle(events) {
      for (let i = 0; i < events.length; i++) {
        const event = events[i]!;
        if (event.type === 'banner') {
          showBanner(proverbText(event.key));
        } else if (event.type === 'fortune_draw') draw = event;
      }
    },
    update(state) {
      const { sticks: left, status } = state.player;
      if (left !== shownSticks) {
        shownSticks = left;
        stickIcons.forEach((icon, i) => icon.classList.toggle('lost', i >= left));
        sticks.setAttribute('aria-label', `香 ${left}`);
      }
      const done = Math.round((state.distance / state.routeLength) * 1000);
      if (done !== shownProgress) {
        shownProgress = done;
        progress.style.transform = `scaleX(${done / 1000})`;
      }
      // Invulnerable counts as running: the warning starts with the second hit.
      const warn = !hud.hidden && left === 1 && status !== 'arrived' && status !== 'fallen';
      if (warning.hidden === warn) warning.hidden = !warn;
    },
    showEnding() {
      banner.hidden = true;
      warning.hidden = true;
      hud.hidden = true;
      skip.hidden = false;
    },
    showShake() {
      qian.hidden = false;
    },
    showResult(status) {
      if (!draw) return;
      const fell = status === 'fallen';
      heading.textContent = fell ? '' : '头香!';
      // After a fall the card's label is the 再接再厉 headline, so it is not repeated above.
      heading.hidden = fell;
      tierLabel.textContent = FORTUNES[draw.tier].label;
      blessing.hidden = draw.tier === 0;
      blessing.textContent = draw.tier === 0 ? '' : blessingText(draw.tier, draw.pick);
      banner.hidden = true;
      warning.hidden = true;
      hud.hidden = true;
      skip.hidden = true;
      qian.hidden = true;
      result.classList.toggle('arrived', !fell); // the card drops in
      result.hidden = false;
    },
    setPaused(value) {
      paused.hidden = !value;
      root.classList.toggle('is-paused', value);
    },
    setLoadState(state) {
      loadBar.hidden = state !== 'loading';
      hint.textContent = {
        loading: '加载中… · Loading…',
        ready: '点击开始 · Tap to start',
        failed: '加载失败，点击重试 · Tap to retry',
      }[state];
    },
  };
}
