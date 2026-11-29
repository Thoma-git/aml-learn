<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { rng } from '../../../lib/math/rng';
  import { covariance2, principalAxes, projectedVariance } from '../../../lib/math/inference';

  /**
   * M1.14: drag a unit direction w. The variance of the projections wᵀSw (kept) plus the reconstruction
   * error tr(S) − wᵀSw (lost) is always the total variance tr(S).
   */
  type P = [number, number];
  const g = rng(14);
  const base: P[] = Array.from({ length: 60 }, () => {
    const a = g.normal();
    return [1.1 * a + 0.35 * g.normal(), 0.55 * a + 0.35 * g.normal()];
  });
  const OFFSET: P = [2.2, 1.6];
  let centre = $state<'yes' | 'no'>('yes');
  let units = $state<'1' | '3'>('1');
  const R = 1.6;
  let hx = $state(R * Math.cos(1.2));
  let hy = $state(R * Math.sin(1.2));

  const pts = $derived(base.map(([u, v]) => [(u + OFFSET[0]) * Number(units), v + OFFSET[1]] as P));
  const stats = $derived(covariance2(pts, centre === 'yes' ? undefined : [0, 0]));
  const c = $derived<P>(centre === 'yes' ? stats.mean : [0, 0]);
  const axes = $derived(principalAxes(stats.S));
  const ang = $derived(Math.atan2(hy, hx));
  const w = $derived<P>([Math.cos(ang), Math.sin(ang)]);
  const kept = $derived(projectedVariance(stats.S, w));
  const total = $derived(stats.S[0][0] + stats.S[1][1]);
  const feet = $derived(pts.map((p) => {
    const t = (p[0] - c[0]) * w[0] + (p[1] - c[1]) * w[1];
    return [c[0] + t * w[0], c[1] + t * w[1]] as P;
  }));
  const snap = () => {
    const v = axes.vectors[0];
    hx = R * v[0];
    hy = R * v[1];
  };
  // keep the handle on the circle of radius R around the centre of projection
  const onDrag = (x: number, y: number) => {
    const n = Math.hypot(x, y) || 1;
    hx = (R * x) / n;
    hy = (R * y) / n;
  };
  // equal aspect ratio, so that projections look perpendicular: inner plot is 454 × 306 px
  const xDom = $derived<[number, number]>(units === '3' ? [-3.5, 17] : [-1.2, 6.2]);
  const yDom = $derived.by<[number, number]>(() => {
    const half = ((xDom[1] - xDom[0]) * 306) / 454 / 2;
    return [1.6 - half, 1.6 + half];
  });
</script>

<Widget
  title="Principal components: keep the most variance"
  onreset={() => {
    centre = 'yes';
    units = '1';
    hx = R * Math.cos(1.2);
    hy = R * Math.sin(1.2);
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr] lg:items-center">
    <Plot x={xDom} y={yDom} width={520} height={360} xLabel="feature 1" yLabel="feature 2" label="Data points, their projections onto the chosen direction w, and the first principal direction">
      <Line points={[[c[0] - 8 * axes.vectors[0][0], c[1] - 8 * axes.vectors[0][1]], [c[0] + 8 * axes.vectors[0][0], c[1] + 8 * axes.vectors[0][1]]]} concept="muted" width={1} dash="5 4" />
      <Line points={[[c[0] - 8 * w[0], c[1] - 8 * w[1]], [c[0] + 8 * w[0], c[1] + 8 * w[1]]]} concept="est" width={2} />
      {#each pts as p, i (i)}
        <Line points={[p, feet[i]!]} concept="muted" width={0.7} opacity={0.6} />
      {/each}
      <Dots points={pts} concept="data" r={3} />
      <Dots points={feet} concept="est" r={2.2} />
      <Dots points={[c]} concept="muted" r={3} hollow />
      <Handle x={c[0] + hx} y={c[1] + hy} concept="est" label="direction w" valuetext={`direction at ${Math.round((ang * 180) / Math.PI)} degrees`} onchange={(x, y) => onDrag(x - c[0], y - c[1])} />
    </Plot>
    <div class="space-y-3 text-sm">
      <div>
        <p class="mb-1 font-medium">total variance tr(S) = {total.toFixed(2)}</p>
        <div class="flex h-6 w-full overflow-hidden rounded border border-border" role="img" aria-label={`kept ${kept.toFixed(2)}, lost ${(total - kept).toFixed(2)}`}>
          <div class="h-full bg-c-est/70" style={`width: ${(100 * kept) / total}%`}></div>
          <div class="h-full bg-[var(--text-muted)]/25" style={`width: ${100 - (100 * kept) / total}%`}></div>
        </div>
        <p class="mt-1 font-mono text-xs">kept wᵀSw = <span class="text-c-est">{kept.toFixed(2)}</span> · lost tr(S) − wᵀSw = {(total - kept).toFixed(2)}</p>
      </div>
      <button type="button" onclick={snap} class="rounded-md border border-border px-3 py-1.5 hover:border-link">Snap w to the first principal direction</button>
      <p class="text-xs text-muted">λ₁ = {axes.values[0].toFixed(2)}, λ₂ = {axes.values[1].toFixed(2)}; the dashed line is v₁.</p>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Centring" bind:value={centre} options={[{ value: 'yes', label: 'centre the data' }, { value: 'no', label: 'do not centre' }]} />
    <Segmented label="Unit of feature 1" bind:value={units} options={[{ value: '1', label: 'feature 1 as measured' }, { value: '3', label: 'feature 1 in a 3× smaller unit' }]} />
  {/snippet}
  {#snippet caption()}
    Drag the blue handle (or use the arrow keys) to turn w. Blue dots are the projections; grey segments are what each projection loses. The bar's total never
    changes – keeping more variance means losing less. Without centring the best direction swings towards the mean; measuring feature 1 in a smaller unit
    inflates its variance and the first component turns towards it.
  {/snippet}
</Widget>
