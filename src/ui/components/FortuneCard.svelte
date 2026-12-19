<script lang="ts">
  // The fortune: a line above, then the card with its tier and blessing. It takes plain props, so
  // it needs no game state.
  import { FORTUNES } from '../fortunes';

  interface Props {
    tier: 0 | 1 | 2 | 3;
    /** The blessing line; empty for a fall. */
    blessing: string;
    /** The line above the card; empty to leave it out. */
    title: string;
  }

  const { tier, blessing, title }: Props = $props();
</script>

{#if title}<h2>{title}</h2>{/if}
<div class="card">
  <p class="tier">{FORTUNES[tier].label}</p>
  {#if blessing}<p class="blessing">{blessing}</p>{/if}
</div>
