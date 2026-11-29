<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { FEATURE_NAMES, sparseRegression } from '../../../lib/data/m3';
  import { RidgeSVD, standardize, leastSquares } from '../../../lib/math/regression';
  import { lassoPath } from '../../../lib/math/lasso';

  /**
   * Coefficient paths on synthetic data with 8 correlated features (only x₁, x₂, x₅ matter).
   * mode "ridge": ridge paths against df(λ) with the GCV choice (M3.6).
   * mode "compare": ridge and LASSO against the shrinkage factor s = ‖β‖₁/‖β̂_LS‖₁ (M3.7).
   */
  let { mode }: { mode: 'ridge' | 'compare' } = $props();

  const raw = sparseRegression();
  const { X, y } = standardize(raw.X, raw.y);
  const p = X[0]!.length;
  const svd = new RidgeSVD(X, y);
  const lambdas = Array.from({ length: 121 }, (_, k) => 10 ** (-3 + (k / 120) * 7));
  const ridgePath = lambdas.map((l) => ({ lambda: l, df: svd.df(l), beta: svd.coef(l) }));
  const gcvBest = ridgePath.reduce((b, r) => (svd.gcv(r.lambda) < svd.gcv(b.lambda) ? r : b));
  const ols = leastSquares(X, y);
  const l1 = (b: number[]) => b.reduce((s, v) => s + Math.abs(v), 0);
  const olsL1 = l1(ols);
  const lasso = lassoPath(X, y, 80, 1e-4).map((r) => ({ s: l1(r.beta) / olsL1, beta: r.beta }));
  const ridgeS = ridgePath.map((r) => ({ s: l1(r.beta) / olsL1, beta: r.beta }));

  let df = $state(gcvBest.df);
  let s = $state(0.5);
  const atDf = $derived(ridgePath.reduce((b, r) => (Math.abs(r.df - df) < Math.abs(b.df - df) ? r : b)));
  const nearestS = (path: { s: number; beta: number[] }[]) => path.reduce((b, r) => (Math.abs(r.s - s) < Math.abs(b.s - s) ? r : b));
  const yr = [-1.6, 3.4] as [number, number];
  const fmt = (v: number) => (Math.abs(v) < 1e-9 ? '0' : v.toFixed(2));
</script>

{#if mode === 'ridge'}
  <Widget title="Ridge coefficient paths against the effective degrees of freedom" onreset={() => (df = gcvBest.df)}>
    <div class="mx-auto max-w-3xl">
    <Plot x={[0, p + 0.9]} y={yr} height={340} xLabel="df(λ)" yLabel="coefficient" label="Ridge coefficients for eight features as the effective degrees of freedom grow">
      {#each FEATURE_NAMES as name, j (name)}
        <Line points={ridgePath.map((r) => [r.df, r.beta[j]!] as [number, number]).reverse()} concept="est" width={1.6} opacity={0.85} label={name} />
      {/each}
      <Line points={[[df, yr[0]], [df, yr[1]]]} concept="est" width={1.2} opacity={0.6} />
      <Line points={[[gcvBest.df, yr[0]], [gcvBest.df, yr[1]]]} concept="muted" width={1.5} dash="5 4" label="cross-validation choice" labelDx={6} labelDy={12} />
    </Plot>
    </div>
    {#snippet controls()}
      <Slider label="df(λ)" bind:value={df} min={0.2} max={p} step={0.01} concept="est" />
    {/snippet}
    {#snippet caption()}
      At df = {atDf.df.toFixed(2)} (λ = {atDf.lambda.toPrecision(2)}): {FEATURE_NAMES.map((n, j) => `${n} ${fmt(atDf.beta[j]!)}`).join(', ')}. Read from right to
      left: at df = 8 we have least squares; increasing λ pulls every coefficient smoothly towards 0, but none becomes exactly 0. The dashed line is the λ chosen
      by generalised cross-validation (df ≈ {gcvBest.df.toFixed(2)}). The data are synthetic: only x₁, x₂ and x₅ really matter.
    {/snippet}
  </Widget>
{:else}
  <Widget title="Ridge versus LASSO paths" onreset={() => (s = 0.5)}>
    <div class="grid gap-4 md:grid-cols-2">
      {#each [{ name: 'ridge', path: ridgeS }, { name: 'LASSO', path: lasso }] as panel (panel.name)}
        <div>
          <p class="mb-1 text-center text-sm font-medium">{panel.name}</p>
          <Plot x={[0, 1.12]} y={yr} height={300} xLabel="shrinkage factor" yLabel="coefficient" label={`${panel.name} coefficient paths against the shrinkage factor`}>
            {#each FEATURE_NAMES as name, j (name)}
              <Line points={panel.path.map((r) => [r.s, r.beta[j]!] as [number, number]).sort((a, b) => a[0] - b[0])} concept="est" width={1.6} opacity={0.85} label={name} />
            {/each}
            <Line points={[[s, yr[0]], [s, yr[1]]]} concept="muted" width={1.2} dash="4 3" />
          </Plot>
          <p class="mt-1 text-center font-mono text-xs">{FEATURE_NAMES.map((n, j) => `${n} ${fmt(nearestS(panel.path).beta[j]!)}`).join('  ')}</p>
        </div>
      {/each}
    </div>
    {#snippet controls()}
      <Slider label="shrinkage factor" bind:value={s} min={0.02} max={1} step={0.01} />
    {/snippet}
    {#snippet caption()}
      The shrinkage factor ‖β‖₁ / ‖β̂<sub>LS</sub>‖₁ runs from 0 (everything shrunk to zero) to 1 (least squares). LASSO paths hit zero one after another and stay
      there – at {s.toFixed(2)} it keeps {nearestS(lasso).beta.filter((b) => Math.abs(b) > 1e-9).length} of 8 features; ridge paths only approach zero.
    {/snippet}
  </Widget>
{/if}
