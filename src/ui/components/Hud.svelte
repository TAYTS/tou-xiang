<script lang="ts">
  const { sticks, progress }: { sticks: number; progress: number } = $props();
  const SLOTS = [0, 1, 2];
</script>

<div class="hud">
  <div class="sticks" role="img" aria-label="香 {sticks}">
    {#each SLOTS as slot (slot)}<i class:lost={slot >= sticks}></i>{/each}
  </div>
  <div class="progress"><b style:transform="scaleX({progress / 1000})"></b></div>
</div>
