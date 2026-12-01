<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { rng } from '../../../lib/math/rng';
  import { sigmoid } from '../../../lib/math/estimation';
  import { thresholdErrors } from '../../../lib/math/pac';

  /**
   * M8.9: a finite class of 50 thresholds on noisy 1-D data (x uniform, P(y = 1 | x) a smooth step). The true risk
   * curve R(t) against the empirical one R̂ₙ(t); the largest gap is marked. 1,000 trials compare the frequency of
   * excess risk > ε with 2|C|e^{−nε²/2} (and, on demand, the course's 2|C|e^{−2nε²}).
   */
  const K = 50;
  const TS = Array.from({ length: K }, (_, k) => (k + 0.5) / K);
  const eta = (x: number) => 0.15 + 0.7 * sigmoid((x - 0.55) / 0.07);
  // R(t) = ∫₀ᵗ η + ∫ₜ¹ (1 − η) for the rule 1{x ≥ t}, by quadrature
  const QN = 2000;
  const cumEta = [0];
  for (let i = 0; i < QN; i++) cumEta.push(cumEta[i]! + eta((i + 0.5) / QN) / QN);
  const RISK = TS.map((t) => {
    const k = Math.round(t * QN);
    return cumEta[k]! + (1 - t) - (cumEta[QN]! - cumEta[k]!);
  });
  const BEST = Math.min(...RISK);
  let n = $state(100);
  let eps = $state(0.1);
  let seed = $state(1);
  let slide = $state(false);
  const N = $derived(Math.round(n));
  function empirical(r: ReturnType<typeof rng>, m: number) {
    const xs = Array.from({ length: m }, () => r.uniform());
    const ys = xs.map((x) => (r.uniform() < eta(x) ? 1 : 0));
    return thresholdErrors(xs, ys, TS);
  }
  const emp = $derived(empirical(rng(60 + seed), N));
  const gapIdx = $derived(emp.reduce((b, v, i) => (Math.abs(v - RISK[i]!) > Math.abs(emp[b]! - RISK[b]!) ? i : b), 0));
  const ermIdx = $derived(emp.indexOf(Math.min(...emp)));
  const freq = $derived.by(() => {
    const r = rng(3030);
    let f = 0;
    for (let t = 0; t < 1000; t++) {
      const e = empirical(r, N);
      if (RISK[e.indexOf(Math.min(...e))]! - BEST > eps) f++;
    }
    return f / 1000;
  });
  const bound = $derived(2 * K * Math.exp((-N * eps * eps) / 2));
  const slideBound = $derived(2 * K * Math.exp(-2 * N * eps * eps));
  const show = (v: number) => (v >= 1 ? `${v.toFixed(1)} (vacuous)` : v < 1e-3 ? v.toExponential(1) : v.toFixed(3));
</script>

<Widget
  title="Uniform convergence: every training error close to its true error at once"
  onreset={() => {
    n = 100;
    eps = 0.1;
    seed = 1;
    slide = false;
  }}
>
  <div class="mx-auto max-w-2xl">
    <Plot x={[0, 1]} y={[0, 0.8]} width={620} height={320} xLabel="threshold t (50 hypotheses)" yLabel="error" yTickValues={[0, 0.2, 0.4, 0.6]} label="True and empirical risk of each threshold, with the largest gap">
      <Line points={TS.map((t, i) => [t, RISK[i]!] as [number, number])} concept="truth" width={2.4} />
      <Line points={[[0.06, RISK[2]!]]} concept="truth" label="true risk R(t)" labelDx={6} labelDy={-8} />
      <Line points={TS.map((t, i) => [t, emp[i]!] as [number, number])} concept="est" width={1.6} />
      <Dots points={TS.map((t, i) => [t, emp[i]!] as [number, number])} concept="est" r={2.4} />
      <Line points={[[TS[K - 3]!, emp[K - 3]!]]} concept="est" label="training error" labelDx={-90} labelDy={-10} />
      <Line points={[[TS[gapIdx]!, RISK[gapIdx]!], [TS[gapIdx]!, emp[gapIdx]!]]} concept="post" width={3} />
      <Line points={[[TS[gapIdx]!, (RISK[gapIdx]! + emp[gapIdx]!) / 2]]} concept="post" label="largest gap" labelDx={-84} labelDy={0} />
      <Dots points={[[TS[ermIdx]!, RISK[ermIdx]!]]} concept="est" r={5.5} hollow />
      <Dots points={[[TS[RISK.indexOf(BEST)]!, BEST]]} concept="truth" r={4} />
    </Plot>
  </div>
  {#snippet controls()}
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
      <Slider label="sample size n" bind:value={n} min={10} max={5000} log format={(v) => String(Math.round(v))} />
      <Slider label="ε" bind:value={eps} min={0.02} max={0.3} step={0.01} format={(v) => v.toFixed(2)} />
    </div>
    <button type="button" onclick={() => seed++} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">New sample</button>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={slide} /> show the course's exponent 2nε²</label>
  {/snippet}
  {#snippet caption()}
    Largest gap sup|R̂ₙ − R| = <span class="font-mono">{Math.abs(emp[gapIdx]! - RISK[gapIdx]!).toFixed(3)}</span>. Ring: the ERM threshold's true risk; green dot: the best
    threshold. In 1,000 trials, excess risk &gt; ε in <span class="font-mono font-semibold">{(100 * freq).toFixed(1)} %</span>; bound 2|C|e^(−nε²/2) = {show(bound)}.
    {#if slide}The course's 2|C|e^(−2nε²) = {show(slideBound)} is smaller – too small to hold for the excess risk in general (see the correction note).{/if}
  {/snippet}
</Widget>
