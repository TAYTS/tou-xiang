// The one place the game and the Svelte screens meet. The game writes this small state, once a
// frame or when something changes, and the components only read it. It holds no sim objects.

import type { Text } from './labels';

/** Where the player is in a run; it decides which screen shows. */
export type UiPhase = 'title' | 'run' | 'ending' | 'shake' | 'result';

export interface UiState {
  phase: UiPhase;
  /** What the title's hint says. */
  load: 'loading' | 'ready' | 'failed';
  /** How full the title's loading bar is, 0..1. */
  loadFraction: number;
  paused: boolean;
  /** Sound is muted. */
  muted: boolean;
  /** Joss sticks left. */
  sticks: number;
  /** Distance done, in thousandths of the route. */
  progress: number;
  /** The last stick is burning: the red edge pulses. */
  warning: boolean;
  /** The proverb on the banner; null when there is none. */
  banner: Text | null;
  /** Counts up with each banner, so a new one restarts the animation. */
  bannerSeq: number;
  /** The result card. */
  tier: 0 | 1 | 2 | 3;
  /** The blessing line; null after a fall. */
  blessing: Text | null;
  /** The line above the card; null after a fall. */
  heading: Text | null;
  /** The card drops in after an arrival, not after a fall. */
  arrived: boolean;
}

export interface UiBridge {
  /** For the components: the same object, as read-only. */
  readonly view: Readonly<UiState>;
  /** For the game. */
  readonly write: UiState;
  /** What the retry button does. The game sets it; it is not state. */
  onRetry: () => void;
  /** What the mute button does. The game sets it; it is not state. */
  onToggleMute: () => void;
}

export function createBridge(): UiBridge {
  const state = $state<UiState>({
    phase: 'title',
    load: 'loading',
    loadFraction: 0,
    paused: false,
    muted: false,
    sticks: 3,
    progress: 0,
    warning: false,
    banner: null,
    bannerSeq: 0,
    tier: 0,
    blessing: null,
    heading: null,
    arrived: false,
  });
  return { view: state, write: state, onRetry: () => {}, onToggleMute: () => {} };
}
