<script lang="ts">
  import { depth, type Depth } from '../../lib/stores';

  const options: { value: Depth; label: string; hint: string }[] = [
    { value: 'intuition', label: 'Intuition', hint: 'big picture and intuition' },
    { value: 'standard', label: 'Standard', hint: 'adds the formal statements' },
    { value: 'everything', label: 'Everything', hint: 'opens derivations and worked examples too' },
  ];

  function choose(v: Depth) {
    depth.set(v);
    document.documentElement.dataset.depth = v;
    document.dispatchEvent(new CustomEvent('aml:depth', { detail: v }));
  }
</script>

<div role="radiogroup" aria-label="How deep to open this page" class="inline-flex rounded-md border border-border p-0.5 text-sm">
  {#each options as o (o.value)}
    <button
      type="button"
      role="radio"
      aria-checked={$depth === o.value}
      title={o.hint}
      onclick={() => choose(o.value)}
      class={`rounded px-2.5 py-1 ${$depth === o.value ? 'bg-surface-2 font-semibold text-text' : 'text-muted hover:text-text'}`}
    >
      {o.label}
    </button>
  {/each}
</div>
