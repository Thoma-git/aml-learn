<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { expPdf, gaussPdf, laplaceMixture, laplacePdf } from '../../../lib/math/maxent';

  /**
   * M6.6: pick the constraints, see the max-ent density and competitors that satisfy the same constraints
   * with less entropy. Random variance: the Laplace density as an average of Gaussians whose variance is
   * exponentially distributed (dots: numerical mixture). Log scale shows the tails: parabola vs straight lines.
   */
  type Mode = 'exp' | 'gauss' | 'laplace';
  let mode = $state<Mode>('exp');
  let scale = $state<'lin' | 'log'>('lin');
  let mu = $state(1.5);
  let sigma = $state(1);
  let delta = $state(1);
  const GAMMA_EULER = 0.5772156649;
  type Pt = [number, number];
  const XE = Array.from({ length: 401 }, (_, i) => i * 0.02);
  const XG = Array.from({ length: 481 }, (_, i) => -6 + i * 0.025);
  const uniformPdf = (a: number, b: number) => (x: number) => (x >= a && x <= b ? 1 / (b - a) : 0);
  const gammaPdf = (theta: number) => (x: number) => (x <= 0 ? 0 : (x / (theta * theta)) * Math.exp(-x / theta));
  const curve = (xs: number[], f: (x: number) => number): Pt[] => xs.map((x) => [x, f(x)] as Pt).filter((q) => scale === 'lin' || q[1] > 1e-5);
  const QUANT = [0.1, 0.3, 0.5, 0.7, 0.9];

  const view = $derived.by(() => {
    if (mode === 'exp') {
      const t = mu / 2;
      return {
        xs: XE,
        xd: [0, 8] as Pt,
        main: { f: (x: number) => expPdf(x, mu), name: 'exponential', H: 1 + Math.log(mu) },
        others: [
          { f: gammaPdf(t), name: 'gamma (shape 2)', H: 2 + Math.log(t) - (1 - GAMMA_EULER), dash: '2 3' },
          { f: uniformPdf(0, 2 * mu), name: `uniform on [0, ${(2 * mu).toFixed(1)}]`, H: Math.log(2 * mu), dash: '6 4' },
        ],
        constraint: `X ≥ 0, E[X] = μ = ${mu.toFixed(2)}`,
      };
    }
    if (mode === 'gauss') {
      const w = Math.sqrt(12) * sigma;
      const d = sigma / Math.SQRT2;
      return {
        xs: XG,
        xd: [-6, 6] as Pt,
        main: { f: (x: number) => gaussPdf(x, sigma), name: 'Gaussian', H: 0.5 * Math.log(2 * Math.PI * Math.E * sigma * sigma) },
        others: [
          { f: (x: number) => laplacePdf(x, d), name: 'Laplace', H: 1 + Math.log(2 * d), dash: '2 3' },
          { f: uniformPdf(-w / 2, w / 2), name: 'uniform', H: Math.log(w), dash: '6 4' },
        ],
        constraint: `E[X] = 0, E[X²] = σ² = ${(sigma * sigma).toFixed(2)}`,
      };
    }
    const s = Math.SQRT2 * delta;
    return {
      xs: XG,
      xd: [-6, 6] as Pt,
      main: { f: (x: number) => laplacePdf(x, delta), name: 'Laplace', H: 1 + Math.log(2 * delta) },
      others: [{ f: (x: number) => gaussPdf(x, s), name: 'Gaussian, same variance', H: 0.5 * Math.log(2 * Math.PI * Math.E * s * s), dash: '6 4' }],
      constraint: `X | σ² ~ N(0, σ²), E[σ²] = 2Δ² = ${(2 * delta * delta).toFixed(2)}`,
    };
  });
  // variances at the quantiles of the max-ent (exponential) variance density, mean 2Δ²
  const comps = $derived(QUANT.map((u) => Math.sqrt(-2 * delta * delta * Math.log(1 - u))));
  const mixDots = $derived(mode === 'laplace' ? Array.from({ length: 25 }, (_, i) => -6 + i * 0.5).map((x) => [x, laplaceMixture(x, delta, 600)] as Pt).filter((q) => scale === 'lin' || q[1] > 1e-5) : []);
  const ymax = $derived(Math.max(...view.xs.map(view.main.f)) * 1.15);
  const label = (f: (x: number) => number, x: number, text: string, dx = 6, dy = -6) => {
    const xc = Math.min(Math.max(x, view.xd[0] + 0.3), view.xd[1] - 0.3);
    return { p: [[xc, f(xc)]] as Pt[], text, dx, dy };
  };
  const lg = $derived(scale === 'log');
  const labels = $derived(
    mode === 'exp'
      ? [
          label(view.main.f, lg ? 6.2 : 0.25 * mu, 'exponential', lg ? -40 : 8, lg ? -10 : -4),
          label(view.others[0]!.f, lg ? 4.2 : 1.6 * mu, 'gamma', lg ? -48 : 6, lg ? 14 : -8),
          label(view.others[1]!.f, lg ? 0.8 : 1.9 * mu, 'uniform', lg ? -10 : -30, -8),
        ]
      : mode === 'gauss'
        ? [
            label(view.main.f, lg ? -3.3 * sigma : 0.9 * sigma, 'Gaussian', lg ? 8 : 8, lg ? 0 : -4),
            label(view.others[0]!.f, lg ? -4.8 * sigma : 0.15, 'Laplace', lg ? -20 : 8, -10),
            label(view.others[1]!.f, lg ? 0.6 * sigma : -1.6 * sigma, 'uniform', lg ? 8 : -20, -8),
          ]
        : [
            label(view.main.f, lg ? -4.6 * delta : 0.3 * delta, 'Laplace', lg ? -20 : 8, lg ? -12 : -6),
            label(view.others[0]!.f, lg ? -3.2 * delta : -1.4 * delta, 'Gaussian', lg ? 8 : -70, lg ? 4 : -6),
          ],
  );
