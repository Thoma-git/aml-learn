<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { rng } from '../../../lib/math/rng';

  /** M1.3: a static item measured repeatedly (μ + σξ), and an evolving item (dX = μ dt + σ dW). */
  let tab = $state<'static' | 'evolving'>('static');
  let sigma = $state(0.5);
  let drift = $state(1);
  let diffusion = $state(0.6);
  const MU = 1.5;

  const g0 = rng(77);
  const xi = Array.from({ length: 40 }, () => g0.normal());
  const jitter = Array.from({ length: 40 }, () => g0.uniform());
  const STEPS = 100;
  const g1 = rng(78);
  const dW = Array.from({ length: 12 }, () => Array.from({ length: STEPS }, () => g1.normal() * Math.sqrt(1 / STEPS)));
  const paths = $derived(
    dW.map((incs) => {
      let xv = 0;
      return [[0, 0] as [number, number], ...incs.map((w, k) => {
        xv += drift / STEPS + diffusion * w;
        return [(k + 1) / STEPS, xv] as [number, number];
      })];
    }),
  );
</script>

<Widget
  title="Signal plus noise"
  onreset={() => {
    sigma = 0.5;
    drift = 1;
    diffusion = 0.6;
  }}
>
  <div class="mb-2">
    <Segmented label="Kind of item" bind:value={tab} options={[{ value: 'static', label: 'static item' }, { value: 'evolving', label: 'evolving item' }]} />
  </div>
  {#if tab === 'static'}
    <Plot x={[-0.5, 3.5]} y={[0, 1]} height={160} xLabel="measured value" yTicks={0} label="Forty repeated measurements of one item, scattered around its true value">
      <Line points={[[MU, 0], [MU, 1]]} concept="truth" width={2.5} label="μ" labelDy={-55} />
      <Dots points={xi.map((e, i) => [MU + sigma * e, 0.15 + 0.7 * jitter[i]!] as [number, number])} concept="data" r={3.5} />
    </Plot>
  {:else}
    <Plot x={[0, 1]} y={[-2.5, 3.5]} height={260} xLabel="time t" yLabel="X(t)" label="Twelve paths of an evolving item: drift plus random diffusion">
      {#each paths as p, i (i)}
        <Line points={p} concept="data" width={1} opacity={0.45} />
      {/each}
      <Line fn={(t) => drift * t} concept="truth" width={2.5} dash="6 4" label="μt" />
    </Plot>
  {/if}
  {#snippet controls()}
    {#if tab === 'static'}
      <Slider label="noise σ" bind:value={sigma} min={0.05} max={1.2} step={0.01} />
    {:else}
      <Slider label="drift μ (signal)" bind:value={drift} min={-2} max={3} step={0.05} concept="truth" />
      <Slider label="diffusion σ (noise)" bind:value={diffusion} min={0} max={1.5} step={0.01} />
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if tab === 'static'}
      Each dot is one measurement Xᵢ = μᵢ + σξᵢ of the same item; the green line is its signal μ. Measuring again gives fresh noise around the same signal.
    {:else}
      Each path follows dX = μ dt + σ dW: a steady drift (dashed, the signal) plus Wiener-process noise. With σ = 0 all paths coincide with the drift.
    {/if}
  {/snippet}
</Widget>
