<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Area from '../../plot/Area.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { estimatorRace, variance } from '../../../lib/math/estimation';

  /**
   * M2.7: empirical variance of three unbiased estimators of the mean against n, on log–log axes,
   * with the Rao–Cramér bound σ²/n. The mean sits on the bound, the median ≈ π/2 above it, y₁ stays flat.
   */
  const NS = [1, 2, 3, 5, 8, 13, 20, 30, 50, 80, 130, 200];
  const base = NS.map((n, k) => {
    const r = estimatorRace(n, 3000, 40 + k);
    return { n, mean: variance(r.mean), median: variance(r.median), first: variance(r.first) };
  });
  let sigma = $state<1 | 2>(1);
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 400), easing: cubicOut };
  const s2 = Tween.of(() => sigma ** 2, motion);
  const Y0 = 0.002;
  const pts = (key: 'mean' | 'median' | 'first') => base.map((b) => [b.n, s2.current * b[key]] as [number, number]);
  const bound = (n: number) => s2.current / n;
  const grid = Array.from({ length: 41 }, (_, i) => 10 ** ((Math.log10(200) * i) / 40));
  const ratio = $derived(base.slice(-4).reduce((s, b) => s + b.median * b.n, 0) / 4);
</script>

<Widget title="Variance against sample size, and the floor no unbiased estimator can break" onreset={() => (sigma = 1)}>
  <Plot
    x={[1, 200]}
    y={[Y0, 5]}
    xLog
    yLog
    xTickValues={[1, 2, 5, 10, 20, 50, 100, 200]}
    yTickValues={[0.01, 0.1, 1]}
    width={880}
    height={380}
    margin={{ top: 14, right: 150, bottom: 40, left: 52 }}
    xLabel="sample size n"
    yLabel="variance"
    label="Empirical variance of the sample mean, the median and the first observation against n, with the Rao–Cramér bound"
  >
    <Area xs={grid} lower={grid.map(() => Y0)} upper={grid.map(bound)} concept="constraint" opacity={0.16} />
    <Line points={grid.map((n) => [n, bound(n)] as [number, number])} concept="constraint" width={2.5} />
    <Line points={[[1.1, bound(1.1) * 0.16]]} concept="constraint" label="bound σ²/n = 1/Iₙ" labelDx={0} />
    {#if sigma === 2}
      <Line points={grid.map((n) => [n, 1 / n] as [number, number])} concept="constraint" width={1} dash="2 4" opacity={0.7} label="1/n (σ = 1)" labelDy={4} />
    {/if}
    <Line points={grid.map((n) => [n, (Math.PI / 2) * bound(n)] as [number, number])} concept="muted" width={1} dash="5 4" />
    <Line points={pts('first')} concept="est" width={1.5} dash="2 3" label="first observation y₁" />
    <Dots points={pts('first')} concept="est" r={3} hollow />
    <Line points={pts('median')} concept="est" width={1.5} dash="6 4" label="median ≈ (π/2) σ²/n" labelDy={-8} />
    <Dots points={pts('median')} concept="est" r={3.5} hollow />
    <Line points={pts('mean')} concept="est" width={2} label="sample mean" labelDy={6} />
    <Dots points={pts('mean')} concept="est" r={3.5} />
    <text x="12" y="312" class="fill-[var(--c-constraint-ink)] text-[12px]">below the bound: impossible for unbiased estimators</text>
  </Plot>
  {#snippet controls()}
    <Segmented label="Noise level" bind:value={sigma} options={[{ value: 1, label: 'σ = 1' }, { value: 2, label: 'σ = 2' }]} />
  {/snippet}
  {#snippet caption()}
    Each point is the variance of an estimator over 3000 simulated samples of size n from N(θ₀, σ²). The Fisher information is Iₙ = n/σ², so every unbiased
    estimator lies on or above σ²/n. The sample mean attains the bound – it is efficient. The median stays a factor ≈ {ratio.toFixed(2)} above (π/2 ≈ 1.57 for
    large n, supplementary); y₁ ignores all data but one and stays at σ². With σ = 2 the information drops by four and the whole picture moves up by a factor
    of four.
  {/snippet}
</Widget>