</script>

<Widget
  title="Constraints in, distribution out: the classic maximum-entropy densities"
  onreset={() => {
    mode = 'exp';
    scale = 'lin';
    mu = 1.5;
    sigma = 1;
    delta = 1;
  }}
>
  <div class="mx-auto max-w-2xl">
    <p class="mb-1 text-center text-sm">constraints: {view.constraint}</p>
    {#key `${mode}-${scale}`}
      <Plot
        x={view.xd}
        y={scale === 'lin' ? [0, ymax] : [1e-4, 3]}
        yLog={scale === 'log'}
        yTickValues={scale === 'log' ? [1e-4, 1e-3, 1e-2, 0.1, 1] : undefined}
        width={620}
        height={330}
        xLabel="x"
        yLabel="density"
        label="Maximum-entropy density and competitors that satisfy the same constraints"
      >
        {#if mode === 'laplace'}
          {#each comps as s, i (i)}
            <Line points={curve(view.xs, (x) => gaussPdf(x, s) / QUANT.length)} concept="prior" width={1} opacity={0.6} />
          {/each}
          <Dots points={mixDots} concept="post" r={3} hollow />
        {/if}
        {#each view.others as o (o.name)}
          <Line points={curve(view.xs, o.f)} concept="muted" width={1.6} dash={o.dash} />
        {/each}
        <Line points={curve(view.xs, view.main.f)} concept="post" width={2.6} />
        {#each labels as l (l.text)}
          {#if l.p[0]![1] > (lg ? 1e-4 : 0) && l.p[0]![0] >= view.xd[0] && l.p[0]![0] <= view.xd[1]}
            <Line points={l.p} concept={l.text === view.main.name ? 'post' : 'muted'} label={l.text} labelDx={l.dx} labelDy={l.dy} />
          {/if}
        {/each}
      </Plot>
    {/key}
  </div>
  {#snippet controls()}
    <Segmented
      label="Constraints"
      bind:value={mode}
      options={[
        { value: 'exp', label: 'fix the mean on [0, ∞)' },
        { value: 'gauss', label: 'fix mean and variance on ℝ' },
        { value: 'laplace', label: 'random variance' },
      ]}
    />
    {#if mode === 'exp'}
      <Slider label="mean μ" bind:value={mu} min={0.5} max={3} step={0.05} format={(v) => v.toFixed(2)} />
    {:else if mode === 'gauss'}
      <Slider label="standard deviation σ" bind:value={sigma} min={0.5} max={2} step={0.05} format={(v) => v.toFixed(2)} />
    {:else}
      <Slider label="scale Δ" bind:value={delta} min={0.5} max={2} step={0.05} format={(v) => v.toFixed(2)} />
    {/if}
    <Segmented label="Density scale" bind:value={scale} options={[{ value: 'lin', label: 'linear' }, { value: 'log', label: 'log (tails)' }]} />
  {/snippet}
  {#snippet caption()}
    Entropy (nats): <b class="text-c-post">{view.main.name} {view.main.H.toFixed(3)}</b>{#each view.others as o (o.name)}; {o.name} {o.H.toFixed(3)}{/each}.
    {#if mode === 'exp'}
      All three have mean μ on [0, ∞); the exponential spreads its mass most evenly given that – and has the largest entropy, 1 + log μ.
    {:else if mode === 'gauss'}
      All three have mean 0 and variance σ²; the Gaussian has the largest entropy, ½ log(2πeσ²). On the log scale it is a parabola: its tails fall fastest.
    {:else}
      Thin orange curves: Gaussians with variances at the 10, 30, 50, 70 and 90 % points of the exponential variance density, each weighted ⅕. Their average over all variances
      (rings, computed numerically) is exactly the Laplace density e^(−|x|/Δ)/(2Δ). On the log scale the Laplace density is two straight lines: heavier tails than the
      Gaussian with the same variance, which is why it tolerates outliers.
    {/if}
  {/snippet}
</Widget>
