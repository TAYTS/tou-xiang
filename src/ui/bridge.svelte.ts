// The one place the game and the Svelte screens meet. The game writes this small state, once a
// frame or when something changes, and the components only read it. It holds no sim objects.

/** Where the player is in a run; it decides which screen shows. */
export type UiPhase = 'title' | 'run' | 'ending' | 'shake' | 'result';

export interface UiState {
  phase: UiPhase;
  /** What the title's hint says. */
  load: 'loading' | 'ready' | 'failed';
  /** How full the title's loading bar is, 0..1. */
  loadFraction: number;
  paused: boolean;
  /** Joss sticks left. */
  sticks: number;
  /** Distance done, in thousandths of the route. */
  progress: number;
  /** The last stick is burning: the red edge pulses. */
  warning: boolean;
  /** The proverb on the banner; empty when there is none. */
  banner: string;
  /** Counts up with each banner, so a new one restarts the animation. */
  bannerSeq: number;
  /** The result card. */
  tier: 0 | 1 | 2 | 3;
  blessing: string;
  /** The line above the card; empty after a fall. */
  heading: string;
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
}

export function createBridge(): UiBridge {
  const state = $state<UiState>({
    phase: 'title',
    load: 'loading',
    loadFraction: 0,
    paused: false,
    sticks: 3,
    progress: 0,
    warning: false,
    banner: '',
    bannerSeq: 0,
    tier: 0,
    blessing: '',
    heading: '',
    arrived: false,
  });
  return { view: state, write: state, onRetry: () => {} };
}
