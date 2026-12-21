<script lang="ts">
  import type { UiState } from '../bridge.svelte';
  import { LABELS } from '../labels';
  import Guide from './Guide.svelte';
  import Pair from './Pair.svelte';

  const { load, fraction }: { load: UiState['load']; fraction: number } = $props();

  const HINTS = {
    loading: LABELS.loading,
    ready: LABELS.start,
    failed: LABELS.loadFailed,
  } as const;
</script>

<div class="screen title">
  <h1>{LABELS.title.zh}</h1>
  <p class="sub">{LABELS.title.en}</p>
  <p class="hint"><Pair text={HINTS[load]} /></p>
  {#if load === 'loading'}
    <div class="loadbar" role="progressbar" aria-label="{LABELS.loading.zh} {LABELS.loading.en}">
      <b style:transform="scaleX({fraction})"></b>
    </div>
  {/if}
  {#if load === 'ready'}<Guide />{/if}
</div>
