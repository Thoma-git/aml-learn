<script lang="ts">
  import type { Snippet } from 'svelte';

  /** Frame for every interactive figure: title, figure, controls, caption, reset. */
  interface Props {
    title: string;
    children: Snippet;
    controls?: Snippet;
    caption?: Snippet;
    onreset?: () => void;
    /** set both to let "Try it in the figure" questions follow what the learner does */
    name?: string;
    state?: Record<string, unknown>;
  }
  let { title, children, controls, caption, onreset, name, state: shown }: Props = $props();

  $effect(() => {
    if (name) document.dispatchEvent(new CustomEvent('aml:figure', { detail: { name, state: $state.snapshot(shown) } }));
  });
</script>

<figure data-widget id={name ? `fig-${name}` : undefined} class="scroll-mt-28 not-prose my-6 rounded-xl border border-border bg-surface p-3 font-sans sm:p-4">
  <div class="mb-2 flex items-start justify-between gap-3">
    <p class="text-sm font-semibold">{title}</p>
    {#if onreset}
      <button type="button" onclick={onreset} class="rounded border border-border px-2 py-0.5 text-xs text-muted hover:text-text">Reset</button>
    {/if}
  </div>
  {@render children()}
  {#if controls}
    <div class="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">{@render controls()}</div>
  {/if}
  {#if caption}
    <figcaption class="mt-3 text-sm text-muted">{@render caption()}</figcaption>
  {/if}
</figure>
