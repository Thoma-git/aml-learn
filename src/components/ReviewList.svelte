<script lang="ts">
  import { onMount } from 'svelte';
  import { marks, setMark } from '../lib/stores';
  import { QUESTION_KINDS, type QuestionKind } from '../lib/questions';

  interface Item {
    key: string;
    unit: string;
    track: string;
    kind: QuestionKind;
    text: string;
    url: string;
  }
  let { items, tracks }: { items: Item[]; tracks: { id: string; title: string }[] } = $props();

  /** the marks live in the browser, so the list appears once the page has loaded */
  let ready = $state(false);
  onMount(() => (ready = true));
  let withGot = $state(false);
  /** random order of all keys; null = grouped by part of the roadmap */
  let order = $state<string[] | null>(null);

  const shown = $derived(items.filter((i) => $marks[i.key] === 'review' || (withGot && $marks[i.key] === 'got')));
  const got = $derived(items.filter((i) => $marks[i.key] === 'got').length);
  const groups = $derived(
    order
      ? [{ id: 'shuffled', title: '', items: order.flatMap((k) => shown.filter((i) => i.key === k)) }]
      : tracks.map((t) => ({ ...t, items: shown.filter((i) => i.track === t.id) })).filter((g) => g.items.length),
  );

  function shuffle() {
    const keys = items.map((i) => i.key);
    for (let i = keys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j]!, keys[i]!];
    }
    order = keys;
  }
  const btn = 'rounded-md border border-border px-3 py-1.5 text-sm hover:border-link';
</script>

{#if ready}
  <div class="flex flex-wrap items-center gap-3">
    {#if shown.length > 1}
      <button type="button" class={btn} onclick={shuffle}>Shuffle</button>
      {#if order}<button type="button" class={btn} onclick={() => (order = null)}>Group by topic</button>{/if}
    {/if}
    {#if got}
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={withGot} /> Also show the {got} marked “got it”</label>
    {/if}
  </div>
  {#if !shown.length}
    <p class="mt-4 text-muted">Nothing to review. Open the answer to any question in a unit and choose “Review again” to put it here.</p>
  {/if}
  {#each groups as g (g.id)}
    <section class="mt-6">
      {#if g.title}<h2 class="mb-2 text-lg font-semibold">{g.title}</h2>{/if}
      <ul class="divide-y divide-border rounded-lg border border-border">
        {#each g.items as i (i.key)}
          {@const mark = $marks[i.key]}
          <li class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <a href={i.url} class="min-w-0 flex-1 basis-72 text-text no-underline hover:underline">
              <span class="font-mono text-sm text-muted">{i.unit}</span>
              {i.text}
              <span class="ml-1 text-xs text-muted">{QUESTION_KINDS[i.kind]}</span>
            </a>
            <button type="button" class={btn} onclick={() => setMark(i.key, mark === 'got' ? 'review' : 'got')}>
              {mark === 'got' ? '↻ Review again' : '✓ Got it'}<span class="sr-only">: {i.text}</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
{/if}
