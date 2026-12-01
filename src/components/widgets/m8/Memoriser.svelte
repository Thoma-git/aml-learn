<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { rng } from '../../../lib/math/rng';

  /**
   * M8.5: nature answers your n. D is uniform on 2n cells; the sample shows n draws. With the class of all subsets
   * the labels of unseen cells are unconstrained and the learner can only guess; with thresholds the same revealed
   * cells pin down almost every label.
   */
  let n = $state(12);
  let cls = $state<'all' | 'threshold'>('all');
  let seed = $state(1);
  const N = $derived(Math.round(n));
  function board(m: number, s: number, c: 'all' | 'threshold') {
    const r = rng(s);
    const cells = 2 * m;
    const k = Math.floor(r.uniform() * (cells + 1));
    const label = Array.from({ length: cells }, (_, i) => (c === 'all' ? r.uniform() < 0.5 : i >= k));
    const seen = new Set<number>();
    for (let i = 0; i < m; i++) seen.add(Math.floor(r.uniform() * cells));
    let guess: boolean[];
    if (c === 'all') {
      guess = label.map((l, i) => (seen.has(i) ? l : r.uniform() < 0.5));
    } else {
      // a consistent threshold: halfway between the largest seen 0 and the smallest seen 1
      const zeros = [...seen].filter((i) => !label[i]);
      const ones = [...seen].filter((i) => label[i]);
      const lo = zeros.length ? Math.max(...zeros) + 1 : 0;
      const hi = ones.length ? Math.min(...ones) : cells;
      const t = Math.round((lo + hi) / 2);
      guess = label.map((_, i) => i >= t);
    }
    const err = guess.filter((g, i) => g !== label[i]).length / cells;
    return { label, seen, guess, err };
  }
  const B = $derived(board(N, 100 * seed + N, cls));
  const avg = $derived.by(() => {
    let s = 0;
    for (let t = 0; t < 300; t++) s += board(N, 7919 * t + N, cls).err;
    return s / 300;
  });
</script>

<Widget
  title="Nature answers your n: memorising cannot generalise"
  onreset={() => {
    n = 12;
    cls = 'all';
    seed = 1;
  }}
>
  <div class="text-sm">
    <p class="mb-2">D is uniform on {2 * N} cells; the sample is {N} draws. Top row: the hidden labels (shown here for you, not for the learner). Bottom row: the learner's prediction.</p>
    <div class="overflow-x-auto pb-2" tabindex="0" role="region" aria-label={`Board of ${2 * N} cells; ${B.seen.size} seen; prediction error ${(100 * B.err).toFixed(0)} percent`}>
      {#each [0, 1] as row (row)}
        <div class="mb-1 flex gap-0.5">
          {#each B.label as l, i (i)}
            {@const v = row === 0 ? l : B.guess[i]}
            {@const seen = B.seen.has(i)}
            {@const wrong = row === 1 && B.guess[i] !== l}
            <span
              class={`flex h-7 w-5 shrink-0 items-center justify-center rounded-sm border font-mono text-[11px] ${seen ? 'border-[var(--text)]' : 'border-dashed border-border'} ${wrong ? 'outline-2 outline-[var(--c-post)]' : ''} ${v ? 'bg-[var(--c-est)] text-white' : 'bg-surface'}`}
              >{row === 1 && !seen && cls === 'all' ? '?' : v ? '1' : '0'}</span
            >
          {/each}
        </div>
      {/each}
    </div>
    <p class="text-xs text-muted">Solid border: a cell the sample revealed. Dashed: unseen. Vermilion outline: a wrong prediction. "?" marks a pure guess.</p>
  </div>
  {#snippet controls()}
    <Segmented label="Concept class" bind:value={cls} options={[{ value: 'all', label: 'all subsets' }, { value: 'threshold', label: 'thresholds' }]} />
    <Slider label="sample size n" bind:value={n} min={4} max={40} step={1} format={(v) => String(Math.round(v))} />
    <button type="button" onclick={() => seed++} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">New labels and sample</button>
  {/snippet}
  {#snippet caption()}
    This board: error <span class="font-mono">{(100 * B.err).toFixed(0)} %</span>; averaged over 300 boards: <span class="font-mono font-semibold">{(100 * avg).toFixed(1)} %</span>.
    {#if cls === 'all'}
      Increase n and nature doubles the board: about 61 % of cells stay unseen and half of those are guessed wrong, so the error stays near 30 %, above the 1/4 of the proof
      sketch, for every n.
    {:else}
      A threshold has one free parameter, so a few revealed cells fix it almost everywhere; the error falls as n grows.
    {/if}
  {/snippet}
</Widget>
