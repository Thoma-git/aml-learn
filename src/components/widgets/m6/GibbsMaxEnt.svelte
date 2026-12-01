<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Area from '../../plot/Area.svelte';
  import Handle from '../../plot/Handle.svelte';
  import { costCurve } from '../../../lib/data/m6';
  import { gibbsGrid, gridEntropy, solveLambda } from '../../../lib/math/maxent';

  /**
   * M6.5: one constraint E[r(X)] = μ on X ∈ [0, 4]. The app solves for λ (bisection: the mean falls as λ grows)
   * and draws the max-ent density p(x) ∝ exp(−λ r(x)). μ below the uniform average needs λ > 0 (mass on low
   * cost), above it λ < 0; at the uniform average λ = 0.
   */
  const DX = 0.01;
  const XS = Array.from({ length: 401 }, (_, i) => i * DX);
  const R = XS.map(costCurve);
  const UNIF = R.reduce((s, v) => s + v, 0) / R.length;
  const MU_D: [number, number] = [0.5, 3];
  let mu = $state(0.8);
  const lambda = $derived(solveLambda(R, DX, mu) ?? 0);
  const p = $derived(gibbsGrid(R, DX, lambda));
  const H = $derived(gridEntropy(p, DX));
  const pmax = $derived(Math.max(1.2, ...p) * 1.08);
</script>

<Widget title="Maximum entropy with a measured average cost: the Gibbs distribution" onreset={() => (mu = 0.8)}>
  <div class="mx-auto max-w-2xl">
    <p class="mb-1 text-center text-sm">cost r(x) and the required average μ = E[r(X)] – drag μ</p>
    <Plot x={[0, 4]} y={[0, 4]} width={600} height={240} xLabel="x" yLabel="r(x)" label="Cost function with the required average cost">
      <Line points={XS.map((x, i) => [x, R[i]!] as [number, number])} concept="muted" width={2.4} label="r(x)" labelDx={-36} labelDy={-10} />
      <Line points={[[0, UNIF], [4, UNIF]]} concept="muted" width={1} dash="2 4" />
      <Line points={[[1.45, UNIF]]} concept="muted" label="uniform average" labelDx={0} labelDy={-6} />
      <Line points={[[0, mu], [4, mu]]} concept="constraint" width={1.8} dash="6 4" />
      <Line points={[[0.03, mu]]} concept="constraint" label="μ" labelDx={0} labelDy={-6} />
      <Handle x={3.85} y={mu} axis="y" concept="constraint" label="required average cost μ" valuetext={`μ = ${mu.toFixed(2)}, multiplier λ = ${lambda.toFixed(2)}`} step={[0, 0.02]} bounds={{ y: MU_D }} onchange={(_, y) => (mu = y)} />
    </Plot>
    <p class="mt-3 mb-1 text-center text-sm">max-ent density p(x) = exp(−λ r(x)) / Z</p>
    <Plot x={[0, 4]} y={[0, pmax]} width={600} height={240} xLabel="x" yLabel="p(x)" label="Maximum-entropy density for the required average cost">
      <Line points={[[0, 0.25], [4, 0.25]]} concept="muted" width={1} dash="4 4" label="uniform (λ = 0)" labelDx={-104} labelDy={-8} />
      <Area xs={XS} lower={XS.map(() => 0)} upper={p} concept="post" opacity={0.2} />
      <Line points={XS.map((x, i) => [x, p[i]!] as [number, number])} concept="post" width={2.4} />
    </Plot>
  </div>
  {#snippet caption()}
    μ = {mu.toFixed(2)} ⇒ λ = <span class="font-mono">{lambda.toFixed(2)}</span>, entropy {H.toFixed(3)} nats (uniform on [0, 4]: log 4 = {Math.log(4).toFixed(3)}). Asking for a low
    average cost forces a large λ: the shallow well empties and the mass piles into the deep one. At μ = {UNIF.toFixed(2)}, the uniform average, the constraint
    costs nothing and λ = 0. Above it λ turns negative and the density favours high cost. With r = R and λ = β this is the Gibbs posterior: λ is the inverse temperature.
  {/snippet}
</Widget>
