<script lang="ts">
  import { marks, progress } from '../lib/stores';
  import { suggestNext, type PathUnit } from '../lib/progress';

  /** Home page: where the learner left off, and one suggestion. */
  interface Props {
    path: (PathUnit & { title: string; url: string })[];
    /** units outside the path (refreshers), for "continue" */
    others: { id: string; title: string; url: string }[];
    reviewUrl: string;
  }
  let { path, others, reviewUrl }: Props = $props();
  const last = $derived([...path, ...others].find((u) => u.id === $progress.last));
  const nextId = $derived(suggestNext(path, new Set($progress.understood), $progress.last));
  const next = $derived(path.find((u) => u.id === nextId));
  const toReview = $derived(Object.values($marks).filter((m) => m === 'review').length);
  const card = 'block rounded-lg border bg-surface px-4 py-3 no-underline hover:border-link';
</script>

<div class="grid gap-3 sm:grid-cols-2">
  {#if last}
    <a href={last.url} class={`${card} border-border`}>
      <span class="block text-xs text-muted">Continue where you left off</span>
      <span class="text-text">{last.id} {last.title}</span>
    </a>
  {/if}
  {#if next}
    <a href={next.url} class={`${card} border-link`}>
      <span class="block text-xs text-muted">{last ? 'Suggested next' : 'Start here'}</span>
      <span class="font-medium text-text">{next.id} {next.title}</span>
    </a>
  {/if}
</div>
{#if toReview}
  <p class="mt-3 text-sm"><a href={reviewUrl}>{toReview} question{toReview === 1 ? '' : 's'} to review</a></p>
{/if}
