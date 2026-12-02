<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Dots from '../../plot/Dots.svelte';
  import DensityShade from '../../plot/DensityShade.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { moons } from '../../../lib/data/m3';
  import { bag, growTree, predictTree } from '../../../lib/math/ensembles';
  import { rng } from '../../../lib/math/rng';
  import type { P2 } from '../../../lib/math/svm';

  /**
   * M3.10: bagging deep decision trees on two half-moons. One bootstrap resample is shown (dot size = how often
   * each point was drawn, never-drawn points faint); the shaded region is the majority vote of the first B trees.
   * The random-forest switch lets each split see only one random feature: the trees disagree more, and the
   * vote improves.
   */
  const TRAIN = moons(120, 0.09, 3);
  const TEST = moons(1500, 0.09, 99);
  const G = 60;
  const GRID: P2[] = [];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) GRID.push([(i + 0.5) / G, (j + 0.5) / G]);
  let B = $state(1);
  let forest = $state(false);
  let shown = $state(0);
  let view = $state<'vote' | 'tree'>('vote');
  const MAXB = 50;
  const model = $derived(bag(TRAIN.x, TRAIN.y, MAXB, { maxDepth: 20, mtry: forest ? 1 : undefined }, rng(forest ? 11 : 7)));
  // predictions of every tree on the grid and on the test set
  const gridPred = $derived(model.trees.map((t) => GRID.map((p) => predictTree(t, p))));
  const testPred = $derived(model.trees.map((t) => TEST.x.map((p) => predictTree(t, p))));
  const NB = $derived(Math.round(B));
  const sel = $derived(Math.min(shown, NB - 1));
  const gridVote = $derived(GRID.map((_, k) => (view === 'tree' ? gridPred[sel]![k]! : gridPred.slice(0, NB).reduce((s, row) => s + row[k]!, 0))));
  const lookup = (x: number, y: number) => {
    const i = Math.min(G - 1, Math.floor(x * G));
    const j = Math.min(G - 1, Math.floor(y * G));
    return gridVote[j * G + i]! > 0 ? 1 : 0;
  };
  const errOf = (pred: number[]) => pred.filter((v, i) => v !== TEST.y[i]).length / TEST.x.length;
  const voteErr = $derived(errOf(TEST.x.map((_, i) => (testPred.slice(0, NB).reduce((s, row) => s + row[i]!, 0) >= 0 ? 1 : -1))));
  const singleErr = errOf(TEST.x.map((p) => predictTree(growTree(TRAIN.x, TRAIN.y, null, { maxDepth: 20 }), p)));
  const corr = $derived.by(() => {
    const P = testPred.slice(0, 15);
    let s = 0;
    let c = 0;
    for (let a = 0; a < P.length; a++)
      for (let b = a + 1; b < P.length; b++) {
        const A = P[a]!;
        const Bv = P[b]!;
        const ma = A.reduce((x, y) => x + y, 0) / A.length;
        const mb = Bv.reduce((x, y) => x + y, 0) / Bv.length;
        let sab = 0;
        let saa = 0;
        let sbb = 0;
        A.forEach((v, i) => {
          sab += (v - ma) * (Bv[i]! - mb);
          saa += (v - ma) ** 2;
          sbb += (Bv[i]! - mb) ** 2;
        });
        s += sab / Math.sqrt(saa * sbb);
        c++;
      }
    return s / c;
  });
  const counts = $derived(model.counts[sel]!);
  const frac = $derived({
    never: counts.filter((v) => v === 0).length / counts.length,
    once: counts.filter((v) => v === 1).length / counts.length,
    more: counts.filter((v) => v > 1).length / counts.length,
  });
  const pts = (cls: number, k: number) => TRAIN.x.filter((_, i) => TRAIN.y[i] === cls && (k >= 3 ? counts[i]! >= 3 : counts[i] === k));
</script>

<Widget
  title="Bagging: bootstrap resamples, many deep trees, one vote"
  onreset={() => {
    B = 1;
    forest = false;
    shown = 0;
    view = 'vote';
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <Plot x={[0, 1]} y={[0, 1]} width={520} height={500} xLabel="x₁" yLabel="x₂" label="Training points of one bootstrap resample and the bagged decision region">
      <DensityShade f={lookup} n={G} levels={1} fill="var(--c-est)" maxOpacity={0.2} />
      {#each [1, -1] as cls (cls)}
        <Dots points={pts(cls, 0)} concept="data" r={2.6} hollow={cls < 0} opacity={0.3} />
        <Dots points={pts(cls, 1)} concept="data" r={3.4} hollow={cls < 0} />
        <Dots points={pts(cls, 2)} concept="data" r={5} hollow={cls < 0} />
        <Dots points={pts(cls, 3)} concept="data" r={6.6} hollow={cls < 0} />
      {/each}
    </Plot>
    <div class="space-y-3 text-sm">
      <p>
        <b>Resample {sel + 1}</b>: {Math.round(100 * (1 - frac.never))} % of the {TRAIN.x.length} points drawn at least once ({Math.round(100 * frac.once)} % once,
        {Math.round(100 * frac.more)} % several times), {Math.round(100 * frac.never)} % never (faint: out of bag). Dot size = number of copies.
      </p>
      <table class="w-full font-mono text-xs">
        <tbody>
          <tr><td class="py-0.5 font-sans">test error, one deep tree</td><td class="text-right">{(100 * singleErr).toFixed(1)} %</td></tr>
          <tr><td class="py-0.5 font-sans">test error, vote of {NB} {forest ? 'forest trees' : 'bagged trees'}</td><td class="text-right font-semibold">{(100 * voteErr).toFixed(1)} %</td></tr>
          <tr><td class="py-0.5 font-sans">average correlation between trees</td><td class="text-right">{corr.toFixed(3)}</td></tr>
        </tbody>
      </table>
      <p class="text-xs text-muted">Shaded: predicted class + ({view === 'vote' ? `majority of ${NB} trees` : `tree ${sel + 1} alone`}). Filled dots: class +; hollow: class −.</p>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Region" bind:value={view} options={[{ value: 'vote', label: 'majority vote' }, { value: 'tree', label: 'one tree' }]} />
    <Slider label="trees B" bind:value={B} min={1} max={MAXB} step={1} format={(v) => String(Math.round(v))} />
    <button type="button" onclick={() => (shown = (sel + 1) % NB)} disabled={NB < 2} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Show the next resample</button>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={forest} /> random forest: one random feature per split</label>
  {/snippet}
  {#snippet caption()}
    A single deep tree fits every wiggle of its training set (high variance). Each bootstrap set holds only about 63 % of the distinct points, so the trees differ – and
    their vote is smoother and more accurate. They still share most of their data, so they stay correlated: the variance floor ρσ² of M3.9. Restricting each split to a random
    feature lowers the correlation and with it the floor.
  {/snippet}
</Widget>
