<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { SOFT_DATA as D } from '../../../lib/data/m5-figures';
  import { levelLine, linearKernel, smo, type P2, type SVMFit } from '../../../lib/math/svm';

  /**
   * M5.7: soft-margin SVM on overlapping classes. Slack ξᵢ is drawn as a dotted segment from each violating
   * point to its own margin line; ringed points are support vectors (blue ring: 0 < α < C, on the margin;
   * vermilion ring: α = C, inside the margin or misclassified – these also carry a slack segment).
   */
  const XD: [number, number] = [-3.5, 3.5];
  const YD: [number, number] = [-3, 3];
  let logC = $state(0);
  let view = $state<'one' | 'compare'>('one');
  const C = $derived(10 ** logC);

  function describe(fit: SVMFit, c: number) {
    const wn = Math.hypot(...fit.w);
    const svs = fit.alpha.filter((a) => a > 1e-7).length;
    const bound = fit.alpha.map((a) => a > c * (1 - 1e-6));
    const free = fit.alpha.map((a, i) => a > 1e-7 && !bound[i]);
    const slack = D.x.map((p, i) => Math.max(0, 1 - D.y[i]! * fit.f(p)));
    const errors = D.x.filter((p, i) => D.y[i]! * fit.f(p) < 0).length;
    // foot of the perpendicular from p onto its own margin line wᵀx + b = yᵢ
    const foot = (p: P2, y: number): P2 => {
      const t = (y - fit.f(p)) / (wn * wn);
      return [p[0] + t * fit.w[0], p[1] + t * fit.w[1]];
    };
    return { width: 2 / wn, svs, bound, free, slack, errors, foot, sumXi: slack.reduce((s, v) => s + v, 0) };
  }
  const fitOne = $derived(smo(D.x, D.y, linearKernel, C, 1e-6));
  const one = $derived(describe(fitOne, C));
  const fitLo = smo(D.x, D.y, linearKernel, 0.05, 1e-6);
  const fitHi = smo(D.x, D.y, linearKernel, 100, 1e-6);
  const lo = describe(fitLo, 0.05);
  const hi = describe(fitHi, 100);
  const ln = (fit: SVMFit, level: number): P2[] => levelLine(fit.w, fit.b, level, XD, YD) ?? [];
</script>

{#snippet panel(fit: SVMFit, d: ReturnType<typeof describe>, title: string, w: number)}
  <div>
    <p class="mb-1 text-center text-sm">{title}: width {d.width.toFixed(2)}, {d.svs} support vectors</p>
    <Plot x={XD} y={YD} width={w} height={w * 0.86} xLabel="x₁" yLabel="x₂" label={`Soft-margin SVM, ${title}`}>
      {#each D.x as p, i (i)}
        {#if d.slack[i]! > 1e-6}
          <Line points={[p, d.foot(p, D.y[i]!)]} concept="post" width={1.5} dash="2 3" />
        {/if}
      {/each}
      <Line points={ln(fit, 1)} concept="est" width={1.4} dash="6 4" />
      <Line points={ln(fit, -1)} concept="est" width={1.4} dash="6 4" />
      <Line points={ln(fit, 0)} concept="est" width={2.6} />
      <Dots points={D.x.filter((_, i) => d.free[i])} concept="est" r={8.5} hollow />
      <Dots points={D.x.filter((_, i) => d.bound[i])} concept="post" r={8.5} hollow />
      <Dots points={D.x.filter((_, i) => D.y[i] === 1)} concept="data" r={3.8} />
      <Dots points={D.x.filter((_, i) => D.y[i] === -1)} concept="data" r={3.8} hollow />
    </Plot>
  </div>
{/snippet}

<Widget
  name="soft-margin"
  state={{ view, logC }}
  title="Soft margin: buy a wider street with slack"
  onreset={() => {
    logC = 0;
    view = 'one';
  }}
>
  {#if view === 'one'}
    <div class="mx-auto max-w-2xl">{@render panel(fitOne, one, `C = ${Number(C.toPrecision(2))}`, 560)}</div>
  {:else}
    <div class="grid gap-4 md:grid-cols-2">
      {@render panel(fitLo, lo, 'C = 0.05', 440)}
      {@render panel(fitHi, hi, 'C = 100', 440)}
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={view} options={[{ value: 'one', label: 'C slider' }, { value: 'compare', label: 'C = 0.05 vs C = 100' }]} />
    {#if view === 'one'}
      <Slider label="log₁₀ C" bind:value={logC} min={-2} max={3} step={0.05} format={(v) => v.toFixed(2)} />
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if view === 'one'}
      Σξᵢ = <span class="font-mono">{one.sumXi.toFixed(2)}</span> ≥ {one.errors} training errors. Blue rings: 0 &lt; α &lt; C, exactly on the margin; vermilion rings:
      α = C, inside the margin or on the wrong side (dotted: the slack ξᵢ to its own margin line). Small C makes violations cheap: a wide street held by many points.
      Large C makes them expensive: a narrow street, close to the hard margin.
    {:else}
      Same data, two exchange rates. C = 0.05: width {lo.width.toFixed(2)} with {lo.svs} support vectors – more bias. C = 100: width {hi.width.toFixed(2)} with {hi.svs} support vectors
      – more variance. Choose C by cross-validation.
    {/if}
    Filled dots: class +1; hollow dots: class −1.
  {/snippet}
</Widget>
