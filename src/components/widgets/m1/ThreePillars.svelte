<script lang="ts">
  /** M1.1: three pillars of scientific knowledge; choosing one shows its example. */
  const pillars = [
    { id: 'theory', name: 'Mathematical model', short: 'theory', x: 200, y: 34, example: 'Einstein’s field equations of general relativity: a theory written down before anything was measured.' },
    { id: 'experiment', name: 'Empirical model', short: 'experiment', x: 60, y: 226, example: 'LIGO detecting gravitational waves: the experiment that observed what the theory predicted.' },
    { id: 'simulation', name: 'Computational model', short: 'simulation', x: 340, y: 226, example: 'A simulated merger of two black holes: the computation that turned the theory into a waveform to look for.' },
  ];
  let active = $state('theory');
  const cur = $derived(pillars.find((p) => p.id === active)!);
</script>

<figure data-widget class="not-prose my-6 rounded-xl border border-border bg-surface p-3 font-sans sm:p-4">
  <p class="mb-2 text-sm font-semibold">Three pillars of scientific knowledge</p>
  <div class="grid items-center gap-4 sm:grid-cols-[minmax(0,22rem)_1fr]">
    <svg viewBox="0 0 400 260" class="w-full" role="group" aria-label="Triangle of the three pillars">
      <polygon points="200,34 60,226 340,226" fill="none" stroke="var(--border)" stroke-width="2" />
      {#each pillars as p (p.id)}
        <g
          role="button"
          tabindex="0"
          aria-pressed={active === p.id}
          aria-label={`${p.short} (${p.name}): show example`}
          class="cursor-pointer outline-none"
          onclick={() => (active = p.id)}
          onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), (active = p.id))}
        >
          <circle cx={p.x} cy={p.y} r="26" fill={active === p.id ? 'var(--c-est)' : 'var(--surface)'} stroke="var(--c-est)" stroke-width="2.5" />
          <text x={p.x} y={p.y + (p.y < 100 ? -36 : 46)} text-anchor="middle" class="fill-[var(--text)] text-[15px] font-semibold">{p.short}</text>
        </g>
      {/each}
    </svg>
    <div aria-live="polite">
      <p class="text-sm font-semibold">{cur.name}</p>
      <p class="mt-1 text-sm">{cur.example}</p>
      <p class="mt-3 text-xs text-muted">Select a corner of the triangle.</p>
    </div>
  </div>
</figure>
