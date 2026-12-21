<script lang="ts">
  import type { UiState } from '../bridge.svelte';
  import { FORTUNES } from '../fortunes';
  import { LABELS, drewMessage, type Text } from '../labels';
  import { needsFile, shareFortune } from '../share';
  import { renderShareImage } from '../shareImage';
  import { fortunePath } from '../shareLink';
  import FortuneCard from './FortuneCard.svelte';
  import Pair from './Pair.svelte';

  interface Props {
    view: Readonly<UiState>;
    onRetry: () => void;
  }

  const { view, onRetry }: Props = $props();

  // The PNG is drawn when the card appears, so the tap can hand it to the share sheet at once.
  let file: File | null = null;
  let prepared: Promise<File | null> = Promise.resolve(null);
  let note = $state<Text | null>(null);
  let noteTimer = 0;

  $effect(() => {
    const { tier, blessing, heading } = view;
    const url = location.origin + fortunePath(tier, blessing);
    file = null;
    // A picture that is saved carries no link (it is copied instead); one that is shared does.
    const printed = needsFile() ? undefined : url;
    prepared = renderShareImage({
      tier,
      label: FORTUNES[tier].label,
      blessing,
      heading,
      url: printed,
    }).then(
      (blob) => (file = new File([blob], 'tou-xiang.png', { type: 'image/png' })),
      () => null,
    );
    return () => clearTimeout(noteTimer);
  });

  // Keeps the tap away from the game, whose input listens on window.
  const keep = (e: Event) => e.stopPropagation();

  async function onShare(): Promise<void> {
    const url = location.origin + fortunePath(view.tier, view.blessing);
    const label = FORTUNES[view.tier].label;
    // Only a desktop waits for the drawing; a share sheet must be called inside the tap.
    const ready = file ?? (needsFile() ? await prepared : null);
    try {
      const outcome = await shareFortune({
        file: ready,
        text: drewMessage(label),
        url,
      });
      if (outcome === 'download') note = LABELS.saved;
      else if (outcome === 'download-copied') note = LABELS.savedLink;
      else return;
      clearTimeout(noteTimer);
      noteTimer = window.setTimeout(() => (note = null), 2500);
    } catch {
      // The share sheet failed for a reason the player cannot act on; the button stays.
    }
  }
</script>

<div class="screen result" class:arrived={view.arrived}>
  <FortuneCard tier={view.tier} blessing={view.blessing} title={view.heading} />
  <div class="actions">
    <button type="button" class="retry" onclick={onRetry}><Pair text={LABELS.retry} /></button>
    <button
      type="button"
      class="share"
      onclick={onShare}
      onpointerdown={keep}
      onpointerup={keep}
      onpointercancel={keep}
      onkeydown={keep}
    >
      <Pair text={LABELS.share} />
    </button>
  </div>
  <p class="note" role="status">
    {#if note}<Pair text={note} />{/if}
  </p>
  <a
    class="credits"
    href="/credits/"
    onpointerdown={keep}
    onpointerup={keep}
    onpointercancel={keep}
    onkeydown={keep}
  >
    <Pair text={LABELS.credits} />
  </a>
</div>
