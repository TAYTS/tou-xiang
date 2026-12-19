<script lang="ts">
  import type { Text } from '../labels';

  const { text }: { text: Text } = $props();
  // One block per clause, so a long line wraps at its comma.
  const clauses = $derived(text.zh.split(/(?<=，)/));
  // The animation ends with the banner invisible; it is then taken out.
  let gone = $state(false);
</script>

{#if !gone}
  <div class="banner" role="status" onanimationend={() => (gone = true)}>
    <div class="zh">
      {#each clauses as clause, i (i)}<span>{clause}</span>{/each}
    </div>
    <div class="en">{text.en}</div>
  </div>
{/if}
