<script lang="ts">
  import type { UiState } from '../bridge.svelte';
  import { LABELS } from '../labels';
  import FortuneCard from './FortuneCard.svelte';
  import Pair from './Pair.svelte';

  interface Props {
    view: Readonly<UiState>;
    onRetry: () => void;
  }

  const { view, onRetry }: Props = $props();
</script>

<div class="screen result" class:arrived={view.arrived}>
  <FortuneCard tier={view.tier} blessing={view.blessing} title={view.heading} />
  <button type="button" class="retry" onclick={onRetry}><Pair text={LABELS.retry} /></button>
</div>
