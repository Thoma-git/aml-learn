<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { ALAN_PRIOR_MEAN, ALAN_TEN } from '../../../lib/data/m2';
  import { gaussianPosterior, mean, normalPdf } from '../../../lib/math/estimation';

  /** M2.1: the same ten shoe sizes, read by the three paradigms. */
  type View = 'freq' | 'bayes' | 'slt';
  let view = $state<View>('freq');
  const ys = ALAN_TEN;
  const n = ys.length;
  const ybar = mean(ys);
  const post = gaussianPosterior(ys, ALAN_PRIOR_MEAN, 1);
  const risk = (c: number) => ys.reduce((s, y) => s + (y - c) ** 2, 0) / n;
  const lik = (t: number) => normalPdf(t, ybar, 1 / n);
  const yTop = $derived(view === 'slt' ? 6 : 1.6);

  const text: Record<View, { title: string; out: string }> = {
    freq: { title: 'Frequentist: θ is a fixed unknown', out: `one number, the maximum likelihood estimate θ̂ = Ȳ = ${ybar.toFixed(2)}` },
    bayes: { title: 'Bayesian: θ is a random variable', out: `a distribution, the posterior N(${post.mean.toFixed(2)}, ${post.var.toFixed(3)}), built from the prior N(42, 1)` },
    slt: { title: 'Statistical learning: no likelihood at all', out: `the constant c that minimises the empirical risk (1/n) Σ (yᵢ − c)², here c = ${ybar.toFixed(2)}` },
  };
</script>

<Widget title="Ten shoe sizes, three ways to learn from them">
  <p class="mb-1 text-center text-sm font-semibold">{text[view].title}</p>
  <Plot
    x={[40, 47]}
    y={[0, yTop]}
    height={270}
    xLabel={view === 'slt' ? 'prediction c' : 'mean shoe size θ'}
    yLabel={view === 'slt' ? 'empirical risk' : 'density'}
    label={`Alan's ten shoe sizes, ${text[view].title}`}
  >
    {#if view === 'freq'}
      <Line fn={lik} samples={300} concept="lik" width={2} dash="2 3" />
      <Line points={[[ybar + 0.4, 0.9]]} concept="lik" label="likelihood (rescaled)" />
      <Line points={[[ybar, 0], [ybar, lik(ybar)]]} concept="est" width={3} label="θ̂ = Ȳ" labelDx={8} labelDy={8} />
    {:else if view === 'bayes'}
      <Line fn={(t) => normalPdf(t, ALAN_PRIOR_MEAN, 1)} samples={200} concept="prior" width={2.2} dash="7 4" />
      <Line points={[[ALAN_PRIOR_MEAN, 0.4], [ALAN_PRIOR_MEAN, 0.4]]} concept="prior" label="prior" labelDx={-18} labelDy={-12} />
      <Line fn={(t) => normalPdf(t, post.mean, post.var)} samples={300} concept="post" width={3} />
      <Line points={[[post.mean + 0.35, 1.15]]} concept="post" label="posterior P(θ | y₁, …, y₁₀)" />
    {:else}
      <Line fn={risk} samples={200} concept="est" width={2.5} label="R̂(c)" labelDx={-34} labelDy={-6} />
      <Dots points={[[ybar, risk(ybar)]]} concept="est" r={5} />
    {/if}
    <Dots points={ys.map((y) => [y, yTop * 0.035] as [number, number])} concept="data" r={3.5} hollow />
  </Plot>
  {#snippet controls()}
    <Segmented
      label="Paradigm"
      bind:value={view}
      options={[
        { value: 'freq', label: 'point estimate' },
        { value: 'bayes', label: 'posterior distribution' },
        { value: 'slt', label: 'empirical risk' },
      ]}
    />
  {/snippet}
  {#snippet caption()}
    Output: {text[view].out}. Hollow dots: the ten shoe sizes. Here all three answers sit close together; they part ways when data are few, the prior is
    strong, or the model is wrong.
  {/snippet}
</Widget>
