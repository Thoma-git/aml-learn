<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Region from '../../plot/Region.svelte';
  import ClickLayer from '../../plot/ClickLayer.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { cowsCamels } from '../../../lib/data/m7';
  import { logisticFit2 } from '../../../lib/math/estimation';
  import { levelLine, type P2 } from '../../../lib/math/svm';

  /**
   * M7.2 key widget: x₁ = animal shape (the cause), x₂ = background (the shortcut). Training photos sit on the
   * diagonal – cows on grass, camels in the desert – so a logistic regression leans on the background too and its
   * boundary tilts. Counterexamples in training (slider) straighten it; off-diagonal test photos expose it.
   */
  const XD: [number, number] = [-2.3, 2.3];
  let off = $state(0);
  let tests = $state<P2[]>([]);
  const train = $derived(cowsCamels(40, off, 21));
  const fit = $derived(logisticFit2(train.pts, train.y, 0.1));
  const score = (p: P2) => fit.w[0] * p[0] + fit.w[1] * p[1] + fit.b;
  const acc = (pts: P2[], y: number[], f: (p: P2) => number) => pts.filter((p, i) => (f(p) > 0 ? 1 : 0) === y[i]).length / pts.length;
  const swapped = cowsCamels(40, 1, 77);
  const accTrain = $derived(acc(train.pts, train.y, score));
  const accSwap = $derived(acc(swapped.pts, swapped.y, score));
  const accTrainIdeal = $derived(acc(train.pts, train.y, (p) => p[0]));
  const learned = $derived(levelLine(fit.w, fit.b, 0, XD, XD) ?? []);
  const labelAt = $derived.by((): P2 => {
    if (learned.length < 2) return [0, 0];
    const [u, v] = learned[0]![1] > learned[1]![1] ? [learned[0]!, learned[1]!] : [learned[1]!, learned[0]!];
    return [u[0] + 0.85 * (v[0] - u[0]), u[1] + 0.85 * (v[1] - u[1])];
  });
  const angle = $derived((Math.atan2(Math.abs(fit.w[1]), Math.abs(fit.w[0])) * 180) / Math.PI);
  const add = (p: P2) => (tests = [...tests.slice(-5), p]);
  const sq = (x0: number, x1: number, y0: number, y1: number): P2[] => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
</script>

<Widget
  name="shortcut-toy"
  state={{ off, swapped: accSwap }}
  title="Shortcut learning: cows on grass, camels in the desert"
  onreset={() => {
    off = 0;
    tests = [];
  }}
>
  <div class="mx-auto max-w-2xl">
    <Plot x={XD} y={XD} width={560} height={500} xLabel="animal shape: cow ← → camel" yLabel="background: grass ↓ desert ↑" label="Training photos by animal shape and background, with the learned and the causal decision boundary">
      <Region points={sq(XD[0], 0, 0, XD[1])} concept="muted" fillOpacity={0.07} strokeWidth={0} />
      <Region points={sq(0, XD[1], XD[0], 0)} concept="muted" fillOpacity={0.07} strokeWidth={0} />
      <Line points={[[-2.15, 0.22]]} concept="muted" label="cow in the desert" labelDx={0} labelDy={0} />
      <Line points={[[0.95, -0.25]]} concept="muted" label="camel on grass" labelDx={0} labelDy={0} />
      <Line points={[[0, XD[0]], [0, XD[1]]]} concept="truth" width={2} dash="7 4" />
      <Line points={[[0.05, 2.1]]} concept="truth" label="causal: shape only" labelDx={4} labelDy={0} />
      {#if learned.length}
        <Line points={learned} concept="est" width={2.6} />
        <Line points={[labelAt]} concept="est" label="learned" labelDx={10} labelDy={-4} />
      {/if}
      <Dots points={train.pts.filter((_, i) => train.y[i] === 0)} concept="data" r={3.6} hollow />
      <Dots points={train.pts.filter((_, i) => train.y[i] === 1)} concept="data" r={3.6} />
      {#each tests as t, i (i)}
        <Dots points={[t]} concept="post" r={7} hollow />
        <Line points={[t]} concept="post" label={score(t) > 0 ? 'camel' : 'cow'} labelDx={9} labelDy={4} />
      {/each}
      <ClickLayer onadd={(x, y) => add([x, y])} />
    </Plot>
  </div>
  {#snippet controls()}
    <Slider label="training photos with the other background" bind:value={off} min={0} max={0.5} step={0.025} format={(v) => `${Math.round(100 * v)} %`} />
    <button type="button" onclick={() => add([-1, 1])} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Test a cow in the desert</button>
    <button type="button" onclick={() => add([1, -1])} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Test a camel on grass</button>
  {/snippet}
  {#snippet caption()}
    Hollow dots: cows; filled dots: camels. Training accuracy: learned boundary {Math.round(100 * accTrain)} %, shape-only boundary {Math.round(100 * accTrainIdeal)} % – the training data
    cannot tell them apart. On 80 photos with swapped backgrounds the learned boundary scores <span class="font-mono">{Math.round(100 * accSwap)} %</span>. Its tilt:
    {angle.toFixed(0)}° away from vertical{angle > 15 ? ', because in training the background predicts the label as well as the shape does' : ': the counterexamples show that the background does not decide the label'}. Add counterexamples to training and the tilt shrinks; click
    the plot or use the buttons to test single photos (vermilion rings, with the learned answer).
  {/snippet}
</Widget>
