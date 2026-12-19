<script lang="ts">
  const { text }: { text: string } = $props();
  // One block per clause, so a long line wraps at its comma.
  const clauses = $derived(text.split(/(?<=，)/));
  // The animation ends with the banner invisible; it is then taken out.
  let gone = $state(false);
</script>

{#if !gone}
  <div class="banner" role="status" onanimationend={() => (gone = true)}>
    {#each clauses as clause, i (i)}<span>{clause}</span>{/each}
  </div>
{/if}
