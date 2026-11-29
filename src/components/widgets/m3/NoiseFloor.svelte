<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { fStar, sineSample } from '../../../lib/data/m3';
  import { polyDesign, polyRow, ridgeSolve, dot } from '../../../lib/math/regression';

  /** M3.1: future y scatter around f*(x₀) with standard deviation σ – a floor no estimator can beat. */
  const SIGMA0 = 0.3;
  const X0 = 0.32;
  let sigma = $state(SIGMA0);
  let x0 = $state(X0);
  let hy = $state(-1.7);

  const { xs, eps } = sineSample(30, 11);
  const ys = $derived(xs.map((x, i) => fStar(x) + sigma * eps[i]!));
  const w = $derived(ridgeSolve(polyDesign(xs, 3, [0, 1]), ys, 0));
  const fhat = (x: number) => dot(polyRow(x, 3, [0, 1]), w);
  const gap = $derived(fhat(x0) - fStar(x0));
  // sideways bell: density of Y given X = x₀, scaled to a fixed width
  const bell = $derived(
    Array.from({ length: 81 }, (_, i) => {
      const yv = fStar(x0) + ((i - 40) / 40) * 3.2 * sigma;
      const dens = Math.exp(-(((yv - fStar(x0)) / sigma) ** 2) / 2);
      return [x0 + 0.11 * dens, yv] as [number, number];
    }),
  );
  const fmt = (v: number) => v.toFixed(3);
</script>

<Widget
  title="What the expected error is made of at one input x₀"
  onreset={() => {
    sigma = SIGMA0;
    x0 = X0;
  }}
>
  <Plot x={[0, 1]} y={[-1.9, 1.9]} xLabel="x" yLabel="y" label="Noisy samples around the true function f*, a cubic fit f̂, and the spread of future y at x₀">
    <Line fn={fStar} concept="truth" width={2.5} label="f*" />
    <Line fn={fhat} concept="est" width={2.5} label="f̂" labelDy={-12} />
    <Dots points={xs.map((x, i) => [x, ys[i]!])} concept="data" r={3} />
    <Line points={[[x0, -1.9], [x0, 1.9]]} concept="muted" width={1} dash="3 4" />
    <Line points={bell} concept="data" width={1.6} opacity={0.7} />
    <Line points={[[x0, fStar(x0)], [x0, fhat(x0)]]} concept="est" width={5} opacity={0.55} />
    <Handle bind:x={x0} bind:y={hy} axis="x" concept="muted" label="test input x₀" valuetext={`x₀ = ${x0.toFixed(2)}`} bounds={{ x: [0.03, 0.85] }} />
  </Plot>
  {#snippet controls()}
    <Slider label="noise σ" bind:value={sigma} min={0.05} max={0.6} step={0.01} concept="data" />
  {/snippet}
  {#snippet caption()}
    At x₀ = {x0.toFixed(2)}: distance to the truth (f̂ − f*)² = <span class="font-mono text-c-est">{fmt(gap * gap)}</span>, plus noise σ² =
    <span class="font-mono">{fmt(sigma * sigma)}</span> gives an expected squared error of <span class="font-mono">{fmt(gap * gap + sigma * sigma)}</span>. The bell
    shows where a future y at x₀ will land – even the perfect predictor f* cannot remove its width. Drag x₀ along the axis.
  {/snippet}
</Widget>
