<script lang="ts">
  // Every screen over the canvas. It reads the bridge and never writes to it.
  import type { UiState } from '../bridge.svelte';
  import { LABELS } from '../labels';
  import Banner from './Banner.svelte';
  import MuteButton from './MuteButton.svelte';
  import Hud from './Hud.svelte';
  import Pair from './Pair.svelte';
  import Qian from './Qian.svelte';
  import Result from './Result.svelte';
  import Title from './Title.svelte';

  interface Props {
    view: Readonly<UiState>;
    onRetry: () => void;
    onToggleMute: () => void;
  }

  const { view, onRetry, onToggleMute }: Props = $props();
</script>

<div id="ui" class:is-paused={view.paused}>
  {#if view.warning}<div class="warning"></div>{/if}
  {#if view.phase === 'run'}<Hud sticks={view.sticks} progress={view.progress} />{/if}
  {#if view.banner}
    {#key view.bannerSeq}<Banner text={view.banner} />{/key}
  {/if}
  {#if view.phase === 'title'}<Title load={view.load} fraction={view.loadFraction} />{/if}
  {#if view.phase === 'ending' || view.phase === 'shake'}
    <div class="skip"><Pair text={LABELS.skip} /></div>
  {/if}
  {#if view.phase === 'shake'}<Qian />{/if}
  {#if view.phase === 'result'}<Result {view} {onRetry} />{/if}
  {#if view.paused}<div class="screen paused"><p><Pair text={LABELS.resume} /></p></div>{/if}
  <MuteButton muted={view.muted} onToggle={onToggleMute} />
</div>
