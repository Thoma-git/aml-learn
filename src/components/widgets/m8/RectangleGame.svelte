<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Region from '../../plot/Region.svelte';
  import DensityShade from '../../plot/DensityShade.svelte';
  import ClickLayer from '../../plot/ClickLayer.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { DISTS, TARGET } from '../../../lib/data/m8';
  import { density, hitsAll, inRect, mass, rectBound, rectError, rectSampleSize, sample2, strips, tightestRect, type Rect } from '../../../lib/math/pac';
  import { rng } from '../../../lib/math/rng';
  import type { P2 } from '../../../lib/math/svm';

  /**
   * M8.4 key widget: the rectangle learning game. Hidden target R, distribution D (grey shading), a sample, the
   * tightest rectangle R̂, the error frame R \ R̂ with its mass, and the four strips of mass ε/4 that make the proof
   * work. "Run 1,000 trials" compares the failure frequency with 4e^{−nε/4} and δ.
   */
  type DK = keyof typeof DISTS;
  let dk = $state<DK>('blob');
  let n = $state(30);
  let eps = $state(0.1);
  let delta = $state(0.05);
  let reveal = $state(true);
  let showStrips = $state(true);
  let seed = $state(1);
  let extra = $state<P2[]>([]);
  let trial = $state<{ n: number; freq: number } | null>(null);
  const D = $derived(DISTS[dk]!.d);
  const pool = $derived(sample2(D, 500, rng(1000 * seed + 7)));
  const pts = $derived([...pool.slice(0, n), ...extra]);
  const hat = $derived(tightestRect(pts, TARGET));
  const err = $derived(rectError(D, TARGET, hat));
  const S = $derived(strips(D, TARGET, eps));
  const hits = $derived(S ? hitsAll(pts, S) : [true, true, true, true]);
  const good = $derived(hits.every(Boolean));
  const need = $derived(rectSampleSize(eps, delta));
  const box = (r: Rect): P2[] => [
    [r.x0, r.y0],
    [r.x1, r.y0],
    [r.x1, r.y1],
    [r.x0, r.y1],
  ];
  // the error frame R \ R̂ as up to four rectangles
  const frame = $derived.by((): Rect[] => {
    const R = TARGET;
    if (!hat) return [R];
    return [
      { x0: R.x0, x1: R.x1, y0: hat.y1, y1: R.y1 },
      { x0: R.x0, x1: R.x1, y0: R.y0, y1: hat.y0 },
      { x0: R.x0, x1: hat.x0, y0: hat.y0, y1: hat.y1 },
      { x0: hat.x1, x1: R.x1, y0: hat.y0, y1: hat.y1 },
    ].filter((r) => r.x1 > r.x0 && r.y1 > r.y0);
  });
  function runTrials() {
    const r = rng(4242 + seed);
    let fail = 0;
    for (let t = 0; t < 1000; t++) if (rectError(D, TARGET, tightestRect(sample2(D, n, r), TARGET)) > eps) fail++;
    trial = { n, freq: fail / 1000 };
  }
  const STRIP_NAMES = ['upper', 'lower', 'left', 'right'] as const;
  const fmt = (v: number) => (v < 1e-3 ? v.toExponential(1) : v.toFixed(3));
</script>

