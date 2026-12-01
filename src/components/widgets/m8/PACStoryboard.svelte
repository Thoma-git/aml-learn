<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Region from '../../plot/Region.svelte';
  import DensityShade from '../../plot/DensityShade.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { DISTS, TARGET } from '../../../lib/data/m8';
  import { density, enclosingCircle, inRect, rectError, sample2, tightestRect, type Rect } from '../../../lib/math/pac';
  import { rng } from '../../../lib/math/rng';
  import type { P2 } from '../../../lib/math/svm';

  /**
   * M8.1: the PAC storyboard in five steps. Nature picks a concept c (rectangle) and D; a labelled sample is drawn;
   * the learner fits a hypothesis from its class (tightest rectangle, or smallest circle around the + points); the
   * generalisation error is the D-mass of the disagreement region c △ ĉ.
   */
  type DK = keyof typeof DISTS;
  const STEPS = ['nature picks c and D', 'a sample is drawn', 'class and algorithm', 'training returns ĉ', 'evaluation'] as const;
  let step = $state(4);
  let dk = $state<DK>('blob');
  let n = $state(40);
  let cls = $state<'rect' | 'circle'>('circle');
  let seed = $state(1);
  const D = $derived(DISTS[dk]!.d);
  const pool = $derived(sample2(D, 300, rng(500 + seed)));
  const pts = $derived(pool.slice(0, Math.round(n)));
  const pos = $derived(pts.filter((p) => inRect(TARGET, p)));
  const rectHat = $derived(tightestRect(pts, TARGET));
  const circ = $derived(enclosingCircle(pos));
  const inHat = (p: P2) => (cls === 'rect' ? (rectHat ? inRect(rectHat, p) : false) : circ ? Math.hypot(p[0] - circ.c[0], p[1] - circ.c[1]) <= circ.r : false);
  // D-mass of c △ ĉ on a grid over [−0.25, 1.25]² (exact formula for the rectangle learner)
  const err = $derived.by(() => {
    if (cls === 'rect') return rectError(D, TARGET, rectHat);
    const G = 150;
    const lo = -0.25;
    const h = 1.5 / G;
    let s = 0;
    for (let i = 0; i < G; i++)
      for (let j = 0; j < G; j++) {
        const p: P2 = [lo + (i + 0.5) * h, lo + (j + 0.5) * h];
        if (inRect(TARGET, p) !== inHat(p)) s += density(D, p) * h * h;
      }
    return s;
  });
  const box = (r: Rect): P2[] => [
    [r.x0, r.y0],
    [r.x1, r.y0],
    [r.x1, r.y1],
    [r.x0, r.y1],
  ];
  const ring = (c: P2, r: number): P2[] => Array.from({ length: 73 }, (_, k) => [c[0] + r * Math.cos((k * Math.PI) / 36), c[1] + r * Math.sin((k * Math.PI) / 36)] as P2);
</script>

<Widget
  title="The PAC setting, step by step"
  onreset={() => {
    step = 4;
    dk = 'blob';
    n = 40;
    cls = 'circle';
    seed = 1;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <Plot x={[0, 1]} y={[0, 1]} width={520} height={500} xLabel="x₁" yLabel="x₂" label="Concept, distribution, sample and learned hypothesis">
      {#if step === 4}
        <DensityShade f={(x, y) => (inRect(TARGET, [x, y]) !== inHat([x, y]) ? density(D, [x, y]) : 0)} fill="var(--c-post)" maxOpacity={0.55} n={60} />
      {:else}
        <DensityShade f={(x, y) => density(D, [x, y])} />
      {/if}
      <Region points={box(TARGET)} concept="truth" fill={false} strokeWidth={2.2} dash="7 4" />
      <Line points={[[TARGET.x0 + 0.01, TARGET.y1 + 0.03]]} concept="truth" label="concept c" labelDx={0} labelDy={0} />
      {#if step >= 1}
        <Dots points={pts.filter((p) => !inRect(TARGET, p))} concept="data" r={3} hollow />
        <Dots points={pts.filter((p) => inRect(TARGET, p))} concept="data" r={3.4} />
      {/if}
      {#if step >= 3}
        {#if cls === 'rect' && rectHat}
          <Region points={box(rectHat)} concept="est" fill={false} strokeWidth={2.4} />
        {:else if cls === 'circle' && circ}
          <Line points={ring(circ.c, circ.r)} concept="est" width={2.4} />
        {/if}
        <Line points={[[0.03, 0.04]]} concept="est" label={cls === 'rect' ? 'ĉ: tightest rectangle' : 'ĉ: smallest circle around the + points'} labelDx={0} labelDy={0} />
      {/if}
    </Plot>
    <div class="text-sm">
      <ul class="space-y-1.5" aria-label="Steps">
        {#each STEPS as s, i (s)}
          <li>
            <button type="button" aria-pressed={step === i} onclick={() => (step = i)} class={`w-full rounded border px-2 py-1 text-left ${step === i ? 'border-link bg-surface-2 font-semibold' : 'border-border hover:border-link'}`}>{i + 1}. {s}</button>
          </li>
        {/each}
      </ul>
      <p class="mt-3" aria-live="polite">
        {#if step === 0}
          Nature fixes a concept c – here a rectangle: + inside, − outside – and a distribution D (grey shading). The learner knows neither.
        {:else if step === 1}
          n = {Math.round(n)} points are drawn i.i.d. from D and labelled by c: filled +, hollow −. This sample Z is all the learner sees.
        {:else if step === 2}
          The learner brings its own hypothesis class: {cls === 'rect' ? 'axis-aligned rectangles – the same class as the concept' : 'circles – a different class from the concept'}. Switch the class below.
        {:else if step === 3}
          Training returns one hypothesis ĉ from the class. It depends on the random sample, so ĉ is a random variable.
        {:else}
          The generalisation error is the D-mass of the region where c and ĉ disagree (vermilion): <span class="font-mono font-semibold">{err.toFixed(3)}</span>.
          {cls === 'circle' ? ' With circles the crescents never vanish, however large n is.' : ' With rectangles the frame shrinks as n grows.'}
        {/if}
      </p>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Hypothesis class" bind:value={cls} options={[{ value: 'rect', label: 'rectangles' }, { value: 'circle', label: 'circles' }]} />
    <Segmented label="Distribution" bind:value={dk} options={(Object.keys(DISTS) as DK[]).map((k) => ({ value: k, label: DISTS[k]!.name }))} />
    <Slider label="sample size n" bind:value={n} min={5} max={300} step={1} format={(v) => String(Math.round(v))} />
    <button type="button" onclick={() => seed++} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Draw a new sample</button>
  {/snippet}
  {#snippet caption()}
    Error of ĉ: {err.toFixed(3)}. The learner can compute its training error but not this number: it needs c and D.
  {/snippet}
</Widget>
