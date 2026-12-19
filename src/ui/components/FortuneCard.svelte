<script lang="ts">
  // The fortune: a line above, then the card with its tier and blessing. It takes plain props, so
  // it needs no game state.
  import type { Text } from '../labels';
  import { FORTUNES } from '../fortunes';
  import Pair from './Pair.svelte';

  interface Props {
    tier: 0 | 1 | 2 | 3;
    /** The blessing line; null for a fall. */
    blessing: Text | null;
    /** The line above the card; null to leave it out. */
    title: Text | null;
  }

  const { tier, blessing, title }: Props = $props();
</script>

{#if title}<h2><Pair text={title} /></h2>{/if}
<div class="card">
  <p class="tier"><Pair text={FORTUNES[tier].label} /></p>
  {#if blessing}<p class="blessing"><Pair text={blessing} /></p>{/if}
</div>
