<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Dots from '../../plot/Dots.svelte';
  import DensityShade from '../../plot/DensityShade.svelte';
  import { discData } from '../../../lib/data/m3';
  import { adaboostTrees, growTree, nn1, predictTree } from '../../../lib/math/ensembles';
  import type { P2 } from '../../../lib/math/svm';

  /**
   * M3.11 (EN.4): three classifiers on the same noisy disc data – a depth-2 tree, AdaBoost with 100 depth-3 trees and
   * 1-nearest neighbour. Axis-aligned edges give the trees away; pockets around single points show which models
   * interpolate the label noise.
   */
  const D = discData(200, 0.12, 8);
  const shallow = growTree(D.x, D.y, null, { maxDepth: 2 });
  const ada = adaboostTrees(D.x, D.y, 100, 3);
  const PANELS: { name: string; f: (p: P2) => number; note: string }[] = [
    { name: 'shallow tree (depth 2)', f: (p) => predictTree(shallow, p), note: 'one clean rectangle; noisy points ignored' },
    { name: 'AdaBoost, 100 trees', f: (p) => Math.sign(ada.trees.reduce((s, t, k) => s + ada.alphas[k]! * predictTree(t, p), 0)), note: 'axis-aligned, with small pockets around noisy points' },
    { name: '1-nearest neighbour', f: (p) => nn1(D.x, D.y, p), note: 'free-form edges; every noisy point gets its own island' },
  ];
  const trainErr = PANELS.map((P) => D.x.filter((p, i) => P.f(p) !== D.y[i]).length / D.x.length);
  let showNoise = $state(true);
</script>

<Widget title="Which classifier drew which region?" onreset={() => (showNoise = true)}>
  <div class="grid gap-3 md:grid-cols-3">
    {#each PANELS as P, k (P.name)}
      <div>
        <p class="mb-1 text-center text-sm font-medium">{P.name}</p>
        <Plot x={[0, 1]} y={[0, 1]} width={300} height={300} bare margin={{ top: 4, right: 4, bottom: 4, left: 4 }} label={`Decision region of the ${P.name}`}>
          <DensityShade f={(x, y) => (P.f([x, y]) > 0 ? 1 : 0)} n={75} levels={1} fill="var(--c-est)" maxOpacity={0.28} />
          <Dots points={D.x.filter((_, i) => D.y[i]! > 0)} concept="data" r={2.4} />
          <Dots points={D.x.filter((_, i) => D.y[i]! < 0)} concept="data" r={2.4} hollow />
          {#if showNoise}<Dots points={D.noisy.map((i) => D.x[i]!)} concept="post" r={5.5} hollow />{/if}
        </Plot>
        <p class="mt-1 text-center text-xs text-muted">{P.note}; training error {(100 * trainErr[k]!).toFixed(0)} %</p>
      </div>
    {/each}
  </div>
  {#snippet controls()}
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={showNoise} /> ring the {D.noisy.length} points with flipped labels</label>
  {/snippet}
  {#snippet caption()}
    True class: a disc in the middle; {Math.round((100 * D.noisy.length) / D.x.length)} % of the labels flipped. Shaded: predicted +. Filled dots: label +; hollow: label −. Both AdaBoost and
    1-NN reach zero training error, but AdaBoost keeps each noise pocket small and rectangular, while 1-NN gives every point its Voronoi cell.
  {/snippet}
</Widget>
