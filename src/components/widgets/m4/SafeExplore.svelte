<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Area from '../../plot/Area.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { SAFE_START, SAFE_THRESHOLD, safePerformance } from '../../../lib/data/m4';
  import { gpPosterior, rbf } from '../../../lib/math/gp';
  import { rng } from '../../../lib/math/rng';

  /**
   * M4.11: a 1-D toy of safe exploration. The performance of a controller parameter is unknown; a GP models
   * it. "Safe" evaluates only where the lower bound μ − 2.5σ clears the threshold; among the safe inputs that could
   * still be the maximum or that sit on the edge of the safe set (and so could expand it) it picks the most
   * uncertain – a simplified SafeOpt. "Uncertainty sampling" picks the largest variance anywhere and ignores
   * both safety and the predicted values.
   */
  const GRID = Array.from({ length: 121 }, (_, i) => -3 + i / 20);
  const K = rbf(0.6, 0.25);
  const SN2 = 0.0025;
  const BETA = 2.5;
  const noise = (() => {
    const g = rng(12);
    return Array.from({ length: 40 }, () => 0.05 * g.normal());
  })();

  let strategy = $state<'safe' | 'unc'>('safe');
  let xs = $state<number[]>([SAFE_START]);
  const ys = $derived(xs.map((x, i) => safePerformance(x) + noise[i]!));
  const post = $derived(gpPosterior(K, xs, ys, SN2, GRID));
  const lo = $derived(post.mean.map((m, i) => m - BETA * Math.sqrt(post.varF[i]!)));
  const hi = $derived(post.mean.map((m, i) => m + BETA * Math.sqrt(post.varF[i]!)));
  const safe = $derived(GRID.map((_, i) => lo[i]! >= SAFE_THRESHOLD));
  const bestLower = $derived(Math.max(...lo.filter((_, i) => safe[i])));
  const nextX = $derived.by(() => {
    let bi = -1;
    for (let i = 0; i < GRID.length; i++) {
      if (strategy === 'safe') {
        const edge = !safe[i - 1] || !safe[i + 1];
        if (safe[i] && (hi[i]! >= bestLower || edge) && (bi < 0 || hi[i]! - lo[i]! > hi[bi]! - lo[bi]!)) bi = i;
      } else if (bi < 0 || post.varF[i]! > post.varF[bi]!) bi = i;
    }
    return GRID[Math.max(bi, 0)]!;
  });
  const unsafeEvals = $derived(xs.filter((x) => safePerformance(x) < SAFE_THRESHOLD).length);
  const best = $derived(xs.reduce((b, x, i) => (ys[i]! > ys[b]! ? i : b), 0));
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 350), easing: cubicOut };
  const v = Tween.of(() => ({ m: post.mean, lo, hi }), motion);
  const safeSpans = $derived.by(() => {
    const spans: [number, number][] = [];
    let start: number | null = null;
    GRID.forEach((x, i) => {
      if (safe[i] && start === null) start = x;
      if ((!safe[i] || i === GRID.length - 1) && start !== null) {
        spans.push([start, safe[i] ? x : GRID[i - 1]!]);
        start = null;
      }
    });
    return spans;
  });
</script>

<Widget
  title="Safe exploration with a GP: only evaluate where it is safe with high probability"
  onreset={() => {
    xs = [SAFE_START];
    strategy = 'safe';
  }}
>
  <Plot x={[-3, 3]} y={[-0.7, 1.6]} width={760} height={340} xLabel="controller parameter x" yLabel="performance" label="Hidden performance curve, safety threshold, GP band, safe set and evaluations">
    <Area xs={GRID} lower={v.current.lo} upper={v.current.hi} concept="post" opacity={0.15} />
    <Line points={GRID.map((x, i) => [x, v.current.m[i]!] as [number, number])} concept="post" width={2.5} />
    <Line fn={safePerformance} concept="truth" width={1.8} dash="3 3" />
    <Line points={[[2.2, 1.45]]} concept="truth" label="hidden truth" />
    <Line points={[[-3, SAFE_THRESHOLD], [3, SAFE_THRESHOLD]]} concept="constraint" width={2} dash="8 4" />
    <Line points={[[-2.95, SAFE_THRESHOLD - 0.08]]} concept="constraint" label="safety threshold" />
    {#each safeSpans as s, i (i)}
      <Line points={[[s[0], -0.6], [s[1], -0.6]]} concept="constraint" width={7} />
    {/each}
    <Line points={[[-2.95, -0.48]]} concept="constraint" label="safe set (lower bound above threshold)" />
    <Line points={[[nextX, -0.7], [nextX, 1.6]]} concept="est" width={1.2} dash="2 3" />
    <Dots points={xs.map((x, i) => [x, ys[i]!] as [number, number])} concept="data" r={4.5} />
    <Dots points={xs.filter((x) => safePerformance(x) < SAFE_THRESHOLD).map((x) => [x, safePerformance(x)] as [number, number])} concept="post" r={8} hollow />
  </Plot>
  {#snippet controls()}
    <Segmented label="Strategy" bind:value={strategy} options={[{ value: 'safe', label: 'safe exploration' }, { value: 'unc', label: 'uncertainty sampling' }]} />
    <button type="button" onclick={() => (xs = [...xs, nextX])} disabled={xs.length >= 40} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Evaluate next (x = {nextX.toFixed(2)})</button>
    <button type="button" onclick={() => (xs = [SAFE_START])} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Start again</button>
  {/snippet}
  {#snippet caption()}
    {xs.length} evaluation{xs.length === 1 ? '' : 's'}; best so far {ys[best]!.toFixed(2)} at x = {xs[best]!.toFixed(2)}; unsafe evaluations: {unsafeEvals}
    {unsafeEvals ? '(circled)' : ''}. {strategy === 'safe'
      ? 'The safe set grows step by step from the starting point: the next input is the most uncertain safe one that could still be the maximum or could expand the safe set.'
      : 'Uncertainty sampling ignores the predicted values and the threshold: it learns f everywhere, including regions that are clearly bad or unsafe.'}
    Each step is one GP update with the new evaluation (see the sequential lab in M4.12). A simplified version of the method, for illustration.
  {/snippet}
</Widget>
