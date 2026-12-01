<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Arrow from '../../plot/Arrow.svelte';
  import Polygons from '../../plot/Polygons.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { viridis } from '../../plot/colormap';
  import { contour } from '../../../lib/math/svm';
  import { entropy } from '../../../lib/math/maxent';

  /**
   * M6.4: the feasible set of the max-ent problem. n = 3: the probability simplex (a triangle) coloured by H(p),
   * with a draggable distribution. n = 2: level curves of f(p) = Σ pᵢ log pᵢ and the constraint line p₁ + p₂ = 1;
   * at the optimum ∇f is parallel to ∇g = (1, 1).
   */
  type P2 = [number, number];
  let view = $state<'simplex' | 'tangent'>('simplex');
  const S3 = Math.sqrt(3) / 2;
  const V: P2[] = [
    [0, 0],
    [1, 0],
    [0.5, S3],
  ];
  const toXY = (p: number[]): P2 => [p[1]! + 0.5 * p[2]!, S3 * p[2]!];
  const toBary = (x: number, y: number): number[] => {
    const p3 = y / S3;
    const p2 = x - 0.5 * p3;
    const q = [1 - p2 - p3, p2, p3].map((v) => Math.max(0, v));
    const s = q.reduce((a, b) => a + b, 0);
    return q.map((v) => v / s);
  };
  const LOG3 = Math.log(3);
  const N = 36;
  const polys: { points: P2[]; fill: string }[] = [];
  const at = (i: number, j: number): number[] => [1 - (i + j) / N, i / N, j / N];
  const cell = (pts: number[][]) => {
    const c = [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k]!, 0) / pts.length);
    polys.push({ points: pts.map(toXY), fill: viridis(entropy(c) / LOG3) });
  };
  for (let i = 0; i < N; i++)
    for (let j = 0; i + j < N; j++) {
      cell([at(i, j), at(i + 1, j), at(i, j + 1)]);
      if (i + j + 2 <= N) cell([at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
    }

  let p = $state<number[]>([0.6, 0.3, 0.1]);
  const xy = $derived(toXY(p));
  const H3 = $derived(entropy(p));

  // n = 2
  let q = $state(0.2);
  const f2 = (a: number, b: number) => (a > 0 ? a * Math.log(a) : 0) + (b > 0 ? b * Math.log(b) : 0);
  const G = Array.from({ length: 81 }, (_, i) => i / 80);
  const VALUES = G.map((b) => G.map((a) => f2(a, b)));
  const LEVELS = [-0.7, -0.6, -0.5, -0.4, -0.3, -0.2, -0.1];
  const levelSegs = LEVELS.map((l) => contour(VALUES, G, G, l));
  const curSegs = $derived(contour(VALUES, G, G, f2(q, 1 - q)));
  const grad = $derived<P2>([Math.log(q) + 1, Math.log(1 - q) + 1]);
  const SC = 0.16;
  const tangential = $derived((grad[0] - grad[1]) / Math.SQRT2);
</script>

<Widget
  title="The feasible set of maximum entropy, and where the optimum sits"
  onreset={() => {
    view = 'simplex';
    p = [0.6, 0.3, 0.1];
    q = 0.2;
  }}
>
  {#if view === 'simplex'}
    <div class="mx-auto max-w-xl">
      <p class="mb-1 text-center text-sm">all distributions on three outcomes; colour = entropy (dark low, yellow high)</p>
      <Plot x={[-0.1, 1.1]} y={[-0.1, 0.96]} width={480} height={424} bare margin={{ top: 10, right: 10, bottom: 10, left: 10 }} label="Probability simplex for three outcomes coloured by entropy">
        <Polygons {polys} />
        <Line points={[...V, V[0]!]} concept="muted" width={1.4} />
        <Line points={[[0.5, S3 / 3]]} concept="muted" label="maximum: log 3" labelDx={8} labelDy={-6} />
        <Dots points={[[0.5, S3 / 3]]} concept="post" r={4} />
        <Line points={[[-0.08, -0.06]]} concept="muted" label="p₁ = 1" labelDx={0} labelDy={0} clip={false} />
        <Line points={[[0.94, -0.06]]} concept="muted" label="p₂ = 1" labelDx={0} labelDy={0} clip={false} />
        <Line points={[[0.46, S3 + 0.06]]} concept="muted" label="p₃ = 1" labelDx={0} labelDy={0} clip={false} />
        <Line points={[[0.44, -0.06]]} concept="muted" label="log 2" labelDx={0} labelDy={0} clip={false} />
        <Handle
          x={xy[0]}
          y={xy[1]}
          concept="est"
          label="distribution on three outcomes"
          valuetext={`p = (${p.map((v) => v.toFixed(2)).join(', ')}), entropy ${H3.toFixed(3)} nats`}
          step={[0.01, 0.01]}
          onchange={(x, y) => (p = toBary(x, y))}
        />
      </Plot>
    </div>
  {:else}
    <div class="mx-auto max-w-xl">
      <p class="mb-1 text-center text-sm">two outcomes: level curves of f(p) = p₁ log p₁ + p₂ log p₂ and the line p₁ + p₂ = 1</p>
      <Plot x={[0, 1]} y={[0, 1]} width={480} height={450} xLabel="p₁" yLabel="p₂" label="Level curves of the negative entropy and the normalisation constraint">
        {#each levelSegs as segs, k (k)}
          {#each segs as s, m (m)}
            <Line points={s} concept="muted" width={0.9} opacity={0.7} />
          {/each}
        {/each}
        {#each curSegs as s, m (m)}
          <Line points={s} concept="est" width={2} />
        {/each}
        <Line points={[[0, 1], [1, 0]]} concept="constraint" width={2.6} />
        <Line points={[[0.86, 0.14]]} concept="constraint" label="p₁ + p₂ = 1" labelDx={10} labelDy={0} />
        <Dots points={[[0.5, 0.5]]} concept="post" r={4} />
        <Arrow from={[q, 1 - q]} to={[q + SC * grad[0], 1 - q + SC * grad[1]]} concept="est" label="∇f" />
        <Arrow from={[q, 1 - q]} to={[q + SC * 0.7, 1 - q + SC * 0.7]} concept="constraint" label="∇g" labelDx={6} labelDy={10} />
        <Handle
          x={q}
          y={1 - q}
          concept="est"
          label="distribution on two outcomes"
          valuetext={`p = (${q.toFixed(2)}, ${(1 - q).toFixed(2)}), f = ${f2(q, 1 - q).toFixed(3)}`}
          step={[0.01, 0.01]}
          onchange={(x, y) => (q = Math.min(0.98, Math.max(0.02, (x - y + 1) / 2)))}
        />
      </Plot>
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={view} options={[{ value: 'simplex', label: 'n = 3: the simplex' }, { value: 'tangent', label: 'n = 2: tangency' }]} />
  {/snippet}
  {#snippet caption()}
    {#if view === 'simplex'}
      p = ({p.map((v) => v.toFixed(2)).join(', ')}): H = <span class="font-mono">{H3.toFixed(3)}</span> nats. The feasible set {'{'}p ≥ 0, Σ pᵢ = 1{'}'} is a triangle; H is 0 at
      the corners, log 2 = {Math.log(2).toFixed(3)} at the middle of each edge and largest, log 3 = {LOG3.toFixed(3)}, at the centre (1/3, 1/3, 1/3). H is concave, so this is the only
      peak – no local maxima to get stuck in.
    {:else}
      p = ({q.toFixed(2)}, {(1 - q).toFixed(2)}): ∇f = ({grad[0].toFixed(2)}, {grad[1].toFixed(2)}), component along the line <span class="font-mono">{tangential.toFixed(3)}</span>. Moving along the
      line still lowers f unless that component is 0. It vanishes only at p* = (½, ½), where the bold level curve just touches the line and ∇f(p*) = (0.31, 0.31) = −λ*∇g with
      λ* = log 2 − 1.
    {/if}
    Drag the point or use the arrow keys.
  {/snippet}
</Widget>
