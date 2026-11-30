<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { mean, normalPdf, variance } from '../../../lib/math/estimation';
  import { covarianceEllipse, type Sym2 } from '../../../lib/math/geometry2d';
  import { rng } from '../../../lib/math/rng';

  /**
   * M2.8: fit the Gaussian model N(μ, s) (s = σ²) by maximum likelihood to data from a truth that may lie
   * outside the family. The KL-closest model matches mean m and variance v. Over many repetitions,
   * √n(μ̂ − m, ŝ − v) spreads like the sandwich J⁻¹IJ⁻¹ = [[v, μ₃], [μ₃, μ₄ − v²]], not like the model's
   * own 1/I = diag(v, 2v²); the two agree when the truth is Gaussian.
   */
  type Truth = 'gauss' | 'exp' | 't';
  const TRUTH: Record<Truth, { label: string; m: number; v: number; m3: number; m4: number; pdf: (x: number) => number; x: [number, number] }> = {
    gauss: { label: 'Gaussian (model correct)', m: 0, v: 1, m3: 0, m4: 3, pdf: (x) => normalPdf(x, 0, 1), x: [-4, 4] },
    exp: { label: 'exponential (skewed)', m: 1, v: 1, m3: 2, m4: 9, pdf: (x) => (x >= 0 ? Math.exp(-x) : 0), x: [-2, 6] },
    t: {
      label: 'Student t, 5 d.o.f. (heavy tails)',
      m: 0,
      v: 1,
      m3: 0,
      m4: 9,
      // t₅ rescaled to variance 1: X = √(3/5) T
      pdf: (x) => {
        const t = x / Math.sqrt(0.6);
        return (8 / (3 * Math.PI * Math.sqrt(5))) * (1 + (t * t) / 5) ** -3 / Math.sqrt(0.6);
      },
      x: [-4, 4],
    },
  };
  const N_LIST = [5, 10, 20, 50, 100, 500];
  const R = 700;
  let truth = $state<Truth>('exp');
  let idx = $state(3);
  const n = $derived(N_LIST[idx]!);
  const T = $derived(TRUTH[truth]);

  function draw(g: ReturnType<typeof rng>, kind: Truth): number {
    if (kind === 'gauss') return g.normal();
    if (kind === 'exp') return -Math.log(1 - g.uniform());
    let chi = 0;
    for (let k = 0; k < 5; k++) chi += g.normal() ** 2;
    return (g.normal() / Math.sqrt(chi / 5)) * Math.sqrt(0.6);
  }
  const cloud = $derived.by(() => {
    const g = rng(31);
    return Array.from({ length: R }, () => {
      const xs = Array.from({ length: n }, () => draw(g, truth));
      const mu = mean(xs);
      const s = variance(xs); // the MLE divides by n
      return [Math.sqrt(n) * (mu - T.m), Math.sqrt(n) * (s - T.v)] as [number, number];
    });
  });
  const sandwich = $derived<Sym2>([
    [T.v, T.m3],
    [T.m3, T.m4 - T.v ** 2],
  ]);
  const naive: Sym2 = [
    [1, 0],
    [0, 2],
  ];
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 400), easing: cubicOut };
  const cloudT = Tween.of(() => cloud, motion);
  const sandT = Tween.of(() => sandwich, motion);
  const emp = $derived.by(() => {
    const a = cloud.map((c) => c[0]);
    const b = cloud.map((c) => c[1]);
    const ma = mean(a);
    const mb = mean(b);
    const cov = a.reduce((s, v, i) => s + (v - ma) * (b[i]! - mb), 0) / a.length;
    return { va: variance(a), vb: variance(b), cov };
  });
  const fmt = (v: number) => v.toFixed(2);
</script>

<Widget
  title="The MLE under a wrong model: the sandwich covariance"
  onreset={() => {
    truth = 'exp';
    idx = 3;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">√n (θ̂ − θ₀) over {R} repetitions, n = {n}</p>
      <Plot x={[-4, 4]} y={[-8, 12]} yTickValues={[-5, 0, 5, 10]} width={560} height={420} xLabel="√n (μ̂ − m)" yLabel="√n (σ̂² − v)" label="Scatter of the rescaled maximum likelihood estimates with the sandwich ellipse and the ellipse the model predicts">
        <Dots points={cloudT.current} concept="est" r={2} opacity={0.4} />
        <Line points={covarianceEllipse(naive, [0, 0], 2)} concept="muted" width={2} dash="6 4" />
        <Line points={[[-0.3, -3.2]]} concept="muted" label="model's 1/I" labelDx={-100} />
        <Line points={covarianceEllipse(sandT.current, [0, 0], 2)} concept="est" width={2.5} />
        <Line points={[[1.2, 2 * Math.sqrt(sandT.current[1][1]) + 0.6]]} concept="est" label="sandwich J⁻¹ I J⁻¹" />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">truth and the closest Gaussian</p>
      <Plot x={T.x} y={[0, 1.05]} width={420} height={420} xLabel="x" label="Density of the true distribution and of the Gaussian closest to it in Kullback–Leibler divergence">
        <Line fn={T.pdf} samples={300} concept="truth" width={2.5} />
        <Line points={[[T.x[0] + 0.55 * (T.x[1] - T.x[0]), 0.92]]} concept="truth" label="truth p(x | θ*)" />
        <Line fn={(x) => normalPdf(x, T.m, T.v)} samples={200} concept="est" width={2} dash="6 4" />
        <Line points={[[T.x[0] + 0.55 * (T.x[1] - T.x[0]), 0.8]]} concept="est" label="N(m, v), min KL" />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Segmented
      label="True distribution"
      bind:value={truth}
      options={[
        { value: 'gauss', label: 'Gaussian' },
        { value: 'exp', label: 'skewed' },
        { value: 't', label: 'heavy-tailed' },
      ]}
    />
    <Slider label="sample size n" bind:value={idx} min={0} max={N_LIST.length - 1} step={1} format={(v) => String(N_LIST[Math.round(v)])} concept="data" />
  {/snippet}
  {#snippet caption()}
    Truth: {T.label}; model: N(μ, σ²), fitted by maximum likelihood. Empirical covariance of the cloud: variances <span class="font-mono">{fmt(emp.va)}</span> and
    <span class="font-mono">{fmt(emp.vb)}</span>, covariance <span class="font-mono">{fmt(emp.cov)}</span>; sandwich: {fmt(sandwich[0][0])}, {fmt(sandwich[1][1])},
    {fmt(sandwich[0][1])}; the model's own 1/I claims 1, 2, 0. {truth === 'gauss'
      ? 'The truth is in the family: J = I and the two ellipses coincide.'
      : 'The truth is outside the family: the model still converges to its closest member, but with the sandwich spread – the dashed ellipse is overconfident.'}
    The ellipses cover two standard deviations; for small n the cloud has not yet reached its Gaussian limit.
  {/snippet}
</Widget>
