<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Region from '../../plot/Region.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { correlatedDesign } from '../../../lib/data/m3';
  import { leastSquares, type Mat } from '../../../lib/math/regression';
  import { covarianceEllipse, type P2, type Sym2 } from '../../../lib/math/geometry2d';
  import { rng } from '../../../lib/math/rng';

  /** M3.3: OLSE is centred on w* (unbiased) and tighter than another linear unbiased estimator. */
  const X = correlatedDesign(24, 5);
  const HALF = 12;
  const W: P2 = [1, 0.5];
  const R = 200;
  let sigma = $state(1);
  let seed = $state(1);
  let truth = $state<'linear' | 'curved'>('linear');
  let showHalf = $state<'yes' | 'no'>('yes');

  const xtxInv = (M: Mat): Sym2 => {
    const a = M.reduce((s, r) => s + r[0]! * r[0]!, 0);
    const b = M.reduce((s, r) => s + r[0]! * r[1]!, 0);
    const d = M.reduce((s, r) => s + r[1]! * r[1]!, 0);
    const det = a * d - b * b;
    return [
      [d / det, -b / det],
      [-b / det, a / det],
    ];
  };
  const scale = (S: Sym2, k: number): Sym2 => [
    [S[0][0] * k, S[0][1] * k],
    [S[1][0] * k, S[1][1] * k],
  ];
  const covFull = $derived(scale(xtxInv(X), sigma * sigma));
  const covHalf = $derived(scale(xtxInv(X.slice(0, HALF)), sigma * sigma));

  const draws = $derived.by(() => {
    const g = rng(1000 + seed);
    const full: P2[] = [];
    const half: P2[] = [];
    for (let r = 0; r < R; r++) {
      const y = X.map((row) => row[0]! * W[0] + row[1]! * W[1] + (truth === 'curved' ? 0.7 * (row[0]! ** 2 - 1) : 0) + sigma * g.normal());
      full.push(leastSquares(X, y) as P2);
      half.push(leastSquares(X.slice(0, HALF), y.slice(0, HALF)) as P2);
    }
    return { full, half };
  });
  const mean = (ps: P2[]): P2 => [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length];
  const mFull = $derived(mean(draws.full));
</script>

<Widget
  title="200 datasets, 200 estimates: unbiased and as tight as possible"
  onreset={() => {
    sigma = 1;
    truth = 'linear';
    showHalf = 'yes';
  }}
>
  <div class="mx-auto max-w-xl">
  <Plot x={[-1, 3]} y={[-1.5, 2.5]} width={560} height={420} xLabel="ŵ₁" yLabel="ŵ₂" label="Estimates from repeated datasets for full-data and half-data least squares, with their covariance ellipses">
    {#if showHalf === 'yes'}
      <Dots points={draws.half} concept="muted" r={2.2} hollow opacity={0.7} />
      <Region points={covarianceEllipse(covHalf, W, 2)} concept="muted" fill={false} dash="5 4" />
    {/if}
    <Dots points={draws.full} concept="est" r={2.2} opacity={0.75} />
    <Region points={covarianceEllipse(covFull, W, 2)} concept="est" fill={false} strokeWidth={2.2} />
    <Dots points={[W]} concept="truth" r={6} />
    <Dots points={[mFull]} concept="est" r={4} hollow />
  </Plot>
  </div>
  {#snippet controls()}
    <Slider label="noise σ" bind:value={sigma} min={0.3} max={2} step={0.05} />
    <Segmented label="Show half-data estimator" bind:value={showHalf} options={[{ value: 'yes', label: 'with half-data OLSE' }, { value: 'no', label: 'full data only' }]} />
    <Segmented label="Truth" bind:value={truth} options={[{ value: 'linear', label: 'linear truth' }, { value: 'curved', label: 'curved truth' }]} />
    <button type="button" onclick={() => seed++} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Draw 200 new datasets</button>
  {/snippet}
  {#snippet caption()}
    Each blue dot is the OLSE (ŵ₁, ŵ₂) from one dataset with the same inputs and fresh noise; the green dot is the true w* = (1, 0.5) and the hollow
    blue dot is the average estimate ({mFull[0].toFixed(2)}, {mFull[1].toFixed(2)}). The solid ellipse is σ²(XᵀX)⁻¹ at two standard deviations. Grey:
    least squares on only half the rows – also unbiased, also linear in y, but wider, as Gauss–Markov predicts. With a curved truth the cloud's centre
    leaves w*: the linear fit is now biased.
  {/snippet}
</Widget>
