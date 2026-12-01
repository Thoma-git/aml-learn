<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Area from '../../plot/Area.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { rng } from '../../../lib/math/rng';
  import { ermThreshold } from '../../../lib/math/pac';

  /**
   * M8.7: noisy labels on x ∈ [0, 1]. Drag the density p(x) (square handles) and η(x) = P(y = 1 | x) (round handles).
   * The Bayes classifier predicts 1 where η > ½; its error R* = ∫ min(η, 1 − η) p is the floor. The class of
   * thresholds 1{x ≥ t} adds an approximation error (best t*), and ERM on n points an estimation error.
   */
  const KX = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const P0 = [0.5, 1.1, 1.3, 1.0, 0.8, 0.5];
  const E0 = [0.1, 0.2, 0.42, 0.75, 0.85, 0.7];
  let pk = $state([...P0]);
  let ek = $state([...E0]);
  let n = $state(50);
  let seed = $state(1);
  const pl = (ys: number[]) => (x: number) => {
    const i = Math.min(4, Math.floor(x * 5));
    const u = (x - KX[i]!) / 0.2;
    return (1 - u) * ys[i]! + u * ys[i + 1]!;
  };
  const G = 401;
  const XS = Array.from({ length: G }, (_, i) => i / (G - 1));
  const DX = 1 / (G - 1);
  const eta = $derived(XS.map(pl(ek)));
  const praw = $derived(XS.map(pl(pk)));
  const Z = $derived(praw.reduce((s, v) => s + v, 0) * DX);
  const p = $derived(praw.map((v) => v / Z));
  const Rstar = $derived(XS.reduce((s, _, i) => s + Math.min(eta[i]!, 1 - eta[i]!) * p[i]! * DX, 0));
  // risk of the threshold rule 1{x ≥ t}, on the grid
  const Rt = $derived.by(() => {
    const below = [0];
    for (let i = 0; i < G; i++) below.push(below[i]! + eta[i]! * p[i]! * DX);
    const aboveTot = XS.reduce((s, _, i) => s + (1 - eta[i]!) * p[i]! * DX, 0);
    const above = [aboveTot];
    for (let i = 0; i < G; i++) above.push(above[i]! - (1 - eta[i]!) * p[i]! * DX);
    return XS.map((_, i) => below[i]! + above[i]!);
  });
  const tStar = $derived(Rt.indexOf(Math.min(...Rt)));
  const TG = Array.from({ length: 101 }, (_, k) => k / 100);
  const sample = $derived.by(() => {
    const r = rng(40 + seed);
    const cdf: number[] = [];
    let c = 0;
    for (let i = 0; i < G; i++) cdf.push((c += p[i]! * DX));
    return Array.from({ length: Math.round(n) }, () => {
      const u = r.uniform() * c;
      const i = Math.min(G - 1, cdf.findIndex((v) => v >= u));
      return { x: XS[i]!, y: r.uniform() < eta[i]! ? 1 : 0 };
    });
  });
  const tHat = $derived(TG[ermThreshold(sample.map((s) => s.x), sample.map((s) => s.y), TG)]!);
  const RtHat = $derived(Rt[Math.round(tHat * (G - 1))]!);
  const approx = $derived(Math.max(0, Rt[tStar]! - Rstar));
  const estim = $derived(Math.max(0, RtHat - Rt[tStar]!));
  const bayesSpans = $derived.by(() => {
    const out: [number, number][] = [];
    let start: number | null = null;
    XS.forEach((x, i) => {
      if (eta[i]! > 0.5 && start === null) start = x;
      if ((eta[i]! <= 0.5 || i === G - 1) && start !== null) {
        out.push([start, x]);
        start = null;
      }
    });
    return out;
  });
  const tot = $derived(Rstar + approx + estim);
</script>

<Widget
  title="Noisy labels: the Bayes error is the floor"
  onreset={() => {
    pk = [...P0];
    ek = [...E0];
    n = 50;
    seed = 1;
  }}
