<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { KIDNEY } from '../../../lib/data/m7';

  /** M7.4: Simpson's paradox with the kidney-stone data. Stratifying by stone size reverses the comparison. */
  let view = $state<'all' | 'split'>('all');
  const rate = (s: readonly [number, number]) => s[0] / s[1];
  const total = (t: 'A' | 'B'): [number, number] => [KIDNEY[t].small[0] + KIDNEY[t].large[0], KIDNEY[t].small[1] + KIDNEY[t].large[1]];
  const groups = $derived(
    view === 'all'
      ? [{ name: 'all patients', A: total('A'), B: total('B') }]
      : [
          { name: 'small stones', A: KIDNEY.A.small, B: KIDNEY.B.small },
          { name: 'large stones', A: KIDNEY.A.large, B: KIDNEY.B.large },
        ],
  );
</script>

<Widget title="Simpson's paradox: a confounder reverses the comparison" onreset={() => (view = 'all')}>
  <div class="mx-auto max-w-xl text-sm">
    {#each groups as grp (grp.name)}
      <p class="mt-3 mb-1 font-medium">{grp.name}</p>
      {#each [['A', grp.A], ['B', grp.B]] as const as [t, s] (t)}
        {@const win = rate(s) > rate(t === 'A' ? grp.B : grp.A)}
        <div class="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 sm:flex-nowrap">
          <span class="shrink-0 text-xs sm:w-24 sm:text-right">treatment {t}</span>
          <div class="relative order-last h-5 basis-full rounded sm:order-none sm:flex-1 bg-surface-2">
            <div class={`h-5 rounded ${t === 'A' ? 'bg-[var(--c-est)]' : 'border border-dashed border-[var(--text-muted)] bg-[var(--surface)]'}`} style={`width: ${100 * rate(s)}%`}></div>
          </div>
          <span class="shrink-0 font-mono text-xs sm:w-44">{s[0]}/{s[1]} = {rate(s).toFixed(2)}{win ? ' ◀ better' : ''}</span>
        </div>
      {/each}
    {/each}
  </div>
  {#snippet controls()}
    <Segmented label="Patients" bind:value={view} options={[{ value: 'all', label: 'all patients' }, { value: 'split', label: 'split by stone size' }]} />
  {/snippet}
  {#snippet caption()}
    Overall, treatment B succeeds more often; within each stone size, A does. Stone size drives both the choice of treatment (A was given mostly for large stones) and the
    chance of success (large stones are harder). Comparing all patients mixes the treatment effect with that confounding.
  {/snippet}
</Widget>
