<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { ermThreshold } from '../../../lib/math/pac';
  import { rng } from '../../../lib/math/rng';

  /**
   * M8.8: agnostic PAC with label noise. x uniform on [0, 1], labels 1{x ≥ ½} flipped with probability ρ. Over the
   * class of thresholds, inf R = ρ (at t = ½) and R(t) = ρ + (1 − 2ρ)|t − ½|. 500 ERM runs: the excess risk
   * R(t̂) − ρ shrinks with n, while R(t̂) itself stays above ρ.
   */
  let rho = $state(0.15);
  let n = $state(100);
  let eps = $state(0.05);
  let delta = $state(0.1);
  const TG = Array.from({ length: 101 }, (_, k) => k / 100);
  const risk = (t: number) => rho + (1 - 2 * rho) * Math.abs(t - 0.5);
  const excess = $derived.by(() => {
    const r = rng(2024);
    const N = Math.round(n);
    return Array.from({ length: 500 }, () => {
      const xs = Array.from({ length: N }, () => r.uniform());
      const ys = xs.map((x) => ((x >= 0.5) !== r.uniform() < rho ? 1 : 0));
      return risk(TG[ermThreshold(xs, ys, TG)]!) - rho;
    });
  });
  const fail = $derived(excess.filter((e) => e > eps).length / 500);
  const meanR = $derived(rho + excess.reduce((a, b) => a + b, 0) / 500);
  const EDGES = Array.from({ length: 31 }, (_, i) => i / 100);
  const heights = $derived(EDGES.slice(0, -1).map((e, i) => excess.filter((v) => v >= e && v < EDGES[i + 1]!).length));
</script>

<Widget
  title="Agnostic PAC: competing with the best threshold under label noise"
  onreset={() => {
    rho = 0.15;
    n = 100;
    eps = 0.05;
    delta = 0.1;
  }}
>
  <div class="mx-auto max-w-2xl">
    <p class="mb-1 text-center text-sm">excess risk R(t̂) − inf R of the ERM threshold in 500 experiments</p>
    <Plot x={[0, 0.3]} y={[0, Math.max(...heights, 1) * 1.15]} width={620} height={290} xLabel="excess risk" yLabel="experiments" label="Histogram of the excess risk of the learned threshold">
      <Histogram edges={EDGES} {heights} concept="est" opacity={0.55} />
      <Line points={[[eps, 0], [eps, Math.max(...heights, 1) * 1.1]]} concept="constraint" width={2.2} dash="6 4" label="ε" labelDx={6} labelDy={14} />
    </Plot>
  </div>
  {#snippet controls()}
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
      <Slider label="label-flip rate ρ" bind:value={rho} min={0} max={0.4} step={0.01} format={(v) => v.toFixed(2)} />
      <Slider label="sample size n" bind:value={n} min={10} max={2000} log format={(v) => String(Math.round(v))} />
      <Slider label="ε" bind:value={eps} min={0.01} max={0.2} step={0.005} format={(v) => v.toFixed(3)} concept="constraint" />
      <Slider label="δ" bind:value={delta} min={0.01} max={0.3} step={0.01} format={(v) => v.toFixed(2)} />
    </div>
  {/snippet}
  {#snippet caption()}
    Best error in the class: inf R = ρ = {rho.toFixed(2)}; average error of the learned threshold {meanR.toFixed(3)} – never below ρ. Excess risk &gt; ε in
    <span class="font-mono font-semibold">{(100 * fail).toFixed(1)} %</span> of experiments ({fail <= delta ? 'at most' : 'more than'} δ = {(100 * delta).toFixed(0)} %). At ρ = 0 this is
    the noise-free model; with noise the yardstick moves from 0 to the best in class.
  {/snippet}
</Widget>
