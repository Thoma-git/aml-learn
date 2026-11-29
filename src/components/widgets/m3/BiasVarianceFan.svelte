<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Slider from '../../plot/Slider.svelte';
  import StackBars from '../../plot/StackBars.svelte';
  import { fStar } from '../../../lib/data/m3';
  import { biasVariance } from '../../../lib/math/biasvar';

  /**
   * M3.4 key animation: polynomials of degree k fitted to many resampled training sets.
   * The fan's centre line is E_D f̂ (its distance to f* is the bias); its width is the variance.
   */
  const DEGREES = Array.from({ length: 11 }, (_, k) => k);
  const SHOWN = 30;
  let degree = $state(3);
  let n = $state(15);
  let sigma = $state(0.3);

  const sim = $derived(biasVariance({ f: fStar, sigma, n, degrees: DEGREES, R: 120, seed: 4, gridSize: 81 }));
  const current = $derived(sim.results[degree]!);
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 450), easing: cubicOut };
  const fan = Tween.of(() => current.fits.slice(0, SHOWN), motion);
  const mean = Tween.of(() => current.mean, motion);
  const best = $derived(sim.results.reduce((b, r) => (r.bias2 + r.variance < b.bias2 + b.variance ? r : b)));
  const cap = $derived(Math.max(1.2, 2.2 * (best.bias2 + best.variance + best.noise)));

  const pts = (ys: number[]) => sim.grid.map((x, i) => [x, ys[i]!] as [number, number]);
  const bars = $derived(
    sim.results.map((r) => ({
      x: r.degree,
      segments: [
        { value: r.noise, concept: 'muted' as const, name: 'noise σ²' },
        { value: r.bias2, concept: 'truth' as const, striped: true, name: 'bias²' },
        { value: r.variance, concept: 'est' as const, name: 'variance' },
      ],
    })),
  );
  const f3 = (v: number) => (v >= 100 ? v.toExponential(1) : v.toFixed(3));
</script>

<Widget
  title="Bias and variance: fit many training sets, watch the fan"
  onreset={() => {
    degree = 3;
    n = 15;
    sigma = 0.3;
  }}
>
  <div class="grid gap-4 lg:grid-cols-2">
    <Plot x={[0, 1]} y={[-2, 2]} height={340} xLabel="x" yLabel="y" label={`Fits of degree ${degree} to ${SHOWN} resampled training sets, their average, and the truth`}>
      {#each fan.current as fit, i (i)}
        <Line points={pts(fit)} concept="est" width={1} opacity={0.22} />
      {/each}
      <Line fn={fStar} concept="truth" width={2.5} label="f*" />
      <Line points={pts(mean.current)} concept="est" width={3} label="E_D f̂" labelDy={14} />
    </Plot>
    <Plot x={[-0.6, 10.6]} y={[0, cap]} height={340} xTicks={10} xLabel="polynomial degree k" yLabel="expected squared error" label="Expected error split into noise, squared bias and variance, for each degree">
      <StackBars bars={bars} selected={degree} onselect={(k) => (degree = k)} unit="degree" />
    </Plot>
  </div>
  {#snippet controls()}
    <Slider label="degree k" bind:value={degree} min={0} max={10} step={1} format={(v) => v.toFixed(0)} concept="est" />
    <Slider label="training points n" bind:value={n} min={12} max={60} step={1} format={(v) => v.toFixed(0)} />
    <Slider label="noise σ" bind:value={sigma} min={0.1} max={0.6} step={0.01} />
  {/snippet}
  {#snippet caption()}
    Degree {degree}: <span class="text-c-truth">bias² {f3(current.bias2)}</span> (striped) +
    <span class="text-c-est">variance {f3(current.variance)}</span> + noise {f3(current.noise)} =
    <span class="font-semibold text-text">{f3(current.bias2 + current.variance + current.noise)}</span>. The lowest total is at degree {best.degree}. Low degrees
    are too stiff (the average misses f*: bias); high degrees chase the noise (the fan fans out: variance). Click a bar, or use ← → on it.
  {/snippet}
</Widget>
