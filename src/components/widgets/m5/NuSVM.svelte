<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { twoClouds } from '../../../lib/data/m5';
  import { levelLine, linearKernel, nuSvm, type P2 } from '../../../lib/math/svm';

  /**
   * M5.10: ν-SVM on overlapping, unbalanced classes. The street is wᵀx + b = ±ρ. Bars compare the fraction
   * of margin errors (≤ ν) and of support vectors (≥ ν); above 2 min(n₊, n₋)/n the dual is infeasible.
   */
  const raw = twoClouds(40, 2.2, 14, 0.8);
  const keep = raw.x.map((_, i) => raw.y[i] === -1 || i % 5 !== 1);
  const X = raw.x.filter((_, i) => keep[i]);
  const Y = raw.y.filter((_, i) => keep[i]);
  const n = X.length;
  const nPos = Y.filter((y) => y === 1).length;
  const nNeg = n - nPos;
  const NU_MAX = (2 * Math.min(nPos, nNeg)) / n;
  const XD: [number, number] = [-3.5, 3.5];
  const YD: [number, number] = [-3, 3];
  let nu = $state(0.3);
  const fit = $derived(nuSvm(X, Y, linearKernel, nu));
  const errors = $derived(fit ? X.map((p, i) => Y[i]! * fit.f(p) < fit.rho - 1e-6) : X.map(() => false));
  const svs = $derived(fit ? fit.alpha.map((a) => a > 1e-9) : X.map(() => false));
  const fe = $derived(errors.filter(Boolean).length / n);
  const fs = $derived(svs.filter(Boolean).length / n);
  const ln = (level: number): P2[] => (fit ? (levelLine(fit.w, fit.b, level, XD, YD) ?? []) : []);
</script>

<Widget title="ν-SVM: ν bounds the margin errors from above and the support vectors from below" onreset={() => (nu = 0.3)}>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <Plot x={XD} y={YD} width={520} height={450} xLabel="x₁" yLabel="x₂" label="ν-SVM street with margin errors and support vectors marked">
      {#if fit}
        <Line points={ln(fit.rho)} concept="est" width={1.4} dash="6 4" />
        <Line points={ln(-fit.rho)} concept="est" width={1.4} dash="6 4" />
        <Line points={ln(0)} concept="est" width={2.6} />
      {/if}
      <Dots points={X.filter((_, i) => svs[i] && !errors[i])} concept="est" r={8.5} hollow />
      <Dots points={X.filter((_, i) => errors[i])} concept="post" r={8.5} hollow />
      <Dots points={X.filter((_, i) => Y[i] === 1)} concept="data" r={3.8} />
      <Dots points={X.filter((_, i) => Y[i] === -1)} concept="data" r={3.8} hollow />
    </Plot>
    <div class="text-sm">
      <p class="mb-2 text-center">fractions of the {n} training points</p>
      {#each [{ name: 'margin errors', v: fe, cls: 'bg-[var(--c-post)]' }, { name: 'support vectors', v: fs, cls: 'bg-[var(--c-est)]' }] as bar (bar.name)}
        <div class="mb-4">
          <div class="mb-1 flex justify-between"><span>{bar.name}</span><span class="font-mono text-xs">{fit ? bar.v.toFixed(3) : '–'}</span></div>
          <div class="relative h-4 rounded bg-surface-2">
            {#if fit}<div class={`h-4 rounded ${bar.cls}`} style={`width: ${100 * bar.v}%`}></div>{/if}
            <div class="absolute top-[-4px] h-6 w-0.5 bg-[var(--text)]" style={`left: ${100 * Math.min(nu, 1)}%`} aria-hidden="true"></div>
          </div>
        </div>
      {/each}
      <p class="text-xs text-muted">Black tick: ν = {nu.toFixed(2)}. Allowed range: ν ≤ 2 min(n₊, n₋)/n = 2·{Math.min(nPos, nNeg)}/{n} = {NU_MAX.toFixed(3)}.</p>
      <div class="relative mt-3 h-3 rounded bg-surface-2" aria-hidden="true">
        <div class="h-3 rounded-l bg-[var(--c-constraint)] opacity-40" style={`width: ${100 * NU_MAX}%`}></div>
        <span class="absolute top-4 right-0 text-xs text-muted">greyed: infeasible</span>
      </div>
    </div>
  </div>
  {#snippet controls()}
    <Slider label="ν" bind:value={nu} min={0.02} max={1} step={0.01} format={(v) => v.toFixed(2)} />
  {/snippet}
  {#snippet caption()}
    {#if fit}
      Σαᵢ = ν: each margin error (vermilion ring) pushes with the full 1/n, so there are at most νn = {(nu * n).toFixed(1)} of them – here {errors.filter(Boolean).length};
      reaching a total of ν needs at least νn pushing points – here {svs.filter(Boolean).length} support vectors (blue and vermilion rings). Margin level ρ =
      {fit.rho.toFixed(3)}.
    {:else}
      ν = {nu.toFixed(2)} exceeds {NU_MAX.toFixed(3)}: both classes must push equally hard (Σαᵢyᵢ = 0), and the smaller class ({nPos} points × 1/n) cannot supply ν/2. The
      dual is infeasible and the primal is unbounded below.
    {/if}
    Filled dots: class +1 ({nPos} points); hollow: class −1 ({nNeg} points).
  {/snippet}
</Widget>
