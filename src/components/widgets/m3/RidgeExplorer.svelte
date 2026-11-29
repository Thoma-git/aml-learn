<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import StackBars from '../../plot/StackBars.svelte';
  import { fStar, sineSample } from '../../../lib/data/m3';
  import { polyDesign, polyRow, RidgeSVD, dot } from '../../../lib/math/regression';

  /** M3.6: ridge on degree-9 polynomial features – the fit, and the shrinkage per singular direction. */
  const DEG = 9;
  const { xs, eps } = sineSample(15, 21);
  const ys = xs.map((x, i) => fStar(x) + 0.25 * eps[i]!);
  const ridge = new RidgeSVD(polyDesign(xs, DEG, [0, 1]), ys);
  let lambda = $state(1e-3);

  const w = $derived(ridge.coef(lambda));
  const fit = (x: number) => dot(polyRow(x, DEG, [0, 1]), w);
  const shrink = $derived(ridge.shrinkage(lambda));
  const bars = $derived(shrink.map((s, j) => ({ x: j + 1, segments: [{ value: s, concept: 'est' as const, name: 'shrinkage factor' }] })));
  const fmtL = (v: number) => (v < 0.01 ? v.toExponential(0) : v.toPrecision(2));
</script>

<Widget title="Ridge: turn up λ and watch which directions shrink" onreset={() => (lambda = 1e-3)}>
  <div class="grid gap-4 lg:grid-cols-2">
    <Plot x={[0, 1]} y={[-2, 2]} height={300} xLabel="x" yLabel="y" label="Ridge fit of a degree-9 polynomial to 15 noisy points">
      <Line fn={fStar} concept="truth" width={2} label="f*" />
      <Line fn={fit} concept="est" width={2.5} samples={240} label="f̂ ridge" labelDy={14} />
      <Dots points={xs.map((x, i) => [x, ys[i]!])} concept="data" r={3.5} />
    </Plot>
    <Plot x={[0.4, 10.6]} y={[0, 1.05]} height={300} xTicks={10} xLabel="singular direction j (largest dⱼ first)" yLabel="dⱼ²/(dⱼ² + λ)" label="Shrinkage factor of each singular direction">
      <StackBars bars={bars} unit="direction" />
    </Plot>
  </div>
  {#snippet controls()}
    <Slider label="λ" bind:value={lambda} min={1e-7} max={10} log format={fmtL} concept="est" />
  {/snippet}
  {#snippet caption()}
    Effective degrees of freedom df(λ) = Σ dⱼ²/(dⱼ² + λ) = <span class="font-mono text-c-est">{ridge.df(lambda).toFixed(2)}</span> of 10. Directions with
    large singular values (well determined by the data) keep a factor near 1; the small ones – which mostly carry noise – are shrunk first. With λ near 0 the
    degree-9 fit wiggles through the noise; a moderate λ tames it; a huge λ flattens everything.
  {/snippet}
</Widget>
