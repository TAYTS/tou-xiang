<script lang="ts">
  // The how-to-play guide on the title screen, over the street around the runner: a swipe
  // hand sliding left and right (or the two arrow keys without touch) and one line. It takes no
  // input: a tap still starts the game.
  import { GUIDE_LABELS } from '../labels';

  // Whether the primary pointer is a finger. `(pointer: coarse)` is true on phones and tablets
  // and false on a mouse or trackpad, even a laptop with a touch screen (where the keys are the
  // natural way). Without matchMedia, a touch-point count stands in.
  const touch =
    typeof matchMedia === 'function'
      ? matchMedia('(pointer: coarse)').matches
      : typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
  const text = touch ? GUIDE_LABELS.swipe : GUIDE_LABELS.keys;
</script>

<div class="guide" role="note">
  <div class="pad" aria-hidden="true">
    {#if touch}
      <svg class="swipe" viewBox="0 0 240 90" focusable="false">
        <g class="trail left">
          <line class="dash" x1="99" y1="10" x2="52" y2="10" />
          <polyline class="chevron" points="53,3 44,10 53,17" />
        </g>
        <g class="trail right">
          <line class="dash" x1="141" y1="10" x2="188" y2="10" />
          <polyline class="chevron" points="187,3 196,10 187,17" />
        </g>
        <g class="hand">
          <svg class="outline" x="105.4" y="6.6" width="68.4" height="80" viewBox="250 140 700 820">
            <path
              fill-rule="evenodd"
              d="m387 154-25 9c-3 2-12 9-12 11l-3 3a75 75 0 0 0-16 43l2 8 2 6 2 8 7 35 53 219 26 104c5 6 5 17 0 22-7 7-13 5-29-11q-10-11-13-12l-5-5-7-5-3-3-6-4-6-3c-10-6-29-9-42-5a71 71 0 0 0-28 12l-3 3c-2 0-9 7-9 9l-1 2c-6 4-13 28-13 40l3 18 9 19 2 2c0 2 14 16 16 16l6 5 5 5 8 6 7 6 6 5q4 5 6 5l6 5q4 5 6 5l6 5q4 5 6 5l6 5q4 5 6 5l6 5 5 5 8 6 7 6 5 4 4 4 7 5q4 5 6 5l6 5q4 5 6 5l6 5 5 5 8 6 7 6 6 5q4 5 6 5l6 5 5 5 8 6 7 6 6 5 5 5 8 6 7 6 7 6 7 6 6 5q4 5 6 5l4 3 4 3 3 2 3 2 3 2 3 2 2 1 30 15c7 4 37 13 53 16a303 303 0 0 0 157-17 236 236 0 0 0 54-33 252 252 0 0 0 46-54 243 243 0 0 0 26-66 301 301 0 0 0-3-105c-2-2-7-22-43-168-18-73-22-85-28-90l-1-2a61 61 0 0 0-17-17l-7-4-6-2c-3-3-23-5-31-3q-23 5-32 12c-6 6-25-1-25-9l-4-4-4-6-1-1-5-4-6-4-2-2c-4-4-20-9-31-9-13 0-38 8-42 13-1 2-9 5-12 5-4-1-12-8-12-11l-2-2-2-3a70 70 0 0 0-17-17c-3-3-27-11-36-11-7 0-29 6-32 9q-16 13-24 4c-5-5-6-9-18-61l-14-56c-8-34-12-45-15-48l-2-2-3-4-3-5-4-4-5-3-4-3-2-2q-5-4-15-6l-8-2zm0 23c-23 8-37 29-33 48a15684 15684 0 0 0 91 375l16 65c4 16-5 26-15 17l-3-1-4-4-5-4-5-4-5-4-7-6-7-6-7-6-8-6-5-5-6-5-7-6-8-6-4-4-6-4-3-3-5-3-2-1c-1-2-9-6-16-8q-14-4-29 2c-9 4-23 24-23 32l-1 5c-1 4 3 23 6 26l2 2c0 2 12 14 14 14l6 5 5 5 8 6 7 6 5 4 4 4 7 5q4 5 6 5l6 5q4 5 6 5l6 5q4 5 6 5l5 4 4 4 8 6 7 6 6 5q4 5 6 5l5 4 4 4 8 6 7 6 6 5q4 5 6 5l5 4 4 4 8 6 7 6 6 5q4 5 6 5l6 5 5 5 9 7q6 7 8 7l7 6 7 6 7 6 7 6 6 5q4 5 6 5l3 2 2 2 5 3 4 3 2 2 6 3 4 3a224 224 0 0 0 149 28 367 367 0 0 0 87-28l4-3 6-3 2-2 4-2 2-2 5-3 3-3a317 317 0 0 0 39-41l4-8 4-6 8-18 3-7 2-4 6-25a269 269 0 0 0-7-111l-48-191c-8-33-11-40-20-50l-7-6-3-2c-8-6-26-7-39-1q-32 17-25 51l9 39q5 20-9 21c-9 1-10-2-19-42l-21-78-2-2c0-3-11-12-18-15-12-6-31-5-39 1l-3 2c-3 0-16 17-19 26a59 59 0 0 0 2 25l1 5 1 5 1 5 1 3q-1 2 1 5l1 4 1 4 1 4 1 4 1 4 1 4 1 4 1 4 1 4 1 3 1 16c0 12-17 8-22-5l-2-7-1-2q1-2-1-4l-1-6q1-2-1-4v-4l-1-4-1-4-2-4-1-6q1-2-1-4v-4l-1-4-1-4-2-4-1-6q1-2-1-4v-4l-1-4-1-4-1-4-1-4-1-4-1-4-1-4-1-4-1-4-1-4-2-5-3-7-2-5-2-2c0-2-8-10-9-10l-3-2-11-4c-31-11-64 20-56 52l2 10 10 42c11 44 11 46 3 49-13 6-15 4-28-58l-65-258c-8-18-32-29-49-22"
            />
            <circle class="touch-dot" cx="400" cy="175" r="42" />
          </svg>
        </g>
      </svg>
    {:else}
      <span class="key">←</span><span class="key">→</span>
    {/if}
  </div>
  <p><span class="zh">{text.zh}</span><span class="en">{text.en}</span></p>
</div>
