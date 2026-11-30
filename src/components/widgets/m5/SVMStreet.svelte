<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Arrow from '../../plot/Arrow.svelte';
  import { convexHull, levelLine, linearKernel, smo, type P2 } from '../../../lib/math/svm';

  /**
   * M5.5 / M5.6 key widget: drag the points; the hard-margin SVM (dual solved by SMO) updates live.
   * mode "primal": street, margin 2/‖w‖ and, on demand, the projection construction of the width.
   * mode "dual": the α of every point as bars, the convex hulls and their closest points.
   */
  let { mode = 'primal' }: { mode?: 'primal' | 'dual' } = $props();
  const START: [P2, number][] = [
    [[4, 4.5], 1],
    [[5, 3.4], 1],
    [[4.6, 5.6], 1],
    [[5.6, 4.8], 1],
    [[3.3, 5.6], 1],
    [[1, 1.5], -1],
    [[2.1, 1], -1],
    [[1.5, 2.6], -1],
    [[2.7, 2.3], -1],
    [[0.8, 3.4], -1],
  ];
  let pts = $state<P2[]>(START.map((s) => [...s[0]] as P2));
  const ys = START.map((s) => s[1]);
  let showProj = $state(false);
  let showHulls = $state(true);
  const XD: [number, number] = [0, 6.5];
  const YD: [number, number] = [0, 6.5];

  const fit = $derived(smo(pts, ys, linearKernel, 1e6, 1e-9));
  const separable = $derived(pts.every((p, i) => ys[i]! * fit.f(p) > 1 - 1e-3));
  const wn = $derived(Math.hypot(...fit.w));
  const sv = $derived(fit.alpha.map((a) => a > 1e-6));
  const ln = (level: number): P2[] => levelLine(fit.w, fit.b, level, XD, YD) ?? [];
  const hullPos = $derived(convexHull(pts.filter((_, i) => ys[i] === 1)));
  const hullNeg = $derived(convexHull(pts.filter((_, i) => ys[i] === -1)));
  const A = $derived(fit.alpha.reduce((s, a, i) => (ys[i] === 1 ? s + a : s), 0));
  const pStar = $derived<P2>([0, 1].map((c) => pts.reduce((s, p, i) => (ys[i] === 1 ? s + fit.alpha[i]! * p[c]! : s), 0) / A) as P2);
  const qStar = $derived<P2>([0, 1].map((c) => pts.reduce((s, p, i) => (ys[i] === -1 ? s + fit.alpha[i]! * p[c]! : s), 0) / A) as P2);
  // projection construction: closest points of each class onto the direction of w (through the origin)
  const u = $derived<P2>([fit.w[0] / wn, fit.w[1] / wn]);
  const xPlus = $derived(pts.filter((_, i) => ys[i] === 1).reduce((b, p) => (fit.f(p) < fit.f(b) ? p : b)));
  const xMinus = $derived(pts.filter((_, i) => ys[i] === -1).reduce((b, p) => (fit.f(p) > fit.f(b) ? p : b)));
  const proj = (p: P2): P2 => {
    const t = p[0] * u[0] + p[1] * u[1];
    return [t * u[0], t * u[1]];
  };
  const close = (p: P2[]) => (p.length > 2 ? [...p, p[0]!] : p);
  const maxA = $derived(Math.max(...fit.alpha, 1e-9));
</script>

<Widget
  title={mode === 'primal' ? 'The widest street: hard-margin SVM' : 'The dual: one α per point, support vectors and convex hulls'}
  onreset={() => {
    pts = START.map((s) => [...s[0]] as P2);
    showProj = false;
    showHulls = true;
  }}
