<script lang="ts">
  import { MUTE_LABELS } from '../labels';

  interface Props {
    muted: boolean;
    onToggle: () => void;
  }

  const { muted, onToggle }: Props = $props();

  // The label says what a press does. Taps and keys stay off the game, whose input listens on
  // window; only the M key goes on to it (it toggles the same thing), so it works on the focus too.
  const keep = (e: Event) => e.stopPropagation();
  const keepKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
  };
  const label = $derived(muted ? MUTE_LABELS.unmute : MUTE_LABELS.mute);
</script>

<button
  type="button"
  class="mute"
  aria-label="{label.zh} {label.en}"
  onclick={onToggle}
  onpointerdown={keep}
  onpointerup={keep}
  onpointercancel={keep}
  onkeydown={keepKey}
>
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path class="cone" d="M4 9v6h4l5 4V5L8 9z" />
    {#if muted}
      <path class="wave" d="M16 9l5 6M21 9l-5 6" />
    {:else}
      <path class="wave" d="M16 9.5a4 4 0 010 5M18.5 7a7.5 7.5 0 010 10" />
    {/if}
  </svg>
</button>
