<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { avgVariance, optimalWeight, weightedVariance } from '../../../lib/math/ensembles';
  import { gaussPdf } from '../../../lib/math/maxent';
  import { rng } from '../../../lib/math/rng';

  /**
   * M3.9: (1) Var/σ² of the average of B models with pairwise correlation ρ, with the floor ρ, and a simulation of
   * 400 resampled datasets: each gives B correlated predictions (shared part √ρ·Z₀ plus own part √(1 − ρ)·Zᵢ);
   * (2) two unbiased estimators: the variance V(v) of v f̂₁ + (1 − v) f̂₂ is a parabola with minimum v*.
   */
  let tab = $state<'avg' | 'two'>('avg');
  let B = $state(10);
  let rho = $state(0.5);
  let s1 = $state(1);
  let s2 = $state(4);
  let c = $state(1.5);
  const BS = Array.from({ length: 50 }, (_, i) => i + 1);
  const REF = [0, 0.2, 0.5, 1];
  const SIMS = 400;
  const sim = $derived.by(() => {
    const r = rng(73);
    const N = Math.round(B);
    return Array.from({ length: SIMS }, () => {
      const z0 = r.normal();
      let s = 0;
      for (let i = 0; i < N; i++) s += Math.sqrt(rho) * z0 + Math.sqrt(1 - rho) * r.normal();
      return s / N;
    });
  });
  const empVar = $derived(sim.reduce((a, v) => a + v * v, 0) / SIMS);
  const EDGES = Array.from({ length: 33 }, (_, i) => -4 + i * 0.25);
  const heights = $derived(EDGES.slice(0, -1).map((e, i) => sim.filter((v) => v >= e && v < EDGES[i + 1]!).length / (SIMS * 0.25)));
  // two-estimator tab
  const cMax = $derived(Math.sqrt(s1 * s2) - 0.01);
  const cc = $derived(Math.max(-cMax, Math.min(cMax, c)));
  const opt = $derived(optimalWeight(s1, s2, cc));
  const VS = Array.from({ length: 121 }, (_, i) => -1 + i * 0.025);
  const fmt = (v: number) => v.toFixed(3).replace('-', '−');
</script>

<Widget name="averaging" state={{ tab, s1, s2, c: cc }}
  title={tab === 'avg' ? 'The variance of an average: the correlation sets a floor' : 'Two unbiased estimators: the best weights'}
  onreset={() => {
    tab = 'avg';
    B = 10;
    rho = 0.5;
    s1 = 1;
    s2 = 4;
    c = 1.5;
  }}
