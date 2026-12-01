<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Region from '../../plot/Region.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { rng } from '../../../lib/math/rng';

  /**
   * M8.6: the finite class of 101 thresholds h_k(x) = 1{x ≥ k/100}, target k = 37. Every threshold consistent with the
   * sample is lit; the learner returns a random one. 1,000 trials compare P(R(ĉ) > ε) with |H|e^{−nε}.
   */
  const K = 101;
  const TARGET = 0.37;
  let dk = $state<'uniform' | 'skewed'>('uniform');
  let n = $state(15);
  let eps = $state(0.1);
  let seed = $state(1);
  const N = $derived(Math.round(n));
  // skewed: x = u², CDF √x
  const draw = (u: number) => (dk === 'uniform' ? u : u * u);
  const F = (x: number) => (dk === 'uniform' ? x : Math.sqrt(Math.max(0, x)));
  const errOf = (k: number) => Math.abs(F(k / 100) - F(TARGET));
  function consistent(xs: number[]): [number, number] {
    const neg = xs.filter((x) => x < TARGET);
    const pos = xs.filter((x) => x >= TARGET);
    const lo = neg.length ? Math.floor(Math.max(...neg) * 100) + 1 : 0;
    const hi = pos.length ? Math.floor(Math.min(...pos) * 100) : 100;
    return [lo, hi];
  }
  const xs = $derived.by(() => {
    const r = rng(300 + seed);
    return Array.from({ length: N }, () => draw(r.uniform()));
  });
  const range = $derived(consistent(xs));
  const pick = $derived(range[0] + Math.floor(rng(seed + 9).uniform() * (range[1] - range[0] + 1)));
  const trials = $derived.by(() => {
    const r = rng(77);
    return Array.from({ length: 1000 }, () => {
      const s = Array.from({ length: N }, () => draw(r.uniform()));
      const [lo, hi] = consistent(s);
      return errOf(lo + Math.floor(r.uniform() * (hi - lo + 1)));
    });
  });
  const freq = $derived(trials.filter((e) => e > eps).length / 1000);
  const bound = $derived(K * Math.exp(-N * eps));
  const EDGES = Array.from({ length: 31 }, (_, i) => i / 60);
  const heights = $derived(EDGES.slice(0, -1).map((e, i) => trials.filter((v) => v >= e && v < EDGES[i + 1]!).length));
</script>

<Widget
  title="A finite class: every consistent threshold, and how often a bad one wins"
  onreset={() => {
    dk = 'uniform';
    n = 15;
    eps = 0.1;
    seed = 1;
  }}
>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">sample, the consistent thresholds (band) and the one returned</p>
      <Plot x={[0, 1]} y={[-0.4, 1]} width={460} height={260} xLabel="x" yTickValues={[]} label="Sample on a line with the thresholds consistent with it">
        <Region points={[[range[0] / 100, -0.3], [range[1] / 100, -0.3], [range[1] / 100, 0.9], [range[0] / 100, 0.9]]} concept="est" fillOpacity={0.18} strokeWidth={0} />
        <Line points={[[TARGET, 0.95], [TARGET, -0.35]]} concept="truth" width={2} dash="6 4" />
        <Line points={[[TARGET, 0.95]]} concept="truth" label="target k = 37" labelDx={-96} labelDy={4} />
        <Line points={[[pick / 100, -0.35], [pick / 100, 0.8]]} concept="est" width={2.6} />
        <Line points={[[pick / 100, 0.8]]} concept="est" label={`returned k = ${pick}`} labelDx={6} labelDy={-4} />
        <Dots points={xs.filter((x) => x < TARGET).map((x) => [x, 0] as [number, number])} concept="data" r={4} hollow />
        <Dots points={xs.filter((x) => x >= TARGET).map((x) => [x, 0] as [number, number])} concept="data" r={4} />
      </Plot>
      <p class="text-xs text-muted">Hollow: label 0 (x &lt; 0.37); filled: label 1. Consistent thresholds: k = {range[0]}…{range[1]} ({range[1] - range[0] + 1} of 101).</p>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">error of the returned threshold in 1,000 trials</p>
      <Plot x={[0, 0.5]} y={[0, Math.max(...heights, 1) * 1.15]} width={460} height={260} xLabel="generalisation error" yLabel="trials" label="Histogram of the error of a consistent threshold over many samples">
        <Histogram edges={EDGES} {heights} concept="est" opacity={0.55} />
        <Line points={[[eps, 0], [eps, Math.max(...heights, 1) * 1.1]]} concept="constraint" width={2.2} dash="6 4" label="ε" labelDx={6} labelDy={14} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Distribution" bind:value={dk} options={[{ value: 'uniform', label: 'uniform' }, { value: 'skewed', label: 'skewed towards 0' }]} />
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
      <Slider label="sample size n" bind:value={n} min={1} max={150} step={1} format={(v) => String(Math.round(v))} />
      <Slider label="ε" bind:value={eps} min={0.02} max={0.3} step={0.01} format={(v) => v.toFixed(2)} concept="constraint" />
    </div>
    <button type="button" onclick={() => seed++} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Draw a new sample</button>
  {/snippet}
  {#snippet caption()}
    In 1,000 trials the returned threshold had error &gt; ε in <span class="font-mono font-semibold">{(100 * freq).toFixed(1)} %</span>. The bound |H|e^(−nε) = 101 · e^(−{N} · {eps.toFixed(2)}) =
    {bound >= 1 ? bound.toFixed(1) + ' (vacuous: above 1)' : bound.toFixed(3)}. It must hold for every distribution and every target, so it is loose – but it never fails.
  {/snippet}
</Widget>