>
  <div class={mode === 'dual' ? 'grid gap-4 lg:grid-cols-[3fr_2fr]' : 'mx-auto max-w-2xl'}>
    <Plot x={XD} y={YD} width={520} height={480} xLabel="x₁" yLabel="x₂" label="Two classes of draggable points with the maximum-margin street">
      {#if mode === 'dual' && showHulls}
        <Line points={close(hullPos)} concept="muted" width={1.2} />
        <Line points={close(hullNeg)} concept="muted" width={1.2} dash="4 3" />
        {#if separable}
          <Line points={[pStar, qStar]} concept="constraint" width={2} />
          <Dots points={[pStar, qStar]} concept="constraint" r={4} />
          <Line points={[[pStar[0] + 0.1, pStar[1] + 0.1]]} concept="constraint" label="p*" />
          <Line points={[[qStar[0] + 0.1, qStar[1] - 0.2]]} concept="constraint" label="q*" />
        {/if}
      {/if}
      {#if separable}
        <Line points={ln(1)} concept="est" width={1.5} dash="6 4" />
        <Line points={ln(-1)} concept="est" width={1.5} dash="6 4" />
        <Line points={ln(0)} concept="est" width={2.8} />
        {#if mode === 'primal' && showProj}
          <Line points={[[-u[0] * 10, -u[1] * 10], [u[0] * 10, u[1] * 10]]} concept="muted" width={1} />
          <Line points={[xPlus, proj(xPlus)]} concept="muted" width={1} dash="2 3" />
          <Line points={[xMinus, proj(xMinus)]} concept="muted" width={1} dash="2 3" />
          <Line points={[proj(xMinus), proj(xPlus)]} concept="post" width={4} />
          <Line points={[[proj(xPlus)[0] + 0.15, proj(xPlus)[1] - 0.1]]} concept="post" label="2m = 2/‖w‖" />
          <Arrow from={[0.3, 0.3]} to={[0.3 + u[0], 0.3 + u[1]]} concept="est" label="w" />
        {/if}
      {/if}
      <Dots points={pts.filter((_, i) => sv[i] && separable)} concept="est" r={10} hollow />
      {#if mode === 'dual'}
        {#each pts as p, i (i)}
          <Line points={[[p[0] + 0.14, p[1] + 0.2]]} concept="muted" label={String(i + 1)} labelDx={0} labelDy={0} />
        {/each}
      {/if}
      {#each pts as p, i (i)}
        <Handle
          bind:x={p[0]}
          bind:y={p[1]}
          concept="data"
          shape={ys[i] === 1 ? 'circle' : 'square'}
          r={6}
          label={`point ${i + 1}, class ${ys[i] === 1 ? '+1' : '−1'}`}
          valuetext={`point ${i + 1} at (${p[0].toFixed(1)}, ${p[1].toFixed(1)}), alpha ${fit.alpha[i]!.toFixed(3)}`}
          step={[0.05, 0.05]}
        />
      {/each}
    </Plot>
    {#if mode === 'dual'}
      <div>
        <p class="mb-1 text-center text-sm">dual variables αᵢ</p>
        <svg viewBox="0 0 300 260" class="block h-auto w-full" role="img" aria-label={`Bar chart of the dual variables: ${fit.alpha.map((a, i) => `point ${i + 1}: ${a.toFixed(3)}`).join(', ')}`}>
          {#each fit.alpha as a, i (i)}
            {@const h = separable ? (200 * a) / maxA : 0}
            <rect x={14 + i * 28} y={220 - h} width="20" height={h} fill={a > 1e-6 ? 'var(--c-est)' : 'var(--border)'} />
            <text x={24 + i * 28} y="238" text-anchor="middle" class="fill-[var(--text-muted)] text-[11px]">{i + 1}</text>
            <text x={24 + i * 28} y="252" text-anchor="middle" class="fill-[var(--text-muted)] text-[10px]">{ys[i] === 1 ? '+' : '−'}</text>
          {/each}
          <line x1="8" x2="296" y1="220" y2="220" stroke="var(--text-muted)" />
        </svg>
        <p class="text-xs text-muted">Points 1–5: class +1 (round handles), 6–10: class −1 (square handles).</p>
      </div>
    {/if}
  </div>
  {#snippet controls()}
    {#if mode === 'primal'}
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={showProj} /> show the width as a projection onto w</label>
    {:else}
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={showHulls} /> show the convex hulls</label>
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if !separable}
      The classes now overlap: no line separates them, so the hard-margin problem has no feasible point. The soft margin of M5.7 handles this case.
    {:else}
      Street width 2/‖w‖ = <span class="font-mono">{(2 / wn).toFixed(3)}</span>; support vectors (ringed): {sv.map((s, i) => (s ? i + 1 : 0)).filter(Boolean).join(', ')}.
      {mode === 'primal'
        ? 'Only the ringed points touch the edges of the street. Drag any other point around – without letting it enter the street – and nothing changes.'
        : `Only support vectors have α > 0; w = Σ αᵢyᵢxᵢ is built from them alone. The street is exactly as wide as the gap between the hulls (‖p* − q*‖ = ${Math.hypot(pStar[0] - qStar[0], pStar[1] - qStar[1]).toFixed(3)}) and the separator is the perpendicular bisector of p* and q*.`}
    {/if}
    Drag the points, or focus one and use the arrow keys (Shift for bigger steps).
  {/snippet}
</Widget>
