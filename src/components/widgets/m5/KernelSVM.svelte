<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import GridShade from '../../plot/GridShade.svelte';
  import { circles, twoClouds, xor } from '../../../lib/data/m5';
  import { contour, linearKernel, polyKernel, rbfKernel, smo, type Kern, type P2 } from '../../../lib/math/svm';

  /**
   * M5.8: kernel SVM on data no line separates. The decision function Σ αᵢyᵢK(xᵢ, x) + b is evaluated on a
   * grid; marching squares traces f = 0 (boundary) and f = ±1 (street). Shaded: where the SVM predicts +1.
   */
  const DATA = { circles: circles(), xor: xor(), clouds: twoClouds(60, 2.6, 21, 0.75) };
  let set = $state<keyof typeof DATA>('circles');
  let kind = $state<'lin' | 'poly' | 'rbf'>('rbf');
  let logGamma = $state(0);
  let logC = $state(0);
  const gamma = $derived(10 ** logGamma);
  const C = $derived(10 ** logC);
  const D = $derived(DATA[set]);
  const k = $derived<Kern>(kind === 'lin' ? linearKernel : kind === 'poly' ? polyKernel(2, 1, 1) : rbfKernel(gamma));
  const fit = $derived(smo(D.x, D.y, k, C, 1e-4, 8000));
  const GX = Array.from({ length: 61 }, (_, i) => -2.5 + i / 12);
  const vals = $derived(GX.map((yv) => GX.map((xv) => fit.f([xv, yv]))));
  const seg = (level: number) => contour(vals, GX, GX, level);
  const acc = $derived(D.x.filter((p, i) => Math.sign(fit.f(p)) === D.y[i]).length);
  const nsv = $derived(fit.alpha.filter((a) => a > 1e-7).length);
</script>

<Widget
  title="Kernel SVM: a straight street in feature space, a curved one in input space"
  onreset={() => {
    set = 'circles';
    kind = 'rbf';
    logGamma = 0;
    logC = 0;
  }}
>
  <div class="mx-auto max-w-2xl">
    <Plot x={[-2.5, 2.5]} y={[-2.5, 2.5]} width={560} height={540} xLabel="x₁" yLabel="x₂" label="Two-class data, the kernel SVM decision boundary, its margins and the support vectors">
      <GridShade xs={GX} ys={GX} values={vals} />
      {#each seg(1) as s, i (`p${i}`)}
        <Line points={s} concept="est" width={1.2} dash="4 3" />
      {/each}
      {#each seg(-1) as s, i (`m${i}`)}
        <Line points={s} concept="est" width={1.2} dash="4 3" />
      {/each}
      {#each seg(0) as s, i (`z${i}`)}
        <Line points={s} concept="est" width={2.6} />
      {/each}
      <Dots points={D.x.filter((_, i) => fit.alpha[i]! > 1e-7)} concept="est" r={8} hollow />
      <Dots points={D.x.filter((_, i) => D.y[i] === 1)} concept="data" r={3.8} />
      <Dots points={D.x.filter((_, i) => D.y[i] === -1)} concept="data" r={3.8} hollow />
    </Plot>
  </div>
  {#snippet controls()}
    <Segmented label="Data" bind:value={set} options={[{ value: 'circles', label: 'circles' }, { value: 'xor', label: 'XOR' }, { value: 'clouds', label: 'two clouds' }]} />
    <Segmented label="Kernel" bind:value={kind} options={[{ value: 'lin', label: 'linear' }, { value: 'poly', label: 'polynomial (xᵀx′ + 1)²' }, { value: 'rbf', label: 'RBF' }]} />
    {#if kind === 'rbf'}<Slider label="log₁₀ γ" bind:value={logGamma} min={-1.5} max={2} step={0.05} format={(v) => v.toFixed(2)} />{/if}
    <Slider label="log₁₀ C" bind:value={logC} min={-1} max={3} step={0.05} format={(v) => v.toFixed(2)} />
  {/snippet}
  {#snippet caption()}
    Training accuracy {acc}/{D.x.length}, {nsv} support vectors (ringed). The prediction Σ αᵢyᵢK(xᵢ, x) + b is a weighted vote of the support vectors, each voting for its
    label with weight αᵢ times its similarity to x. {kind === 'lin'
      ? 'A linear kernel can only draw a straight line – hopeless for circles and XOR.'
      : kind === 'poly'
        ? 'The degree-2 polynomial kernel is a straight line in the features (x₁², √2 x₁x₂, x₂², …): a conic in the plane.'
        : gamma < 0.3
          ? 'Small γ: every point resembles many others, the boundary is very smooth – underfitting looms.'
          : gamma > 20
            ? 'Large γ: each point resembles only itself, the SVM draws islands around the training points – overfitting.'
            : 'Moderate γ: the boundary follows the data without memorising it.'}
    Shaded: predicted +1. Filled dots: class +1; hollow: class −1.
  {/snippet}
</Widget>
