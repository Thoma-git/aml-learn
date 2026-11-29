<script lang="ts">
  import { onMount } from 'svelte';
  import { progress, markVisited, setUnderstood } from '../../lib/stores';

  let { id }: { id: string } = $props();
  const done = $derived($progress.understood.includes(id));

  onMount(() => markVisited(id));
</script>

<button
  type="button"
  aria-pressed={done}
  onclick={() => setUnderstood(id, !done)}
  class={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
    done ? 'border-c-truth bg-c-truth/10 text-c-truth' : 'border-border text-text hover:border-link'
  }`}
>
  <span aria-hidden="true">{done ? '✓' : '○'}</span>
  {done ? 'Marked as understood' : 'I understand this'}
</button>
