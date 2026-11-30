<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { expKernel, gaussSamples, gram, linearK, normals, rbf, type Kernel } from '../../../lib/math/gp';
  import { covarianceEllipse, type Sym2 } from '../../../lib/math/geometry2d';

  /**
   * M4.8: two inputs x₁, x₂ and the joint Gaussian of their outputs (y₁, y₂) under a GP prior with noise.
   * Close inputs → tilted ellipse (strong correlation). Observing y₁ slices the ellipse: the conditional
   * mean ρ(s₂/s₁)y₁ moves with y₁, the conditional width s₂√(1 − ρ²) does not (worked example in M4.9).
   */
  const KERNELS: Record<string, { label: string; k: (ell: number) => Kernel }> = {
    rbf: { label: 'RBF', k: (l) => rbf(l) },
    exp: { label: 'exponential', k: (l) => expKernel(l) },
    lin: { label: 'linear 1 + xz', k: () => linearK(1) },
  };
  let kind = $state('rbf');
  let ell = $state(1);
  let sn = $state(0.2);
  let x1 = $state(-0.6);
  let x2 = $state(0.4);
  let y1 = $state(1.2);
  const k = $derived(KERNELS[kind]!.k(ell));
  const s1sq = $derived(k(x1, x1) + sn * sn);
  const s2sq = $derived(k(x2, x2) + sn * sn);
  const c12 = $derived(k(x1, x2));
  const rho = $derived(c12 / Math.sqrt(s1sq * s2sq));
  const S = $derived<Sym2>([
    [s1sq, c12],
    [c12, s2sq],
  ]);
  const condMean = $derived((c12 / s1sq) * y1);
  const condSd = $derived(Math.sqrt(Math.max(s2sq * (1 - rho * rho), 0)));
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 300), easing: cubicOut };
  const ST = Tween.of(() => S, motion);

  const GRID = Array.from({ length: 121 }, (_, i) => -3 + i / 20);
  const Z = normals(4, GRID.length, 8);
  const samples = $derived(gaussSamples(GRID.map(() => 0), gram(k, GRID), Z) ?? []);
  const R = $derived(kind === 'lin' ? 4.5 : 3);
</script>

<Widget
  title="Two inputs, two outputs: the kernel sets their correlation"
  onreset={() => {
    kind = 'rbf';
    ell = 1;
    sn = 0.2;
    x1 = -0.6;
    x2 = 0.4;
    y1 = 1.2;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">prior samples f(x); drag the inputs x₁ and x₂</p>
      <Plot x={[-3, 3]} y={[-R, R]} width={560} height={320} xLabel="x" label="Samples from the GP prior with two draggable inputs">
        {#each samples as s, i (i)}
          <Line points={GRID.map((g, j) => [g, s[j]!] as [number, number])} concept="prior" width={1.4} opacity={0.6} />
        {/each}
        <Line points={[[x1, -R], [x1, R]]} concept="data" width={1} dash="3 3" />
        <Line points={[[x2, -R], [x2, R]]} concept="data" width={1} dash="3 3" />
        <Handle bind:x={x1} y={-R * 0.85} axis="x" concept="data" label="input x₁" valuetext={`x₁ = ${x1.toFixed(2)}`} step={[0.05, 1]} />
        <Handle bind:x={x2} y={-R * 0.85} axis="x" concept="data" label="input x₂" valuetext={`x₂ = ${x2.toFixed(2)}`} step={[0.05, 1]} />
        <Line points={[[x1 + 0.08, -R * 0.68]]} concept="data" label="x₁" />
        <Line points={[[x2 + 0.08, -R * 0.68]]} concept="data" label="x₂" />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">joint density of (y₁, y₂): 1σ and 2σ ellipses</p>
      <Plot x={[-3.5, 3.5]} y={[-3.5, 3.5]} width={360} height={360} xLabel="y₁" yLabel="y₂" label="Covariance ellipses of the two outputs and the conditional distribution of y2 given y1">
        <Line points={covarianceEllipse(ST.current, [0, 0], 1)} concept="prior" width={2} />
        <Line points={covarianceEllipse(ST.current, [0, 0], 2)} concept="prior" width={1.2} dash="5 4" />
        <Line points={[[-3.5, (-3.5 * c12) / s1sq], [3.5, (3.5 * c12) / s1sq]]} concept="muted" width={1} dash="2 3" />
        <Line points={[[y1, condMean - 2 * condSd], [y1, condMean + 2 * condSd]]} concept="post" width={5} opacity={0.45} />
        <Dots points={[[y1, condMean]]} concept="post" r={5} />
        <Line points={[[y1 + 0.12, condMean]]} concept="post" label="y₂ | y₁" />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Kernel" bind:value={kind} options={Object.entries(KERNELS).map(([value, v]) => ({ value, label: v.label }))} />
    {#if kind !== 'lin'}<Slider label="lengthscale ℓ" bind:value={ell} min={0.2} max={3} log />{/if}
    <Slider label="noise σ_n" bind:value={sn} min={0.01} max={1} log />
    <Slider label="observed y₁" bind:value={y1} min={-3} max={3} step={0.05} format={(v) => v.toFixed(2)} concept="post" />
  {/snippet}
  {#snippet caption()}
    Correlation ρ = k(x₁, x₂)/(s₁s₂) = <span class="font-mono">{rho.toFixed(3)}</span>. Move the inputs together and the ellipse tilts towards the diagonal; move them apart
    and it becomes axis-aligned. Observing y₁ = {y1.toFixed(2)} predicts y₂ = ρ(s₂/s₁)y₁ = <span class="font-mono">{condMean.toFixed(2)}</span> with standard deviation
    s₂√(1 − ρ²) = <span class="font-mono">{condSd.toFixed(2)}</span> (vermilion bar: ±2 sd) – the width does not change with y₁. The dotted line is the regression line
    along which the prediction slides. The linear kernel 1 + xz gives random straight lines: Bayesian linear regression.
  {/snippet}
</Widget>
