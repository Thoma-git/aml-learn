<script lang="ts" generics="T extends string | number">
  interface Props {
    label: string;
    value: T;
    options: { value: T; label: string }[];
  }
  let { label, value = $bindable(), options }: Props = $props();
</script>

<div role="radiogroup" aria-label={label} class="inline-flex flex-wrap rounded-md border border-border p-0.5 text-sm">
  {#each options as o (o.value)}
    <button
      type="button"
      role="radio"
      aria-checked={value === o.value}
      onclick={() => (value = o.value)}
      class={`rounded px-2.5 py-1 ${value === o.value ? 'bg-surface-2 font-semibold text-text' : 'text-muted hover:text-text'}`}
    >
      {o.label}
    </button>
  {/each}
</div>
