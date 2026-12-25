<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { alanSizes, ALAN_PRIOR_MEAN } from '../../../lib/data/m2';
  import { gaussianPosterior, mean, normalPdf } from '../../../lib/math/estimation';

  /**
   * M2.2 key widget: Alan's Bayesian update. Prior N(μ₀, τ²), likelihood ∏N(yᵢ | θ, 1),
   * posterior N(θ | n/(n+1)Ȳ + 1/(n+1)·42, 1/(n+1)) for the default prior.
   */
  const ALL = alanSizes(50);
  let n = $state(10);
  let mu0 = $state(ALAN_PRIOR_MEAN);
  let tau2 = $state(1);

  const ys = $derived(ALL.slice(0, n));
  const ybar = $derived(n ? mean(ys) : NaN);
  const post = $derived(gaussianPosterior(ys, mu0, tau2));
  const wData = $derived(n / (n + 1 / tau2));

  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 350), easing: cubicOut };
  const s = Tween.of(
    () => ({ mu0, tau2, pm: post.mean, pv: post.var, yb: n ? ybar : post.mean, lv: n ? 1 / n : 40, top: 1.15 / Math.sqrt(2 * Math.PI * Math.min(post.var, tau2, n ? 1 / n : 99)) }),
    motion,
  );
  const prior = (t: number) => normalPdf(t, s.current.mu0, s.current.tau2);
  const lik = (t: number) => normalPdf(t, s.current.yb, s.current.lv);
  const postPdf = (t: number) => normalPdf(t, s.current.pm, s.current.pv);
  const top = $derived(s.current.top);
  const dotY = $derived(0.035 * top);
  const fmt = (v: number) => v.toFixed(2);
</script>

<Widget name="alan-update" state={{ n, tau2 }}
  title="Alan's Bayesian update: prior × likelihood → posterior"
  onreset={() => {
    n = 10;
    mu0 = ALAN_PRIOR_MEAN;
    tau2 = 1;
  }}
>
  <Plot x={[37, 49]} y={[0, top]} height={300} xLabel="mean shoe size θ" yLabel="density" label="Prior, likelihood and posterior of the mean shoe size θ">
    <Line fn={prior} samples={240} concept="prior" width={2.2} dash="7 4" />
    {#if n > 0}
      <Line fn={lik} samples={400} concept="lik" width={2.2} dash="2 3" />
    {/if}
    <Line fn={postPdf} samples={400} concept="post" width={3} />
    <Line points={[[s.current.mu0, 0], [s.current.mu0, prior(s.current.mu0)]]} concept="prior" width={1} dash="2 3" label="prior" labelDx={-46} labelDy={-12} />
    {#if n > 0}
      <Line points={[[s.current.yb, 0], [s.current.yb, lik(s.current.yb)]]} concept="lik" width={1} dash="2 3" label="likelihood" labelDx={8} labelDy={6} />
    {/if}
    <Line points={[[s.current.pm, 0], [s.current.pm, postPdf(s.current.pm)]]} concept="post" width={1.5} label="posterior" labelDx={8} labelDy={-6} />
    <Dots points={ys.map((y) => [y, dotY] as [number, number])} concept="data" r={3.5} hollow opacity={0.85} />
  </Plot>

  <div class="mt-2 text-sm">
    <p class="mb-1 flex flex-wrap justify-between gap-x-4">
      <span class="text-muted">posterior mean = weight × Ȳ + (1 − weight) × μ₀</span>
      <span><span class="font-semibold text-c-lik">data {(100 * wData).toFixed(0)} %</span> · <span class="font-semibold text-c-prior">prior {(100 * (1 - wData)).toFixed(0)} %</span></span>
    </p>
    <div class="flex h-3 overflow-hidden rounded border border-border" aria-hidden="true">
      <div style={`width: ${100 * wData}%; background: color-mix(in oklab, var(--c-lik) 45%, transparent)`}></div>
      <div class="flex-1" style="background: repeating-linear-gradient(135deg, color-mix(in oklab, var(--c-prior) 55%, transparent) 0 3px, transparent 3px 6px)"></div>
    </div>
  </div>

  {#snippet controls()}
    <Slider label="neighbours n" bind:value={n} min={0} max={50} step={1} format={(v) => v.toFixed(0)} concept="data" />
    <Slider label="prior mean μ₀" bind:value={mu0} min={38} max={46} step={0.1} format={(v) => v.toFixed(1)} concept="prior" />
    <Slider label="prior variance τ²" bind:value={tau2} min={0.05} max={20} log concept="prior" />
  {/snippet}
  {#snippet caption()}
    {#if n === 0}
      No data yet: the posterior is the prior.
    {:else}
      Ȳ = <span class="font-mono">{fmt(ybar)}</span> from {n} neighbour{n === 1 ? '' : 's'}; posterior N(<span class="font-mono">{fmt(post.mean)}</span>,
      <span class="font-mono">{post.var.toPrecision(2)}</span>). The data get weight n / (n + 1/τ²) = <span class="font-mono">{wData.toFixed(3)}</span>{#if tau2 === 1}, i.e.
        n/(n + 1){/if}.
    {/if}
    Hollow dots are the shoe sizes; the likelihood is drawn as a function of θ, rescaled to area 1. Add neighbours and the posterior narrows and slides from the prior mean towards Ȳ; widen the prior and it matters less.
  {/snippet}
</Widget>
