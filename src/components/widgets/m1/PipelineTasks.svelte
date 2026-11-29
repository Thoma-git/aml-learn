<script lang="ts">
  /** M1.6: the four tasks of pattern recognition, with the feedback loop; each box opens its explanation. */
  const tasks = [
    {
      id: 'rep',
      stage: '1',
      name: 'Representation',
      text: 'Encode the objects as numbers. The wrong representation induces an inappropriate similarity measure, and nothing later can repair that.',
    },
    {
      id: 'struct',
      stage: '3',
      name: 'Structure definition',
      text: 'Say statistically what counts as good or poor structure – a cost or risk. Without this definition the search has no target.',
    },
    {
      id: 'approx',
      stage: '4',
      name: 'Approximation',
      text: 'Search efficiently for the preferred structures, e.g. by multiscale optimisation or stochastic approximation.',
    },
    {
      id: 'valid',
      stage: '5',
      name: 'Validation',
      text: 'Are the structures really in the data, or explained by fluctuations? Without validation any strategy is arbitrary. If validation fails, go back.',
    },
  ];
  let open = $state('struct');
  const current = $derived(tasks.find((t) => t.id === open)!);
</script>

<figure data-widget class="not-prose my-6 rounded-xl border border-border bg-surface p-3 font-sans sm:p-4">
  <p class="mb-3 text-sm font-semibold">The four tasks of the learning problem</p>
  <div class="relative">
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist" aria-label="Tasks">
      {#each tasks as t, i (t.id)}
        <button
          type="button"
          role="tab"
          aria-selected={open === t.id}
          aria-controls="pipeline-task-panel"
          onclick={() => (open = t.id)}
          class={`stage-${t.stage} stage-line relative rounded-lg border-2 px-3 py-3 text-left text-sm ${open === t.id ? 'stage-bg font-semibold' : 'bg-bg'}`}
        >
          <span class="stage-fg block text-xs">{i + 1}</span>
          {t.name}
          {#if i < tasks.length - 1}<span aria-hidden="true" class="absolute top-1/2 -right-2 hidden -translate-y-1/2 text-muted sm:block">→</span>{/if}
        </button>
      {/each}
    </div>
    <svg aria-hidden="true" viewBox="0 0 400 16" preserveAspectRatio="none" class="mt-1 hidden h-4 w-full text-muted sm:block">
      <path d="M 350 2 C 350 14, 50 14, 50 2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" />
    </svg>
    <p class="hidden text-center text-xs text-muted sm:block">feedback: validation sends you back to an earlier task</p>
  </div>
  <div id="pipeline-task-panel" role="tabpanel" class="mt-3 rounded-lg bg-bg px-4 py-3 text-sm" aria-live="polite">
    <span class="font-semibold">{current.name}.</span>
    {current.text}
  </div>
</figure>
