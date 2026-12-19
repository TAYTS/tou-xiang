<script lang="ts">
  import type { UiState } from '../bridge.svelte';

  const { load, fraction }: { load: UiState['load']; fraction: number } = $props();

  const HINTS = {
    loading: '加载中… · Loading…',
    ready: '点击开始 · Tap to start',
    failed: '加载失败，点击重试 · Tap to retry',
  } as const;
</script>

<div class="screen title">
  <h1>头香</h1>
  <p class="sub">TOU XIANG</p>
  <p class="hint">{HINTS[load]}</p>
  {#if load === 'loading'}
    <div class="loadbar" role="progressbar" aria-label="加载 Loading">
      <b style:transform="scaleX({fraction})"></b>
    </div>
  {/if}
</div>
