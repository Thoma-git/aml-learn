<script lang="ts">
  import { marks, progress, resetUnits, restoreUnits, touchedUnits, type Removed } from '../lib/stores';

  /** Clears "visited", "understood" and question marks for some units (or all of them), with undo. */
  interface Props {
    /** units to reset; everything when omitted */
    ids?: string[];
    label: string;
    /** ask before resetting (more than one unit) */
    confirm?: boolean;
  }
  let { ids, label, confirm = false }: Props = $props();

  let asking = $state(false);
  let removed = $state<Removed | null>(null);
  const affected = $derived.by(() => {
    const seen = touchedUnits($progress, $marks);
    return ids ? ids.filter((id) => seen.has(id)).length : seen.size;
  });
  const units = (n: number) => `${n} unit${n === 1 ? '' : 's'}`;

  function reset() {
    removed = resetUnits(ids);
    asking = false;
  }
  function undo() {
    if (removed) restoreUnits(removed);
    removed = null;
  }
  const btn = 'rounded-md border border-border px-2.5 py-1 text-text hover:border-link';
</script>

<div class="flex min-h-8 flex-wrap items-center gap-2 text-sm text-muted" role="status">
  {#if removed}
    <span>Progress reset.</span>
    <button type="button" class={btn} onclick={undo}>Undo</button>
  {:else if asking}
    <span>Clear your progress for {units(affected)}?</span>
    <button type="button" class={btn} onclick={reset}>Yes, reset</button>
    <button type="button" class={btn} onclick={() => (asking = false)}>Cancel</button>
  {:else if affected > 0}
    <button type="button" class="underline hover:text-text" onclick={() => (confirm ? (asking = true) : reset())}>{label}</button>
  {/if}
</div>
