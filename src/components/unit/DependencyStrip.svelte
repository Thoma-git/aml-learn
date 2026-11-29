<script lang="ts">
  import { progress } from '../../lib/stores';

  interface Ref {
    id: string;
    title: string;
    url: string;
    /** M0 refreshers never block */
    blocking?: boolean;
  }
  interface Props {
    prereqs: Ref[];
    leadsTo: Ref[];
  }
  let { prereqs, leadsTo }: Props = $props();

  const blocking = $derived(prereqs.filter((p) => p.blocking));
  const refreshers = $derived(prereqs.filter((p) => !p.blocking));
  const understood = $derived(new Set($progress.understood));
  const visited = $derived(new Set($progress.visited));
  const ready = $derived(blocking.every((p) => understood.has(p.id)));

  const status = (id: string) => (understood.has(id) ? 'understood' : visited.has(id) ? 'visited' : 'new');
  const mark = { understood: '✓', visited: '•', new: '○' } as const;
  const label = { understood: 'marked understood', visited: 'visited', new: 'not visited yet' } as const;
</script>

<section aria-label="How this unit connects" class="space-y-2 text-sm">
  <div class="flex flex-wrap items-center gap-2">
    {#if blocking.length === 0}
      <span class="rounded-full border border-c-truth px-2.5 py-0.5 font-medium text-c-truth">Needs nothing – start here</span>
    {:else}
      <span class="font-medium">Builds on</span>
      {#each blocking as p (p.id)}
        <a
          href={p.url}
          class="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 text-text no-underline hover:border-link"
          title={`${p.title} – ${label[status(p.id)]}`}
        >
          <span aria-hidden="true" class:text-c-truth={status(p.id) === 'understood'}>{mark[status(p.id)]}</span>
          <span>{p.id}</span>
          <span class="sr-only">{p.title}, {label[status(p.id)]}</span>
        </a>
      {/each}
      {#if ready}<span class="text-c-truth">– you have marked all of them understood</span>{/if}
    {/if}
    {#if refreshers.length}
      <span class="text-muted">· refreshers:</span>
      {#each refreshers as p (p.id)}
        <a href={p.url} class="text-muted" title={p.title}>{p.id}</a>
      {/each}
    {/if}
  </div>
  {#if leadsTo.length}
    <div class="flex flex-wrap items-center gap-2 text-muted">
      <span>Leads to</span>
      {#each leadsTo as p (p.id)}
        <a href={p.url} class="text-muted" title={p.title}>{p.id}</a>
      {/each}
    </div>
  {/if}
</section>
