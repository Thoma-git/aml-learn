<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import QuadBoundary from './QuadBoundary.svelte';
  import { covarianceEllipse, type P2, type Sym2 } from '../../../lib/math/geometry2d';
  import { gauss2 } from '../../../lib/math/estimation';
  import { rng } from '../../../lib/math/rng';

  /**
   * M2.10, generative view: Gaussian classes x | y = k ~ N(μₖ, Σₖ) with prior P(y = 1) = π.
   * By Bayes' rule P(y = 1 | x) = σ(a(x)); a shared Σ makes a(x) linear (LDA), separate Σₖ quadratic (QDA).
   */
  const MU: [P2, P2] = [
    [-1, -0.4],
    [1, 0.5],
  ];
  const SHARED: Sym2 = [
    [0.9, 0.35],
    [0.35, 0.7],
  ];
  const SEP: [Sym2, Sym2] = [
    [
      [0.35, 0.05],
      [0.05, 0.3],
    ],
    [
      [1.6, -0.5],
      [-0.5, 1.1],
    ],
  ];
  let cov = $state<'shared' | 'separate'>('shared');
  let pi = $state(0.5);
  const S = $derived<[Sym2, Sym2]>(cov === 'shared' ? [SHARED, SHARED] : SEP);

  const inv = (A: Sym2): Sym2 => {
    const det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
    return [
      [A[1][1] / det, -A[0][1] / det],
      [-A[1][0] / det, A[0][0] / det],
    ];
  };
  const logN = (x: P2, m: P2, A: Sym2) => {
    const P = inv(A);
    const u = x[0] - m[0];
    const v = x[1] - m[1];
    const det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
    return -0.5 * (P[0][0] * u * u + 2 * P[0][1] * u * v + P[1][1] * v * v) - 0.5 * Math.log(det) - Math.log(2 * Math.PI);
  };
  /** a(x) = log π p(x | 1) − log (1 − π) p(x | 0) */
  const a = (x: P2) => Math.log(pi) + logN(x, MU[1], S[1]) - Math.log(1 - pi) - logN(x, MU[0], S[0]);

  const g = rng(23);
  const Z = Array.from({ length: 80 }, () => [g.normal(), g.normal()] as P2);
  const U = Z.map(() => g.uniform());
  const pts = $derived(Z.map((z, i) => ({ y: U[i]! < pi ? 1 : 0, p: gauss2(MU[U[i]! < pi ? 1 : 0], S[U[i]! < pi ? 1 : 0], z) })));
  const w = $derived.by(() => {
    const P = inv(SHARED);
    const d: P2 = [MU[1][0] - MU[0][0], MU[1][1] - MU[0][1]];
    return [P[0][0] * d[0] + P[0][1] * d[1], P[1][0] * d[0] + P[1][1] * d[1]];
  });
</script>

<Widget
  title="Generative view: Gaussian classes and the boundary they imply"
  onreset={() => {
    cov = 'shared';
    pi = 0.5;
  }}
>
  <Plot x={[-4, 4]} y={[-3, 3]} width={760} height={460} xLabel="x₁" yLabel="x₂" label="Two Gaussian classes, their covariance ellipses, and the region where P(y = 1 | x) exceeds one half">
    <QuadBoundary {a} />
    <Line points={covarianceEllipse(S[0], MU[0], 2)} concept="muted" width={1.5} dash="5 4" />
    <Line points={covarianceEllipse(S[1], MU[1], 2)} concept="muted" width={1.5} />
    <Dots points={pts.filter((q) => !q.y).map((q) => q.p)} concept="data" r={3.2} hollow />
    <Dots points={pts.filter((q) => q.y).map((q) => q.p)} concept="data" r={3.2} />
    <Line points={[[-3.8, 2.6]]} concept="est" label={cov === 'shared' ? 'boundary a(x) = 0: a line' : 'boundary a(x) = 0: a quadric'} />
  </Plot>
  {#snippet controls()}
    <Segmented label="Covariances" bind:value={cov} options={[{ value: 'shared', label: 'shared Σ (LDA)' }, { value: 'separate', label: 'separate Σₖ (QDA)' }]} />
    <Slider label="class prior π = P(y = 1)" bind:value={pi} min={0.1} max={0.9} step={0.01} format={(v) => v.toFixed(2)} concept="prior" />
  {/snippet}
  {#snippet caption()}
    {#if cov === 'shared'}
      With a shared covariance the quadratic terms cancel: P(y = 1 | x) = σ(wᵀx + b) with w = Σ⁻¹(μ₁ − μ₀) = (<span class="font-mono"
        >{w[0]!.toFixed(2)}, {w[1]!.toFixed(2)}</span
      >) – exactly logistic regression. The prior π only moves the line, through b.
    {:else}
      With different covariances the quadratic term −½ xᵀ(Σ₁⁻¹ − Σ₀⁻¹) x survives and the boundary curves around the tighter class.
    {/if}
    Shaded: where class 1 is more probable. Ellipses: two standard deviations of each class (dashed: class 0, hollow dots; solid: class 1, filled dots).
  {/snippet}
</Widget>
