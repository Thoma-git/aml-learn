<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { mean, normalPdf, variance } from '../../../lib/math/estimation';
  import { rng } from '../../../lib/math/rng';

  /**
   * M2.6: Gaussian mean with known σ. Left: log-likelihood curves of several datasets and their slopes
   * (scores) at the true θ₀ = 0. Right: the score at θ₀ over many datasets – mean 0, variance Iₙ = n/σ².
   * The same number is the curvature of every curve on the left.
   */
  const R = 2000;
  const SHOWN = 8;
  let n = $state(10);
  let sigma = $state(1);

  // standard normal draws, reused for every n and σ so the pictures morph
  const g = rng(17);
  const Z = Array.from({ length: R }, () => Array.from({ length: 50 }, () => g.normal()));
  const ybars = $derived(Z.map((z) => (sigma * z.slice(0, n).reduce((s, v) => s + v, 0)) / n));
  const scores = $derived(ybars.map((yb) => (n * yb) / sigma ** 2));
  const In = $derived(n / sigma ** 2);

  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 350), easing: cubicOut };
  const shown = Tween.of(() => ybars.slice(0, SHOWN), motion);
  const InT = Tween.of(() => In, motion);
  const curve = (yb: number) => (m: number) => (-InT.current * (m - yb) ** 2) / 2;
  const tangent = (yb: number): [number, number][] => {
    const slope = InT.current * yb; // ℓ′(0) = n(ȳ − 0)/σ²
    const y0 = curve(yb)(0);
    const h = 0.18;
    return [
      [-h, y0 - h * slope],
      [h, y0 + h * slope],
    ];
  };

  const half = $derived(4 * Math.sqrt(InT.current));
  const BINS = 48;
  const edges = $derived(Array.from({ length: BINS + 1 }, (_, i) => -half + (2 * half * i) / BINS));
  const heights = $derived.by(() => {
    const w = (2 * half) / BINS;
    const h = new Array(BINS).fill(0);
    for (const s of scores) {
      const b = Math.floor((s + half) / w);
      if (b >= 0 && b < BINS) h[b]++;
    }
    return h.map((c) => c / (R * w));
  });
  const peak = $derived(1 / Math.sqrt(2 * Math.PI * InT.current));
</script>

<Widget name="fisher-score" state={{ n, sigma }}
  title="Score and Fisher information: slope and curvature of the log-likelihood"
  onreset={() => {
    n = 10;
    sigma = 1;
  }}
>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">ℓ(μ) − max ℓ for {SHOWN} datasets; slopes at θ₀ = 0</p>
      <Plot x={[-2, 2]} y={[-8, 0.6]} width={480} height={300} xLabel="μ" yLabel="log-likelihood" label="Log-likelihood curves of several datasets with their slopes at the true mean">
        <Line points={[[0, -8], [0, 0.6]]} concept="truth" width={1.5} label="θ₀" labelDx={4} labelDy={10} />
        {#each shown.current as yb, k (k)}
          <Line fn={curve(yb)} concept="lik" width={1.6} opacity={0.75} />
          <Line points={tangent(yb)} concept="muted" width={2.2} />
        {/each}
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">score Λ = ∂ℓ/∂μ at θ₀, over {R} datasets</p>
      <Plot x={[-half, half]} y={[0, peak * 1.35]} width={480} height={300} xLabel="score at θ₀" label="Histogram of the score at the true mean, with the normal density of variance n over sigma squared">
        <Histogram {edges} {heights} concept="lik" opacity={0.45} />
        <Line fn={(s) => normalPdf(s, 0, InT.current)} concept="lik" width={2} />
        <Line points={[[half * 0.3, peak * 1.02]]} concept="lik" label="N(0, Iₙ)" />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Slider label="sample size n" bind:value={n} min={1} max={50} step={1} format={(v) => v.toFixed(0)} concept="data" />
    <Slider label="noise σ" bind:value={sigma} min={0.5} max={2} step={0.05} format={(v) => v.toFixed(2)} />
  {/snippet}
  {#snippet caption()}
    Fisher information Iₙ = n/σ² = <span class="font-mono">{In.toPrecision(3)}</span>. Over the datasets the score has mean
    <span class="font-mono">{mean(scores).toFixed(2)}</span> (theory 0) and variance <span class="font-mono">{variance(scores).toPrecision(3)}</span> (theory Iₙ). On the
    left every curve is the parabola −(Iₙ/2)(μ − Ȳ)²: its curvature is the same Iₙ. More data or less noise: sharper curves, steeper slopes, more information.
  {/snippet}
</Widget>
