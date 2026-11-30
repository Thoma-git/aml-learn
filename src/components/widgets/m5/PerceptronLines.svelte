<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import { patients } from '../../../lib/data/m5';
  import { levelLine, linearKernel, perceptron, smo, type P2 } from '../../../lib/math/svm';
  import { rng } from '../../../lib/math/rng';

  /** M5.1: perceptron runs on shuffled orders give different separators; the maximum-margin line is unique. */
  const D = patients();
  const XD: [number, number] = [35.5, 40.5];
  const YD: [number, number] = [-0.5, 3.5];
  const svm = smo(D.x, D.y, linearKernel, 1e6, 1e-10);
  const g = rng(77);
  const shuffle = () => {
    const o = D.x.map((_, i) => i);
    for (let i = o.length - 1; i > 0; i--) {
      const j = Math.floor(g.uniform() * (i + 1));
      [o[i], o[j]] = [o[j]!, o[i]!];
    }
    return o;
  };
  let runs = $state(Array.from({ length: 6 }, () => perceptron(D.x, D.y, shuffle())));
  let showSvm = $state(true);
  const ln = (w: P2, b: number, level = 0): P2[] => levelLine(w, b, level, XD, YD) ?? [];
</script>

<Widget
  title="Many separating lines: the perceptron's choice depends on the order of the data"
  onreset={() => {
    showSvm = true;
  }}
>
  <Plot x={XD} y={YD} width={760} height={380} xLabel="body temperature (°C)" yLabel="cough duration (weeks)" label="Patients as points, several perceptron separators and the maximum-margin separator">
    {#each runs as r, i (i)}
      <Line points={ln(r.w, r.b)} concept="muted" width={1.3} opacity={0.75} />
    {/each}
    {#if showSvm}
      <Line points={ln(svm.w, svm.b, 1)} concept="est" width={1.4} dash="6 4" />
      <Line points={ln(svm.w, svm.b, -1)} concept="est" width={1.4} dash="6 4" />
      <Line points={ln(svm.w, svm.b)} concept="est" width={3} />
      <Line points={[[39.3, 0.1]]} concept="est" label="maximum margin" />
    {/if}
    <Dots points={D.x.filter((_, i) => D.y[i] === 1)} concept="data" r={4.5} />
    <Dots points={D.x.filter((_, i) => D.y[i] === -1)} concept="data" r={4.5} hollow />
    <Line points={[[39.3, 3.2]]} concept="muted" label="sick (filled)" />
    <Line points={[[35.7, 3.2]]} concept="muted" label="healthy (hollow)" />
  </Plot>
  {#snippet controls()}
    <button type="button" onclick={() => (runs = [...runs, perceptron(D.x, D.y, shuffle())])} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Run the perceptron again (new order)</button>
    <button type="button" onclick={() => (runs = runs.slice(0, 1))} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Keep one run</button>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={showSvm} /> show the maximum-margin line</label>
  {/snippet}
  {#snippet caption()}
    {runs.length} perceptron run{runs.length === 1 ? '' : 's'} (grey), each visiting the same patients in a different order. Every grey line separates the training data,
    but they differ, and some pass close to a patient – a small measurement error would flip that diagnosis. The maximum-margin line (blue, with its street) is the same
    every time and keeps the widest possible distance from both groups.
  {/snippet}
</Widget>