>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">density p(x) (grey, square handles) and η(x) = P(y = 1 | x) (blue)</p>
      <Plot x={[0, 1]} y={[-0.12, 2]} width={460} height={320} xLabel="x" label="Density and conditional probability of label 1, with the Bayes error shaded">
        <Area xs={XS} lower={XS.map(() => 0)} upper={XS.map((_, i) => Math.min(eta[i]!, 1 - eta[i]!) * p[i]!)} concept="post" opacity={0.35} />
        <Line points={[[1, 0.5], [0, 0.5]]} concept="muted" width={1} dash="3 3" label="½" labelDx={4} labelDy={-6} />
        <Line points={XS.map((x, i) => [x, p[i]!] as [number, number])} concept="muted" width={2} />
        <Line points={XS.map((x, i) => [x, eta[i]!] as [number, number])} concept="est" width={2.4} />
        {#each bayesSpans as [a, b] (a)}
          <Line points={[[a, -0.07], [b, -0.07]]} concept="est" width={6} />
        {/each}
        <Line points={[[0.01, -0.07]]} concept="est" label="Bayes: predict 1" labelDx={0} labelDy={-8} />
        {#each KX as x, i (i)}
          <Handle {x} y={pk[i]! / Z} axis="y" concept="muted" shape="square" r={5.5} label={`density at ${x}`} valuetext={`density control at ${x}: ${(pk[i]! / Z).toFixed(2)}`} step={[0, 0.05]} bounds={{ y: [0.05, 2] }} onchange={(_, y) => (pk = pk.map((v, j) => (j === i ? y * Z : v)))} />
          <Handle {x} y={ek[i]!} axis="y" concept="est" r={5.5} label={`eta at ${x}`} valuetext={`P(y = 1 | x = ${x}) = ${ek[i]!.toFixed(2)}`} step={[0, 0.02]} bounds={{ y: [0, 1] }} onchange={(_, y) => (ek = ek.map((v, j) => (j === i ? y : v)))} />
        {/each}
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">error of the threshold rule 1&#123;x ≥ t&#125;</p>
      <Plot x={[0, 1]} y={[0, 0.7]} width={460} height={240} xLabel="threshold t" label="Risk of each threshold, the Bayes error, the best and the learned threshold">
        <Line points={[[0, Rstar], [1, Rstar]]} concept="post" width={1.4} dash="5 4" label="R*" labelDx={-24} labelDy={-6} />
        <Line points={XS.map((x, i) => [x, Rt[i]!] as [number, number])} concept="muted" width={2} />
        <Dots points={[[XS[tStar]!, Rt[tStar]!]]} concept="truth" r={5} />
        <Line points={[[XS[tStar]!, Rt[tStar]!]]} concept="truth" label="best t*" labelDx={-20} labelDy={-12} />
        <Dots points={[[tHat, RtHat]]} concept="est" r={5} hollow />
        <Line points={[[tHat, RtHat]]} concept="est" label="ERM t̂" labelDx={6} labelDy={16} />
      </Plot>
      <div class="mt-2 text-sm">
        <div class="flex h-6 w-full overflow-hidden rounded bg-surface-2" aria-hidden="true">
          <div class="h-6 bg-[var(--c-post)]" style={`width: ${100 * Rstar / Math.max(tot, 0.5)}%`}></div>
          <div class="h-6 border-l-2 border-[var(--surface)] bg-[var(--c-truth)]" style={`width: ${100 * approx / Math.max(tot, 0.5)}%`}></div>
          <div class="h-6 border-l-2 border-[var(--surface)] bg-[var(--c-est)]" style={`width: ${100 * estim / Math.max(tot, 0.5)}%`}></div>
        </div>
        <p class="mt-1 font-mono text-xs">R* {Rstar.toFixed(3)} + approximation {approx.toFixed(3)} + estimation {estim.toFixed(3)} = R(t̂) {RtHat.toFixed(3)}</p>
      </div>
    </div>
  </div>
  {#snippet controls()}
    <Slider label="sample size n" bind:value={n} min={5} max={1000} log format={(v) => String(Math.round(v))} />
    <button type="button" onclick={() => seed++} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Resample</button>
  {/snippet}
  {#snippet caption()}
    Vermilion area: the Bayes error R* = ∫ min(η, 1 − η) p dx = {Rstar.toFixed(3)}, what even the best possible rule gets wrong. Thick blue bar on the axis: where the Bayes
    classifier predicts 1. A threshold rule can only predict 1 on one interval [t, 1]; drag η so it crosses ½ twice and the approximation error (green) opens up. The
    estimation error (blue) comes from learning t from {Math.round(n)} noisy points and shrinks as n grows.
  {/snippet}
</Widget>
