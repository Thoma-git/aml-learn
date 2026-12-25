<script lang="ts">
  import { progress } from '../../lib/stores';
  import { stateText, unitState, type Role } from '../../lib/progress';

  interface Ref {
    id: string;
    title: string;
    url: string;
    /** M0 refreshers never block */
    blocking?: boolean;
  }
  interface Props {
    id: string;
    role: Role;
    prereqs: Ref[];
    leadsTo: Ref[];
  }
  let { id, role, prereqs, leadsTo }: Props = $props();

  const blocking = $derived(prereqs.filter((p) => p.blocking));
  const refreshers = $derived(prereqs.filter((p) => !p.blocking));
  const understood = $derived(new Set($progress.understood));
  const visited = $derived(new Set($progress.visited));
  const state = $derived(unitState({ id, blocking: blocking.map((p) => p.id) }, understood));

  const status = (id: string) => (understood.has(id) ? 'understood' : visited.has(id) ? 'visited' : 'new');
  const mark = { understood: '✓', visited: '•', new: '○' } as const;
  const label = { understood: 'marked understood', visited: 'visited', new: 'not visited yet' } as const;
</script>

<section aria-label="How this unit connects" class="space-y-2 text-sm">
  <div class="flex flex-wrap items-center gap-2">
    {#if role === 'story'}
      <span class="rounded-full border border-border px-2.5 py-0.5 text-muted">Opening story – nothing to tick off</span>
    {:else}
      <span
        class={`rounded-full border px-2.5 py-0.5 font-medium ${
          state.kind === 'done' ? 'border-c-truth text-c-truth' : state.kind === 'ready' ? 'border-link text-link' : 'border-dashed border-border text-muted'
        }`}>{state.kind === 'done' ? '✓ ' : ''}{stateText(state)}</span
      >
      {#if role === 'optional'}<span class="text-muted">Optional side trip</span>{/if}
    {/if}
    {#if blocking.length}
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