>
  {#if tab === 'avg'}
    <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <div>
        <p class="mb-1 text-center text-sm">variance of the average, as a fraction of σ²</p>
        <Plot x={[1, 50]} y={[0, 1.05]} width={520} height={300} xLabel="number of models B" yLabel="Var / σ²" yTickValues={[0, 0.2, 0.4, 0.6, 0.8, 1]} label="Variance of an average of correlated models against their number">
          {#each REF as r (r)}
            <Line points={BS.map((b) => [b, avgVariance(b, r)] as [number, number])} concept="muted" width={1} opacity={0.6} />
            <Line points={[[50, avgVariance(50, r)]]} concept="muted" label={`ρ = ${r}`} labelDx={-44} labelDy={-6} />
          {/each}
          <Line points={[[1, rho], [50, rho]]} concept="post" width={1.4} dash="6 4" />
          <Line points={[[1, rho]]} concept="post" label="floor ρ" labelDx={4} labelDy={-6} />
          <Line points={BS.map((b) => [b, avgVariance(b, rho)] as [number, number])} concept="est" width={2.6} />
          <Dots points={[[Math.round(B), avgVariance(Math.round(B), rho)]]} concept="est" r={5} />
        </Plot>
      </div>
      <div>
        <p class="mb-1 text-center text-sm">{SIMS} datasets: one model (curve) vs the average of {Math.round(B)}</p>
        <Plot x={[-4, 4]} y={[0, 1.4]} width={360} height={300} xLabel="prediction error at x" label="Histogram of the averaged prediction over many datasets with the single-model density">
          <Histogram edges={EDGES} {heights} concept="est" opacity={0.5} />
          <Line fn={(t) => gaussPdf(t, 1)} concept="muted" width={2} />
          <Line points={[[1.6, gaussPdf(1.6, 1)]]} concept="muted" label="one model" labelDx={6} labelDy={-4} />
        </Plot>
      </div>
    </div>
  {:else}
    <div class="mx-auto max-w-2xl">
      <p class="mb-1 text-center text-sm">V(v) = Var[v f̂₁ + (1 − v) f̂₂]: a parabola in the weight v</p>
      <Plot x={[-1, 2]} y={[0, 6]} width={620} height={320} xLabel="weight v on f̂₁" yLabel="variance" label="Variance of the weighted combination as a function of the weight">
        <Line points={VS.map((v) => [v, weightedVariance(v, s1, s2, cc)] as [number, number])} concept="est" width={2.6} />
        <Line points={[[0, 0], [0, 6]]} concept="muted" width={0.8} dash="2 3" />
        <Line points={[[1, 0], [1, 6]]} concept="muted" width={0.8} dash="2 3" />
        <Dots points={[[0, s2], [1, s1]]} concept="data" r={4} hollow />
        <Line points={[[0, s2]]} concept="muted" label="only f̂₂" labelDx={6} labelDy={-6} />
        <Line points={[[1, s1]]} concept="muted" label="only f̂₁" labelDx={6} labelDy={-6} />
        <Dots points={[[0.5, weightedVariance(0.5, s1, s2, cc)]]} concept="post" r={5} hollow />
        <Line points={[[0.5, weightedVariance(0.5, s1, s2, cc)]]} concept="post" label="plain average" labelDx={8} labelDy={14} />
        <Dots points={[[opt.v, opt.V]]} concept="truth" r={5.5} />
        <Line points={[[opt.v, opt.V]]} concept="truth" label="v*" labelDx={8} labelDy={14} />
      </Plot>
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={tab} options={[{ value: 'avg', label: 'average of B models' }, { value: 'two', label: 'two estimators, best weights' }]} />
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-3">
      {#if tab === 'avg'}
        <Slider label="models B" bind:value={B} min={1} max={50} step={1} format={(v) => String(Math.round(v))} />
        <Slider label="correlation ρ" bind:value={rho} min={0} max={1} step={0.01} format={(v) => v.toFixed(2)} concept="post" />
      {:else}
        <Slider label="σ₁²" bind:value={s1} min={0.2} max={5} step={0.1} format={(v) => v.toFixed(1)} />
        <Slider label="σ₂²" bind:value={s2} min={0.2} max={5} step={0.1} format={(v) => v.toFixed(1)} />
        <Slider label="covariance c" bind:value={c} min={-3} max={3} step={0.05} format={(v) => v.toFixed(2)} />
      {/if}
    </div>
  {/snippet}
  {#snippet caption()}
    {#if tab === 'avg'}
      Formula ρσ² + (1 − ρ)σ²/B = <span class="font-mono">{fmt(avgVariance(Math.round(B), rho))}</span>σ²; the simulation measures {fmt(empVar)}σ². The bias is untouched – every model
      is centred on the same value. The shared part √ρ·Z₀ of the error never averages out: at ρ = 0 the variance falls like 1/B, at ρ = 1 not at all.
    {:else}
      Covariance used: c = {fmt(cc)} (it must satisfy |c| &lt; σ₁σ₂). v* = <span class="font-mono">{fmt(opt.v)}</span> with variance {fmt(opt.V)}; the plain average has
      {fmt(weightedVariance(0.5, s1, s2, cc))}, the better estimator alone {fmt(Math.min(s1, s2))}.
      {#if opt.v > 1 || opt.v < 0}f̂{opt.v > 1 ? '₂' : '₁'} gets a negative weight: it is used to measure the other estimator's error, not as a second opinion.{/if}
    {/if}
  {/snippet}
</Widget>