<Widget
  title="The rectangle learning game"
  onreset={() => {
    dk = 'blob';
    n = 30;
    eps = 0.1;
    delta = 0.05;
    reveal = true;
    showStrips = true;
    seed = 1;
    extra = [];
    trial = null;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <Plot x={[0, 1]} y={[0, 1]} width={520} height={500} xLabel="x₁" yLabel="x₂" label="Sample points, the hidden target rectangle, the learned rectangle and the four strips">
      <DensityShade f={(x, y) => density(D, [x, y])} />
      {#each frame as f, i (i)}
        <Region points={box(f)} concept="post" fillOpacity={0.22} strokeWidth={0} />
      {/each}
      {#if showStrips && S}
        {#each STRIP_NAMES as k, i (k)}
          <Region points={box(S[k])} concept="constraint" fillOpacity={hits[i] ? 0.35 : 0.12} strokeWidth={hits[i] ? 1.8 : 1.4} dash={hits[i] ? undefined : '4 3'} />
        {/each}
      {/if}
      {#if reveal}
        <Region points={box(TARGET)} concept="truth" fill={false} strokeWidth={2.2} dash="7 4" />
        <Line points={[[TARGET.x0 + 0.01, TARGET.y1 + 0.03]]} concept="truth" label="target R" labelDx={0} labelDy={0} />
      {/if}
      {#if hat}
        <Region points={box(hat)} concept="est" fill={false} strokeWidth={2.4} />
        <Line points={[[hat.x1, hat.y0 - 0.035]]} concept="est" label="R̂" labelDx={-14} labelDy={0} />
      {/if}
      <Dots points={pts.filter((p) => !inRect(TARGET, p))} concept="data" r={3} hollow />
      <Dots points={pts.filter((p) => inRect(TARGET, p))} concept="data" r={3.4} />
      <ClickLayer onadd={(x, y) => (extra = [...extra, [x, y]])} />
    </Plot>
    <div class="space-y-3 text-sm">
      <p>
        Error R(R̂) = P(R \ R̂) = <span class="font-mono font-semibold">{fmt(err)}</span>
        <span class="text-muted">(vermilion frame; R̂ ⊆ R, so every mistake is a missed positive)</span>
      </p>
      {#if S}
        <p>
          Strips of mass ε/4 = {(eps / 4).toFixed(3)} hit: {STRIP_NAMES.filter((_, i) => hits[i]).join(', ') || 'none'}.
          <span class={`ml-1 rounded px-1.5 py-0.5 font-semibold ${good ? 'bg-surface-2 text-c-truth' : 'bg-surface-2 text-c-post'}`}>{good ? 'R̂IG: R̂ meets all four strips, so R(R̂) ≤ ε' : 'not R̂IG: a strip is missed'}</span>
        </p>
      {:else}
        <p>P(R) ≤ ε under this distribution: every R̂ ⊆ R already has error at most ε.</p>
      {/if}
      <p>
        Sufficient sample size for ε = {eps.toFixed(2)}, δ = {delta.toFixed(2)}: n ≥ (4/ε) ln(4/δ) = <span class="font-mono font-semibold">{need}</span>; the polynomial
        16/(εδ) asks for {Math.ceil(16 / (eps * delta)).toLocaleString('en-GB')}.
      </p>
      <button type="button" onclick={runTrials} class="rounded-md border border-border px-3 py-1.5 hover:border-link">Run 1,000 trials at n = {n}</button>
      {#if trial}
        <p aria-live="polite">
          At n = {trial.n}: R(R̂) &gt; ε in <span class="font-mono font-semibold">{(100 * trial.freq).toFixed(1)} %</span> of trials. Bound 4e^(−nε/4) =
          {Math.min(1, rectBound(trial.n, eps)).toFixed(3)}; target δ = {delta.toFixed(2)}.
        </p>
      {/if}
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Distribution" bind:value={dk} options={(Object.keys(DISTS) as DK[]).map((k) => ({ value: k, label: DISTS[k]!.name }))} />
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
      <Slider label="sample size n" bind:value={n} min={1} max={500} step={1} format={(v) => String(v)} />
      <Slider label="ε" bind:value={eps} min={0.02} max={0.3} step={0.01} format={(v) => v.toFixed(2)} concept="constraint" />
      <Slider label="δ" bind:value={delta} min={0.01} max={0.3} step={0.01} format={(v) => v.toFixed(2)} />
    </div>
    <button type="button" onclick={() => { seed++; extra = []; trial = null; }} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Draw a new sample</button>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={reveal} /> reveal R</label>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={showStrips} /> show the strips</label>
  {/snippet}
  {#snippet caption()}
    Filled dots: inside R (labelled +); hollow: outside (−). Grey shading: the density of D. Click the plot to add a point. The strips are measured in probability,
    not in length: where D is dense they are thin. Once a sample point lands in each strip, R̂ reaches into all four and the error frame fits inside them – mass at
    most 4 · ε/4 = ε.
  {/snippet}
</Widget>
