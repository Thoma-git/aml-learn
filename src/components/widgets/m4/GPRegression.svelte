<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Area from '../../plot/Area.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import ClickLayer from '../../plot/ClickLayer.svelte';
  import { expKernel, gaussSamples, gpPosterior, gpPosteriorCov, normals, periodic, rbf, type Kernel } from '../../../lib/math/gp';
  import { rng } from '../../../lib/math/rng';

  /**
   * M4.9 key widget: GP regression. Click to add observations; the posterior mean, a ±2σ band and three
   * posterior samples follow. The band shows the latent f by default, or a new noisy measurement y.
   */
  const START: [number, number][] = [
    [-2.4, -0.5],
    [-1.3, 0.8],
    [-0.4, 0.3],
    [1.1, 1.1],
    [2.2, -0.4],
  ];
  const g = rng(3);
  const POOL = Array.from({ length: 30 }, () => -3.6 + 7.2 * g.uniform()).map((x) => [x, Math.sin(1.3 * x) + 0.2 * g.normal()] as [number, number]);
  const GRID = Array.from({ length: 121 }, (_, i) => -4 + i / 15);
  const Z = normals(3, GRID.length, 6);

  let pts = $state<[number, number][]>([...START]);
  let next = $state(0);
  let kind = $state<'rbf' | 'exp' | 'per'>('rbf');
  let ell = $state(0.8);
  let sf = $state(1);
  let sn = $state(0.1);
  let band = $state<'f' | 'y'>('f');
  const k = $derived.by((): Kernel => (kind === 'rbf' ? rbf(ell, sf * sf) : kind === 'exp' ? expKernel(ell, sf * sf) : periodic(ell, 2.5, sf * sf)));
  const xs = $derived(pts.map((p) => p[0]));
  const ys = $derived(pts.map((p) => p[1]));
  const post = $derived(gpPosterior(k, xs, ys, sn * sn, GRID));
  const sd = $derived(post.varF.map((v) => Math.sqrt(v + (band === 'y' ? sn * sn : 0))));
  const samples = $derived(gaussSamples(post.mean, gpPosteriorCov(k, xs, sn * sn, GRID), Z) ?? []);
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 350), easing: cubicOut };
  const view = Tween.of(() => ({ m: post.mean, lo: post.mean.map((m, i) => m - 2 * sd[i]!), hi: post.mean.map((m, i) => m + 2 * sd[i]!), s: samples }), motion);
  const farSd = $derived(Math.sqrt(k(100, 100) + (band === 'y' ? sn * sn : 0)));

  function addNext() {
    pts = [...pts, POOL[next % POOL.length]!];
    next++;
  }
</script>

<Widget
  title="Gaussian-process regression: click to add observations"
  onreset={() => {
    pts = [...START];
    next = 0;
    kind = 'rbf';
    ell = 0.8;
    sf = 1;
    sn = 0.1;
    band = 'f';
  }}
>
  <Plot x={[-4, 4]} y={[-3, 3]} width={760} height={360} xLabel="x" yLabel="f(x)" label="Observations, the GP posterior mean, a two-standard-deviation band and three posterior samples">
    <ClickLayer onadd={(x, y) => (pts = [...pts, [x, y]])} />
    <Area xs={GRID} lower={view.current.lo} upper={view.current.hi} concept="post" opacity={0.16} />
    {#each view.current.s as s, i (i)}
      <Line points={GRID.map((x, j) => [x, s[j]!] as [number, number])} concept="post" width={1} opacity={0.45} />
    {/each}
    <Line points={GRID.map((x, j) => [x, view.current.m[j]!] as [number, number])} concept="post" width={3} />
    <Line points={[[-3.9, 2.75]]} concept="post" label={`posterior mean ± 2σ (${band === 'f' ? 'latent f' : 'new measurement y'})`} />
    <Dots points={pts} concept="data" r={4.5} />
  </Plot>
  {#snippet controls()}
    <button type="button" onclick={addNext} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Add an observation</button>
    <button type="button" onclick={() => (pts = pts.slice(0, -1))} disabled={!pts.length} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Remove last</button>
    <button type="button" onclick={() => (pts = [])} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Clear</button>
    <Segmented label="Kernel" bind:value={kind} options={[{ value: 'rbf', label: 'RBF' }, { value: 'exp', label: 'exponential' }, { value: 'per', label: 'periodic' }]} />
    <Segmented label="Band for" bind:value={band} options={[{ value: 'f', label: 'f(x)' }, { value: 'y', label: 'new y' }]} />
    <Slider label="lengthscale ℓ" bind:value={ell} min={0.1} max={4} log />
    <Slider label="signal σ_f" bind:value={sf} min={0.2} max={2} log />
    <Slider label="noise σ_n" bind:value={sn} min={0.01} max={1.5} log concept="data" />
  {/snippet}
  {#snippet caption()}
    {pts.length} observation{pts.length === 1 ? '' : 's'}. Mean kᵀ(K + σ_n²I)⁻¹y, variance k(x, x) − kᵀ(K + σ_n²I)⁻¹k{band === 'y' ? ' + σ_n²' : ''}. The band pinches near the data and
    reopens to ±2σ = ±{(2 * farSd).toFixed(2)} far away, where k ≈ 0 and the prior returns. Raise σ_n to σ_f and the mean stops passing through the points; the band
    no longer pinches. Thin lines: posterior samples – functions consistent with the data. Click anywhere in the plot to add a point.
  {/snippet}
</Widget>
