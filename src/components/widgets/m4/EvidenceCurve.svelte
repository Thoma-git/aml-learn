<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Area from '../../plot/Area.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import { evidenceData } from '../../../lib/data/m4';
  import { gpPosterior, logEvidence, rbf } from '../../../lib/math/gp';

  /** M4.10: log evidence of an RBF GP over the lengthscale ℓ (σ_f² = 1, σ_n² = 0.04), with the posterior at the chosen ℓ. */
  const D = evidenceData();
  const SN2 = 0.04;
  const GRID = Array.from({ length: 161 }, (_, i) => -3.3 + (6.6 * i) / 160);
  const LS = Array.from({ length: 81 }, (_, i) => 10 ** (-1 + (Math.log10(8) + 1) * (i / 80)));
  const curve = LS.map((l) => [l, logEvidence(rbf(l, 1), D.x, D.y, SN2)] as [number, number]);
  const best = curve.reduce((a, c) => (c[1] > a[1] ? c : a));
  const at = (l: number) => logEvidence(rbf(l, 1), D.x, D.y, SN2);
  const MARKS = [0.15, 1, 6].map((l) => [l, at(l)] as [number, number]);
  const lo = Math.min(...curve.map((c) => c[1]));
  let ell = $state(1);
  const post = $derived(gpPosterior(rbf(ell, 1), D.x, D.y, SN2, GRID));
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 300), easing: cubicOut };
  const pT = Tween.of(() => ({ m: post.mean, sd: post.varF.map(Math.sqrt) }), motion);
</script>

<Widget title="The evidence picks a lengthscale: data fit against complexity" onreset={() => (ell = 1)}>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">log evidence log p(y | ℓ); drag the marker</p>
      <Plot x={[0.1, 8]} y={[lo - 2, best[1] + 4]} xLog xTickValues={[0.1, 0.3, 1, 3, 8]} width={460} height={300} xLabel="lengthscale ℓ" label="Log evidence against the lengthscale on a logarithmic axis">
        <Line points={curve} concept="lik" width={2.4} />
        <Dots points={MARKS} concept="lik" r={3.5} hollow />
        <Handle bind:x={ell} y={at(ell)} axis="x" concept="lik" label="lengthscale" valuetext={`ℓ = ${ell.toFixed(2)}, log evidence ${at(ell).toFixed(1)}`} step={[0.01, 1]} bounds={{ x: [0.1, 8] }} />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">posterior with ℓ = {ell.toFixed(2)} (mean ± 2σ of f)</p>
      <Plot x={[-3.3, 3.3]} y={[-2.5, 2.5]} width={460} height={300} xLabel="x" label="GP posterior for the chosen lengthscale">
        <Area xs={GRID} lower={pT.current.m.map((m, i) => m - 2 * pT.current.sd[i]!)} upper={pT.current.m.map((m, i) => m + 2 * pT.current.sd[i]!)} concept="post" opacity={0.18} />
        <Line points={GRID.map((x, i) => [x, pT.current.m[i]!] as [number, number])} concept="post" width={2.5} />
        <Dots points={D.x.map((x, i) => [x, D.y[i]!] as [number, number])} concept="data" r={3.5} />
      </Plot>
    </div>
  </div>
  {#snippet caption()}
    log p(y) = −½ yᵀC⁻¹y − ½ log det C − (n/2) log 2π with C = K + σ_n²I. Here: <span class="font-mono">{at(ell).toFixed(1)}</span> at ℓ = {ell.toFixed(2)}; maximum
    <span class="font-mono">{best[1].toFixed(1)}</span> at ℓ ≈ {best[0].toFixed(2)}. Hollow dots: ℓ = 0.15 ({MARKS[0]![1].toFixed(1)}), 1 ({MARKS[1]![1].toFixed(1)}) and 6
    ({MARKS[2]![1].toFixed(1)}). A tiny ℓ chases every point but could have explained almost any data, so it gives this data set little probability; a long ℓ cannot follow
    the data at all.
  {/snippet}
</Widget>
