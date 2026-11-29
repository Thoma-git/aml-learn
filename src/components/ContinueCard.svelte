<script lang="ts">
  import { progress } from '../lib/stores';

  let { titles, urls }: { titles: Record<string, string>; urls: Record<string, string> } = $props();
  const last = $derived($progress.last && titles[$progress.last] ? $progress.last : null);
  const done = $derived($progress.understood.length);
</script>

{#if last}
  <a href={urls[last]} class="block rounded-lg border border-border bg-surface px-4 py-3 no-underline hover:border-link">
    <span class="block text-xs text-muted">Continue where you left off</span>
    <span class="text-text">{last} {titles[last]}</span>
    <span class="mt-1 block text-xs text-muted">{done} unit{done === 1 ? '' : 's'} marked as understood on this device</span>
  </a>
{/if}
