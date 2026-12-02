<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { agnosticSampleSize, lnVcBound, rectSampleSize, vcSampleSize } from '../../../lib/math/pac';

  /**
   * M8.11: three guarantees on a log–log scale. The course's VC bound 9 n^V e^{−nε²/32} first rises far above 1 before it
   * collapses; the finite-class bound 2|C|e^{−nε²/2}; the noise-free rectangle bound 4e^{−nε/4}. Markers: where each
   * drops below δ.
   */
  let V = $state(4);
  let eps = $state(0.1);
  let delta = $state(0.05);
  let log10C = $state(3);
  const NS = Array.from({ length: 241 }, (_, i) => 10 ** (1 + (6 * i) / 240));
  const LO = 1e-4;
  const HI = 1e12;
  const clampLn = (l: number) => Math.min(Math.log(HI), Math.max(Math.log(LO), l));
  const curve = (ln: (n: number) => number) => NS.map((n) => [n, Math.exp(clampLn(ln(n)))] as [number, number]);
  const vc = $derived(curve((n) => lnVcBound(n, V, eps)));
  const fin = $derived(curve((n) => Math.log(2) + log10C * Math.LN10 - (n * eps * eps) / 2));
  const rect = $derived(curve((n) => Math.log(4) - (n * eps) / 4));
  const nVc = $derived(vcSampleSize(V, eps, delta));
  const nFin = $derived(Math.ceil(agnosticSampleSize(log10C * Math.LN10, eps, delta)));
  const nRect = $derived(rectSampleSize(eps, delta));
  const fmt = (v: number) => Math.round(v).toLocaleString('en-GB');
  const inRange = (n: number) => n >= 10 && n <= 1e7;
</script>

<Widget
  title="How many samples do the guarantees ask for?"
  onreset={() => {
    V = 4;
    eps = 0.1;
    delta = 0.05;
    log10C = 3;
  }}
>
  <div class="mx-auto max-w-3xl">
    <Plot
      x={[10, 1e7]}
      y={[LO, HI]}
      xLog
      yLog
      xTickValues={[10, 100, 1000, 1e4, 1e5, 1e6, 1e7]}
      yTickValues={[1e-4, 0.01, 1, 100, 1e4, 1e8]}
      width={700}
      height={380}
      xLabel="sample size n"
      yLabel="bound on P(excess risk > ε)"
      label="Three bounds on the failure probability as functions of the sample size"
    >
      <Line points={[[10, 1], [1e7, 1]]} concept="muted" width={1} label="1: above this a bound says nothing" labelDx={-232} labelDy={-6} />
      <Line points={[[10, delta], [1e7, delta]]} concept="constraint" width={1.4} dash="5 4" label="δ" labelDx={-14} labelDy={-6} />
      <Line points={rect} concept="truth" width={2.2} />
      <Line points={fin} concept="est" width={2.2} dash="7 4" />
      <Line points={vc} concept="post" width={2.6} />
      {#if inRange(nRect)}<Dots points={[[nRect, delta]]} concept="truth" r={5} />{/if}
      {#if inRange(nFin)}<Dots points={[[nFin, delta]]} concept="est" r={5} hollow />{/if}
      {#if inRange(nVc)}<Dots points={[[nVc, delta]]} concept="post" r={5} />{/if}
      <Line points={[[14, Math.exp(clampLn(Math.log(4) - (14 * eps) / 4))]]} concept="truth" label="rectangles, noise-free" labelDx={4} labelDy={16} />
      <Line points={[[30, Math.exp(clampLn(Math.log(2) + log10C * Math.LN10 - (30 * eps * eps) / 2))]]} concept="est" label="finite class, noisy" labelDx={4} labelDy={-8} />
      <Line points={[[200, Math.exp(clampLn(lnVcBound(200, V, eps)))]]} concept="post" label={`VC bound, V = ${V}`} labelDx={4} labelDy={-8} />
    </Plot>
  </div>
  {#snippet controls()}
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
      <Slider label="VC dimension V" bind:value={V} min={3} max={20} step={1} format={(v) => String(v)} concept="post" />
      <Slider label="log₁₀|C|" bind:value={log10C} min={1} max={30} step={1} format={(v) => String(v)} concept="est" />
      <Slider label="ε" bind:value={eps} min={0.02} max={0.3} step={0.01} format={(v) => v.toFixed(2)} />
      <Slider label="δ" bind:value={delta} min={0.001} max={0.3} log format={(v) => v.toFixed(3)} concept="constraint" />
    </div>
  {/snippet}
  {#snippet caption()}
    Below δ from: rectangles without noise n = <span class="font-mono">{fmt(nRect)}</span> (4/ε · ln(4/δ)); a finite class of 10^{log10C} hypotheses with noise n =
    <span class="font-mono">{fmt(nFin)}</span>; the course's VC bound with V = {V}: n = <span class="font-mono">{fmt(nVc)}</span>{nVc > 1e7 ? ' (off the chart)' : ''}. The polynomial
    n^V first pushes the VC bound far above 1 – where it says nothing – before the exponential wins. Worst-case guarantees for every distribution and every noise
    level are conservative; their message is that the error does go to zero.
  {/snippet}
</Widget>
