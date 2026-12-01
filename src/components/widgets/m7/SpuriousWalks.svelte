<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { diffs, mostCorrelated, randomWalks } from '../../../lib/math/mmd';
  import { rng } from '../../../lib/math/rng';

  /**
   * M7.1: a spurious-correlation generator. N independent random walks over ten "years"; the most correlated pair is
   * plotted (standardised). Among many unrelated trending series some pair always correlates strongly; their
   * year-to-year changes do not.
   */
  const LEN = 10;
  const YEARS = Array.from({ length: LEN }, (_, i) => 2000 + i);
  const years = $derived(what === 'levels' ? YEARS : YEARS.slice(1));
  let n = $state(50);
  let seed = $state(1);
  let what = $state<'levels' | 'changes'>('levels');
  const walks = $derived(randomWalks(n, LEN, rng(31 * seed + 7)));
  const series = $derived(what === 'levels' ? walks : walks.map(diffs));
  const best = $derived(mostCorrelated(series));
  const shareOf = (all: number[]) => all.filter((r) => Math.abs(r) > 0.8).length / all.length;
  const shareLevels = $derived(shareOf(mostCorrelated(walks).all));
  const shareChanges = $derived(shareOf(mostCorrelated(walks.map(diffs)).all));
  const z = (v: number[]) => {
    const m = v.reduce((a, b) => a + b, 0) / v.length;
    const s = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1));
    return v.map((x) => (x - m) / s);
  };
  const sign = $derived(Math.sign(best.r) || 1);
  const A = $derived(z(series[best.i]!));
  const B = $derived(z(series[best.j]!).map((v) => sign * v));
  const EDGES = Array.from({ length: 21 }, (_, i) => -1 + i * 0.1);
  const heights = $derived(EDGES.slice(0, -1).map((e, i) => best.all.filter((r) => r >= e && r < EDGES[i + 1]!).length));
</script>

<Widget
  title="A spurious-correlation generator"
  onreset={() => {
    n = 50;
    seed = 1;
    what = 'levels';
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">the most correlated of {(n * (n - 1)) / 2} pairs: {what === 'levels' ? 'values' : 'year-to-year changes'} (standardised{sign < 0 ? ', second series flipped' : ''})</p>
      <Plot x={[1999.5, 2009.5]} y={[-2.6, 2.6]} width={520} height={300} xLabel="year" yLabel="standardised value" xTickValues={[2000, 2003, 2006, 2009]} label="Two unrelated random walks that happen to move together">
        <Line points={years.map((t, i) => [t, A[i]!] as [number, number])} concept="est" width={2.4} label={`series ${best.i + 1}`} />
        <Dots points={years.map((t, i) => [t, A[i]!] as [number, number])} concept="est" r={3.5} />
        <Line points={years.map((t, i) => [t, B[i]!] as [number, number])} concept="post" width={2.4} dash="6 4" label={`series ${best.j + 1}`} labelDy={14} />
        <Dots points={years.map((t, i) => [t, B[i]!] as [number, number])} concept="post" r={3.5} hollow />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">correlations of all pairs ({what === 'levels' ? 'values' : 'changes'})</p>
      <Plot x={[-1, 1]} y={[0, Math.max(...heights) * 1.15]} width={360} height={300} xLabel="correlation r" label="Histogram of the correlations between all pairs of series">
        <Histogram edges={EDGES} heights={heights} concept="muted" opacity={0.5} />
        <Line points={[[best.r, 0], [best.r, Math.max(...heights) * 1.08]]} concept="post" width={2.2} label="best pair" labelDx={best.r > 0 ? -64 : 6} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Slider label="number of series" bind:value={n} min={5} max={200} step={1} format={(v) => String(v)} />
    <Segmented label="Compare" bind:value={what} options={[{ value: 'levels', label: 'values' }, { value: 'changes', label: 'year-to-year changes' }]} />
    <button type="button" onclick={() => seed++} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Generate new series</button>
  {/snippet}
  {#snippet caption()}
    Every series is an independent random walk: none has anything to do with any other. Still, the best pair has r = <span class="font-mono">{best.r.toFixed(2)}</span>.
    Two effects add up. Trends: random walks drift, so their values look alike or opposite – {Math.round(100 * shareLevels)} % of all pairs have |r| &gt; 0.8, and the
    histogram of the values is almost flat. Searching: the best of many pairs is extreme by construction. The year-to-year changes remove the trend: only
    {(100 * shareChanges).toFixed(1)} % of pairs reach |r| &gt; 0.8. The search effect remains – switch to changes and the best pair still looks convincing.
  {/snippet}
</Widget>
