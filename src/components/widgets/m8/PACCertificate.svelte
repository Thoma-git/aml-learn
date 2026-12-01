<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { DISTS, TARGET } from '../../../lib/data/m8';
  import { rectError, rectSampleSize, sample2, tightestRect } from '../../../lib/math/pac';
  import { rng } from '../../../lib/math/rng';

  /**
   * M8.3: a PAC certificate in action. The rectangle learner runs on 500 independent samples of size n; the histogram
   * shows its error R(R̂) – a random variable. The certificate asks that the mass right of ε be at most δ, for every D.
   */
  type DK = keyof typeof DISTS;
  let dk = $state<DK>('uniform');
  let n = $state(60);
  let eps = $state(0.1);
  let delta = $state(0.05);
  const RUNS = 500;
  const D = $derived(DISTS[dk]!.d);
  const errs = $derived.by(() => {
    const r = rng(99);
    return Array.from({ length: RUNS }, () => rectError(D, TARGET, tightestRect(sample2(D, Math.round(n), r), TARGET)));
  });
  const tail = $derived(errs.filter((e) => e > eps).length / RUNS);
  const need = $derived(rectSampleSize(eps, delta));
  const top = $derived(Math.max(0.3, eps * 1.6, ...errs) * 1.02);
  const edges = $derived(Array.from({ length: 41 }, (_, i) => (i * top) / 40));
  const heights = $derived(edges.slice(0, -1).map((e, i) => errs.filter((v) => v >= e && v < edges[i + 1]!).length));
  const ymax = $derived(Math.max(...heights, 1) * 1.15);
</script>

<Widget
  title="A PAC certificate: how often does the learner miss by more than ε?"
  onreset={() => {
    dk = 'uniform';
    n = 60;
    eps = 0.1;
    delta = 0.05;
  }}
>
  <div class="mx-auto max-w-2xl">
    <p class="mb-1 text-center text-sm">error R(R̂) of the tightest rectangle in {RUNS} experiments with n = {Math.round(n)} points each</p>
    <Plot x={[0, top]} y={[0, ymax]} width={620} height={300} xLabel="generalisation error R(R̂)" yLabel="experiments" label="Histogram of the learned rectangle's error over many samples">
      <Histogram {edges} {heights} concept="est" opacity={0.55} />
      <Line points={[[eps, 0], [eps, ymax]]} concept="constraint" width={2.4} dash="6 4" label="ε" labelDx={6} labelDy={14} />
    </Plot>
  </div>
  {#snippet controls()}
    <Segmented label="Distribution D" bind:value={dk} options={(Object.keys(DISTS) as DK[]).map((k) => ({ value: k, label: DISTS[k]!.name }))} />
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
      <Slider label="sample size n" bind:value={n} min={5} max={800} log format={(v) => String(Math.round(v))} />
      <Slider label="ε" bind:value={eps} min={0.02} max={0.3} step={0.01} format={(v) => v.toFixed(2)} concept="constraint" />
      <Slider label="δ" bind:value={delta} min={0.01} max={0.3} step={0.01} format={(v) => v.toFixed(2)} />
    </div>
  {/snippet}
  {#snippet caption()}
    Share of experiments with R(R̂) &gt; ε: <span class="font-mono font-semibold">{(100 * tail).toFixed(1)} %</span> –
    <b class={tail <= delta ? 'text-c-truth' : 'text-c-post'}>{tail <= delta ? 'at most δ: certified at this n' : 'more than δ: not yet'}</b>
    (δ = {(100 * delta).toFixed(0)} %). The proof of the next unit certifies every distribution from n = ⌈(4/ε) ln(4/δ)⌉ = {need} on. Switch D: the histogram changes,
    but above that n the verdict never does. ε bounds the error; δ bounds the probability that the bound on the error fails.
  {/snippet}
</Widget>
