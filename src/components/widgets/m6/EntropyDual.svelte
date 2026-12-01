<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Region from '../../plot/Region.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { dualMinimiser, entropyDual } from '../../../lib/math/maxent';

  /**
   * M6.4 (dual route): θ(λ, α) = −Σ exp(αᵢ − 1 − λ) − λ for min Σ pᵢ log pᵢ s.t. Σ pᵢ = 1, pᵢ ≥ 0.
   * Drag λ: the bars are the Lagrangian's minimiser pᵢ(λ) = e^{αᵢ−1−λ}; the slope θ′(λ) = Σ pᵢ(λ) − 1 is the
   * constraint violation. A positive α₁ lowers the whole curve, so α* = 0.
   */
  let n = $state(6);
  let a1 = $state(0);
  let lambda = $state(0);
  const lstar = $derived(Math.log(n) - 1);
  const fstar = $derived(-Math.log(n));
  const LD: [number, number] = [-1, 4];
  const LS = Array.from({ length: 201 }, (_, i) => LD[0] + ((LD[1] - LD[0]) * i) / 200);
  const alpha = $derived([a1]);
  const theta = $derived(entropyDual(n, lambda, alpha));
  const pl = $derived(dualMinimiser(n, lambda, alpha));
  const sum = $derived(pl.reduce((s, v) => s + v, 0));
  const yd = $derived<[number, number]>([fstar - 3.2, fstar + 0.8]);
  const rect = (x0: number, x1: number, y1: number): [number, number][] => [
    [x0, 0],
    [x1, 0],
    [x1, y1],
    [x0, y1],
  ];
  const fmt = (v: number, d = 3) => v.toFixed(d).replace('-', '−');
  const pmax = $derived(Math.max(0.6, ...pl.map((v) => v * 1.1)));
</script>

<Widget
  title="The dual of maximum entropy: maximising θ(λ) enforces Σ pᵢ = 1"
  onreset={() => {
    n = 6;
    a1 = 0;
    lambda = 0;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">dual function θ(λ) – drag λ</p>
      <Plot x={LD} y={yd} width={500} height={320} xLabel="multiplier λ" label="Dual function of the maximum-entropy problem with the primal optimum value">
        <Line points={[[LD[0], fstar], [LD[1], fstar]]} concept="muted" width={1.2} dash="5 4" label={`f(p*) = −log ${n}`} labelDx={-110} labelDy={-8} />
        {#if a1 > 0}
          <Line points={LS.map((l) => [l, entropyDual(n, l)] as [number, number])} concept="lik" width={1.2} dash="3 3" />
          <Line points={[[0.2, entropyDual(n, 0.2)]]} concept="lik" label="α = 0" labelDx={-52} labelDy={-8} />
        {/if}
        <Line points={LS.map((l) => [l, entropyDual(n, l, alpha)] as [number, number])} concept="lik" width={2.4} />
        <Dots points={[[lstar, fstar]]} concept="lik" r={4} hollow />
        <Line points={[[lambda - 0.6, theta - 0.6 * (sum - 1)], [lambda + 0.6, theta + 0.6 * (sum - 1)]]} concept="post" width={1.6} dash="5 3" />
        <Handle x={lambda} y={theta} axis="x" concept="lik" label="multiplier λ" valuetext={`λ = ${lambda.toFixed(2)}, θ = ${theta.toFixed(3)}, slope ${fmt(sum - 1)}`} step={[0.02, 0]} bounds={{ x: LD }} onchange={(x) => (lambda = x)} />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">minimiser pᵢ(λ) = exp(αᵢ − 1 − λ)</p>
      <Plot x={[0.4, n + 0.6]} y={[0, pmax]} width={340} height={320} xLabel="outcome i" xTickValues={Array.from({ length: n }, (_, i) => i + 1)} label="Minimiser of the Lagrangian for each outcome">
        <Line points={[[n + 0.6, 1 / n], [0.4, 1 / n]]} concept="muted" width={1} dash="4 4" label={`1/${n}`} labelDx={4} labelDy={-8} />
        {#each pl as v, i (i)}
          <Region points={rect(i + 0.7, i + 1.3, v)} concept="est" fillOpacity={0.35} strokeWidth={1.2} />
        {/each}
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Slider label="outcomes n" bind:value={n} min={2} max={10} step={1} format={(v) => String(v)} />
    <Slider label="α₁ (multiplier of p₁ ≥ 0)" bind:value={a1} min={0} max={1.5} step={0.05} format={(v) => v.toFixed(2)} concept="lik" />
  {/snippet}
  {#snippet caption()}
    λ = {fmt(lambda, 2)}: Σ pᵢ(λ) = <span class="font-mono">{fmt(sum)}</span>, so the slope θ′(λ) = Σ pᵢ − 1 = {fmt(sum - 1)} (dashed tangent). Too small a λ makes the
    pᵢ sum to more than one and the slope is positive; raising λ shrinks them. θ peaks where they sum to exactly one: λ* = log {n} − 1 = {fmt(lstar)}, pᵢ = 1/{n}, θ(λ*) =
    −log {n} = {fmt(fstar)} = f(p*) – strong duality (ring). Every other θ(λ) lies below: weak duality.
    {#if a1 > 0}A positive α₁ lowers θ everywhere, so the best dual point has α = 0, as complementary slackness predicts for pᵢ > 0.{/if}
  {/snippet}
</Widget>
