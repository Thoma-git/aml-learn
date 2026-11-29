<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Area from '../../plot/Area.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { rng } from '../../../lib/math/rng';

  /**
   * M1.11: test losses of two algorithms vary mostly because test points differ in difficulty.
   * Pairing the losses per test point removes that shared part.
   */
  let m = $state(100);
  let spread = $state(1);
  let delta = $state(0.4);

  const draws = $derived.by(() => {
    const g = rng(61);
    return Array.from({ length: m }, () => ({ d: Math.abs(1 + spread * g.normal()), e1: 0.12 * g.normal(), e2: 0.12 * g.normal() }));
  });
  const L1 = $derived(draws.map((r) => r.d + r.e1));
  const L2 = $derived(draws.map((r) => r.d - delta + r.e2));
  const D = $derived(L1.map((v, j) => v - L2[j]!));
  const mean = (v: number[]) => v.reduce((s, a) => s + a, 0) / v.length;
  const sd = (v: number[]) => Math.sqrt(v.reduce((s, a) => s + (a - mean(v)) ** 2, 0) / (v.length - 1));
  const dBar = $derived(mean(D));
  const dSd = $derived(sd(D));

  const hist = (v: number[], a: number, b: number, bins: number) => {
    const edges = Array.from({ length: bins + 1 }, (_, i) => a + ((b - a) * i) / bins);
    const h = edges.slice(0, -1).map((e, i) => v.filter((x) => x >= e && x < edges[i + 1]!).length / v.length);
    return { edges, h };
  };
  const h1 = $derived(hist(L1, -0.5, 4, 30));
  const h2 = $derived(hist(L2, -0.5, 4, 30));
  const hd = $derived(hist(D, -0.6, 0.9, 30));
  const ymax1 = $derived(Math.max(0.05, ...h1.h, ...h2.h) * 1.15);
  const ymax2 = $derived(Math.max(0.05, ...hd.h) * 1.15);
  const superior = $derived(dBar - 2 * dSd > 0);
</script>

<Widget
  title="Compare per test point first, then average"
  onreset={() => {
    m = 100;
    spread = 1;
    delta = 0.4;
  }}
>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">losses of A<sub>I</sub> (outline) and A<sub>II</sub> (filled) on {m} test points</p>
      <Plot x={[-0.5, 4]} y={[0, ymax1]} height={240} xLabel="loss" label="Overlapping histograms of the two algorithms' test losses">
        <Histogram edges={h2.edges} heights={h2.h} concept="muted" opacity={0.35} />
        <Histogram edges={h1.edges} heights={h1.h} concept="muted" outline />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">paired differences Δⱼ = loss of A<sub>I</sub> − loss of A<sub>II</sub></p>
      <Plot x={[-0.6, 0.9]} y={[0, ymax2]} height={240} xLabel="Δ" label="Histogram of the paired differences with their mean and two standard deviations">
        <Area xs={[dBar - 2 * dSd, dBar + 2 * dSd]} lower={[0, 0]} upper={[ymax2, ymax2]} concept="est" opacity={0.1} />
        <Histogram edges={hd.edges} heights={hd.h} concept="est" opacity={0.65} />
        <Line points={[[0, 0], [0, ymax2]]} concept="muted" width={1} />
        <Line points={[[dBar, 0], [dBar, ymax2]]} concept="est" width={2} label="Δ̄" labelDy={10} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Slider label="true advantage of A_II" bind:value={delta} min={0} max={0.8} step={0.01} concept="est" />
    <Slider label="difficulty spread" bind:value={spread} min={0} max={1.5} step={0.05} />
    <Slider label="test points m" bind:value={m} min={20} max={300} step={1} format={(v) => v.toFixed(0)} />
  {/snippet}
  {#snippet caption()}
    Δ̄ = <span class="font-mono">{dBar.toFixed(3)}</span>, std(Δ) = <span class="font-mono">{dSd.toFixed(3)}</span>: Δ̄ − 2·std(Δ) =
    <span class="font-mono">{(dBar - 2 * dSd).toFixed(3)}</span>, so the rule {superior ? 'declares A_II superior' : 'does not declare A_II superior'}. Compare
    the two panels: the raw losses overlap almost completely because some test points are simply hard for both algorithms; in the differences that shared
    difficulty cancels, and the shaded ±2·std(Δ) band is narrow.
  {/snippet}
</Widget>
