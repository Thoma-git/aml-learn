<script lang="ts">
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Area from '../../plot/Area.svelte';
  import Dots from '../../plot/Dots.svelte';
  import { MATCH_OBS } from '../../../lib/data/m4';
  import { gpPosterior, rbf } from '../../../lib/math/gp';

  /**
   * Figure of the hyperparameter-matching worked example: GP posteriors (mean ± one sd of f) for four
   * (σ_f², ℓ) combinations on the same four observations, labelled A–D only. The solution names them.
   */
  const GRID = Array.from({ length: 201 }, (_, i) => -5 + i / 20);
  const PANELS: [string, number, number][] = [
    ['A', 2.25, 1.2],
    ['B', 0.25, 0.35],
    ['C', 0.25, 1.2],
    ['D', 2.25, 0.35],
  ];
  const posts = PANELS.map(([name, sf2, ell]) => {
    const p = gpPosterior(rbf(ell, sf2), MATCH_OBS.x, MATCH_OBS.y, 0.01, GRID);
    return { name, m: p.mean, sd: p.varF.map(Math.sqrt) };
  });
</script>

<figure class="not-prose my-4 grid grid-cols-1 gap-3 font-sans sm:grid-cols-2" aria-label="Four GP posteriors labelled A to D on the same four observations">
  {#each posts as p (p.name)}
    <div>
      <p class="text-center text-sm font-semibold">{p.name}</p>
      <Plot x={[-5, 5]} y={[-2, 2]} width={400} height={200} xTicks={5} yTicks={4} label={`Posterior ${p.name}: mean and band of one standard deviation`}>
        <Area xs={GRID} lower={p.m.map((m, i) => m - p.sd[i]!)} upper={p.m.map((m, i) => m + p.sd[i]!)} concept="post" opacity={0.2} />
        <Line points={GRID.map((x, i) => [x, p.m[i]!] as [number, number])} concept="post" width={2} />
        <Dots points={MATCH_OBS.x.map((x, i) => [x, MATCH_OBS.y[i]!] as [number, number])} concept="data" r={4} />
      </Plot>
    </div>
  {/each}
</figure>
