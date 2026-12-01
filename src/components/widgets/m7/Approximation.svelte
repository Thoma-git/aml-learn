<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Region from '../../plot/Region.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { bernstein, bernsteinBasis, smoothIndicator } from '../../../lib/math/mmd';

  /**
   * M7.8: (1) Bernstein polynomials B_n of a function with draggable control points – the weighted bumps narrow as
   * n grows; (2) the ε-band continuous stand-in for an indicator, whose averages under p and q approach p(A), q(A).
   */
  let view = $state<'bernstein' | 'band'>('bernstein');
  const KX = [0, 0.25, 0.5, 0.75, 1];
  const START = [0.2, 0.8, 0.35, 0.9, 0.5];
  let ky = $state<number[]>([...START]);
  let n = $state(4);
  let eps = $state(0.1);
  const f = (t: number) => {
    const i = Math.min(3, Math.floor(t * 4));
    const u = (t - KX[i]!) / 0.25;
    return (1 - u) * ky[i]! + u * ky[i + 1]!;
  };
  const TS = Array.from({ length: 201 }, (_, i) => i / 200);
  const N = $derived(Math.max(1, Math.round(n)));
  const B = $derived(TS.map((t) => bernstein(f, N, t)));
  const err = $derived(Math.max(...TS.map((t, i) => Math.abs(B[i]! - f(t)))));
  const showBumps = $derived(N <= 24);
  // indicator of A = [0.3, 0.6]; p = density 6t(1 − t), q = uniform
  const A: [number, number] = [0.3, 0.6];
  const g = $derived(smoothIndicator(A[0], A[1], eps));
  const integ = (h: (t: number) => number) => TS.slice(1).reduce((s, t, i) => s + 0.5 * (h(t) + h(TS[i]!)) * (t - TS[i]!), 0);
  const Ep = $derived(integ((t) => g(t) * 6 * t * (1 - t)));
  const Eq = $derived(integ((t) => g(t)));
  const pA = 0.432;
  const qA = 0.3;
  const band = (c: number): [number, number][] => [
    [c - eps, -0.1],
    [c + eps, -0.1],
    [c + eps, 1.2],
    [c - eps, 1.2],
  ];
</script>

<Widget
  title="Two approximation steps behind the MMD"
  onreset={() => {
    view = 'bernstein';
    ky = [...START];
    n = 4;
    eps = 0.1;
  }}
>
  <div class="mx-auto max-w-2xl">
    {#if view === 'bernstein'}
      <p class="mb-1 text-center text-sm">a continuous f (drag its corners) and its Bernstein polynomial Bₙ</p>
      <Plot x={[0, 1]} y={[-0.1, 1.2]} width={600} height={340} xLabel="x" label="A continuous function and its Bernstein polynomial approximation">
        {#if showBumps}
          {#each Array.from({ length: N + 1 }, (_, k) => k) as k (k)}
            <Line points={TS.map((t) => [t, f(k / N) * bernsteinBasis(N, k, t)] as [number, number])} concept="muted" width={0.9} opacity={0.6} />
          {/each}
        {/if}
        <Line points={TS.map((t) => [t, f(t)] as [number, number])} concept="truth" width={2.2} dash="6 4" />
        <Line points={TS.map((t, i) => [t, B[i]!] as [number, number])} concept="est" width={2.6} />
        <Line points={[[0.56, B[112]!]]} concept="est" label={`Bₙ, n = ${N}`} labelDx={4} labelDy={-12} />
        <Line points={[[0.27, f(0.27)]]} concept="truth" label="f" labelDx={6} labelDy={-8} />
        {#each KX as x, i (i)}
          <Handle {x} y={ky[i]!} axis="y" concept="truth" label={`f at ${x}`} valuetext={`f(${x}) = ${ky[i]!.toFixed(2)}`} step={[0, 0.02]} bounds={{ y: [0, 1.1] }} onchange={(_, y) => (ky = ky.map((v, j) => (j === i ? y : v)))} />
        {/each}
      </Plot>
    {:else}
      <p class="mb-1 text-center text-sm">the indicator of A = [0.3, 0.6] and a continuous stand-in, exact outside bands of width 2ε</p>
      <Plot x={[0, 1]} y={[-0.1, 1.2]} width={600} height={340} xLabel="x" label="Indicator of an interval and its continuous approximation">
        <Region points={band(A[0])} concept="constraint" fillOpacity={0.15} strokeWidth={0} />
        <Region points={band(A[1])} concept="constraint" fillOpacity={0.15} strokeWidth={0} />
        <Line points={[[0, 0], [A[0], 0], [A[0], 1], [A[1], 1], [A[1], 0], [1, 0]]} concept="truth" width={2.2} dash="6 4" />
        <Line points={TS.map((t) => [t, g(t)] as [number, number])} concept="est" width={2.6} />
        <Line points={[[0.62, 0.95]]} concept="truth" label="indicator of A" labelDx={6} labelDy={0} />
        <Line points={[[0.66, g(0.66) + 0.05]]} concept="est" label="continuous f" labelDx={8} labelDy={-6} />
      </Plot>
    {/if}
  </div>
  {#snippet controls()}
    <Segmented label="View" bind:value={view} options={[{ value: 'bernstein', label: 'Weierstrass: Bernstein polynomials' }, { value: 'band', label: 'indicator → continuous' }]} />
    {#if view === 'bernstein'}
      <Slider label="degree n" bind:value={n} min={1} max={200} log format={(v) => String(Math.round(v))} />
    {:else}
      <Slider label="band half-width ε" bind:value={eps} min={0.005} max={0.15} step={0.005} format={(v) => v.toFixed(3)} />
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if view === 'bernstein'}
      Bₙ(x) = Σₖ f(k/n) C(n, k) xᵏ(1 − x)ⁿ⁻ᵏ weights the polynomial bumps (thin grey curves, shown up to n = 24) by the values of f. As n grows the bumps narrow,
      so Bₙ averages f over a shrinking neighbourhood: largest error <span class="font-mono">{err.toFixed(3)}</span> at n = {N}. Every continuous function on
      [0, 1] is a uniform limit of polynomials.
    {:else}
      With p of density 6x(1 − x) and q uniform: E_p f = <span class="font-mono">{Ep.toFixed(3)}</span> (p(A) = {pA}), E_q f = {Eq.toFixed(3)} (q(A) = {qA}). As ε → 0 the
      averages of the continuous f approach the probabilities of A, so if p(A) and q(A) differ, some continuous test function already tells p and q apart.
    {/if}
  {/snippet}
</Widget>
