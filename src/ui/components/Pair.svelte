<script lang="ts">
  // One line of text: the Chinese, and the English smaller beneath it. index.html repeats this
  // markup for the static title.
  import type { Text } from '../labels';

  const { text }: { text: Text } = $props();
</script>

<span class="zh">{text.zh}</span><span class="en">{text.en}</span>
