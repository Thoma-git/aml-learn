<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { ALAN_THETA0 } from '../../../lib/data/m2';
  import { mean, median, variance } from '../../../lib/math/estimation';
  import { rng } from '../../../lib/math/rng';

  /**
   * M2.5 key widget: 2000 repetitions of "ask n neighbours", each giving one value per estimator.
   * The histograms are the sampling distributions; the mean narrows fastest, y₁ never narrows.
   * Second mode (worked example): the variance estimators σ̂² (divide by n) and s² (divide by n − 1).
   */
  const N_LIST = [1, 2, 3, 5, 10, 20, 50, 100, 200];
  const R = 2000;
  let idx = $state(4);
  let mode = $state<'mean' | 'var'>('mean');
  const n = $derived(N_LIST[idx]!);
  $effect(() => {
    if (mode === 'var' && idx === 0) idx = 1;
  });

  const sim = $derived.by(() => {
    const g = rng(21);
    const out = { mean: [] as number[], median: [] as number[], first: [] as number[], mle: [] as number[], unb: [] as number[] };
    for (let r = 0; r < R; r++) {
      const ys = Array.from({ length: n }, () => ALAN_THETA0 + g.normal());
      out.mean.push(mean(ys));
      out.median.push(median(ys));
      out.first.push(ys[0]!);
      if (n > 1) {
        const v = variance(ys);
        out.mle.push(v);
        out.unb.push((v * n) / (n - 1));
      }
    }
    return out;
  });

  const range = $derived(mode === 'mean' ? ([ALAN_THETA0 - 3, ALAN_THETA0 + 3] as [number, number]) : ([0, 3.2] as [number, number]));
  const BINS = 60;
  const edges = $derived(Array.from({ length: BINS + 1 }, (_, i) => range[0] + ((range[1] - range[0]) * i) / BINS));
  function density(v: number[]): number[] {
    const w = (range[1] - range[0]) / BINS;
    const h = new Array(BINS).fill(0);
    for (const x of v) {
      const b = Math.floor((x - range[0]) / w);
      if (b >= 0 && b < BINS) h[b]++;
    }
    return h.map((c) => c / (v.length * w));
  }
  type Panel = { key: string; label: string; who: string; values: number[] };
  const panels = $derived<Panel[]>(
    mode === 'mean'
      ? [
          { key: 'mean', label: 'sample mean Ȳ', who: 'Alan, the MLE', values: sim.mean },
          { key: 'median', label: 'median', who: 'Eve', values: sim.median },
          { key: 'first', label: 'first observation y₁', who: 'Melchor', values: sim.first },
        ]
      : [
          { key: 'mle', label: 'σ̂² = (1/n) Σ (yᵢ − Ȳ)²', who: 'the MLE', values: sim.mle },
          { key: 'unb', label: 's² = (1/(n − 1)) Σ (yᵢ − Ȳ)²', who: 'unbiased', values: sim.unb },
        ],
  );
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 400), easing: cubicOut };
  const dens = $derived(panels.map((p) => density(p.values)));
  // always three arrays of BINS values, so the tween never interpolates between different shapes
  const hs = Tween.of(() => [0, 1, 2].map((i) => dens[i] ?? new Array(BINS).fill(0)), motion);
  const top = $derived(Math.max(0.6, ...dens.flat()) * 1.08);
  const topT = Tween.of(() => top, motion);
  const truth = $derived(mode === 'mean' ? ALAN_THETA0 : 1);
</script>

<Widget
  title="The estimator race: sampling distributions over 2000 repetitions"
  onreset={() => {
    idx = 4;
    mode = 'mean';
  }}
>
  <div class="grid gap-1">
    {#each panels as p, i (p.key)}
      {@const m = mean(p.values)}
      {@const v = variance(p.values)}
      <div>
        <p class="flex flex-wrap justify-between gap-x-4 text-sm">
          <span><span class="font-semibold">{p.label}</span> <span class="text-muted">({p.who})</span></span>
          <span class="font-mono text-xs text-muted">mean {m.toFixed(3)} · variance {v.toPrecision(3)}</span>
        </p>
        <Plot
          x={range}
          y={[0, topT.current]}
          width={900}
          height={i === panels.length - 1 ? 150 : 116}
          xTickValues={i === panels.length - 1 ? undefined : []}
          margin={{ top: 6, right: 18, bottom: i === panels.length - 1 ? 34 : 8, left: 48 }}
          xLabel={i === panels.length - 1 ? (mode === 'mean' ? 'estimate of θ₀' : 'estimate of σ²') : undefined}
          yTicks={2}
          label={`Histogram of the ${p.label} over ${R} repetitions with n = ${n}`}
        >
          <Histogram {edges} heights={hs.current[i] ?? []} concept="est" opacity={0.55} />
          <Line points={[[truth, 0], [truth, topT.current]]} concept="truth" width={2} label={i === panels.length - 1 ? (mode === 'mean' ? 'θ₀' : 'σ²') : undefined} labelDx={6} labelDy={10} />
          {#if mode === 'var'}
            <Line points={[[m, 0], [m, topT.current * 0.9]]} concept="est" width={1.5} dash="4 3" label="mean" labelDx={4} labelDy={6} />
          {/if}
        </Plot>
      </div>
    {/each}
  </div>
  {#snippet controls()}
    <Slider label="sample size n" bind:value={idx} min={mode === 'var' ? 1 : 0} max={N_LIST.length - 1} step={1} format={(v) => String(N_LIST[Math.round(v)])} concept="data" />
    <Segmented label="Estimating" bind:value={mode} options={[{ value: 'mean', label: 'the mean θ₀' }, { value: 'var', label: 'the variance σ²' }]} />
  {/snippet}
  {#snippet caption()}
    {#if mode === 'mean'}
      Each repetition asks n neighbours (Y ~ N(θ₀, 1), θ₀ = {ALAN_THETA0}) and records the three estimates. All three histograms are centred on θ₀ – all three estimators
      are unbiased. Increase n: the mean narrows fastest (variance 1/n), the median a little slower, and y₁ does not narrow at all – unbiased but not consistent.
    {:else}
      The same repetitions, now estimating σ² = 1. Dividing by n gives an average below 1 for small n (bias −σ²/n = <span class="font-mono">{(-1 / n).toFixed(3)}</span>);
      dividing by n − 1 removes the bias. Both are consistent: the bias and the spread vanish as n grows.
    {/if}
  {/snippet}
</Widget>
