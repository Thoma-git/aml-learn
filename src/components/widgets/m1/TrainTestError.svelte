<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { fStar } from '../../../lib/data/m3';
  import { rng } from '../../../lib/math/rng';
  import { polyDesign, polyRow, ridgeSolve, dot, type Vec } from '../../../lib/math/regression';

  /**
   * M1.10: training error falls with complexity while test error is U-shaped. And choosing the model
   * by its test error makes the reported test error too optimistic.
   */
  const DEG = Array.from({ length: 13 }, (_, k) => k);
  const SIG = 0.3;
  const N = 20;
  const DEG_SELECT = Array.from({ length: 10 }, (_, k) => k); // candidates for model selection
  const sample = (g: ReturnType<typeof rng>, n: number) => {
    const xs = Array.from({ length: n }, (_, i) => (i + g.uniform()) / n);
    return { xs, ys: xs.map((x) => fStar(x) + SIG * g.normal()) };
  };
  const fit = (xs: Vec, ys: Vec, k: number) => ridgeSolve(polyDesign(xs, k, [0, 1]), ys, 0, 1e-9);
  const mse = (w: Vec, k: number, xs: Vec, ys: Vec) => xs.reduce((s, x, i) => s + (dot(polyRow(x, k, [0, 1]), w) - ys[i]!) ** 2, 0) / xs.length;

  let degree = $state(3);
  let mode = $state<'honest' | 'peek'>('honest');

  // one dataset for the curves
  const g = rng(31);
  const train = sample(g, N);
  const test = sample(g, N);
  const fits = DEG.map((k) => fit(train.xs, train.ys, k));
  const trainErr = DEG.map((k) => mse(fits[k]!, k, train.xs, train.ys));
  const testErr = DEG.map((k) => mse(fits[k]!, k, test.xs, test.ys));

  // the peeking experiment, repeated 200 times
  const REPS = 400;
  const exp = (() => {
    const out = { honest: { reported: 0, truth: 0 }, peek: { reported: 0, truth: 0 } };
    for (let r = 0; r < REPS; r++) {
      const h = rng(900 + r);
      const tr = sample(h, N);
      const va = sample(h, N);
      const te = sample(h, N);
      const fresh = sample(h, 400);
      const ws = DEG_SELECT.map((k) => fit(tr.xs, tr.ys, k));
      const kVal = DEG_SELECT.reduce((b, k) => (mse(ws[k]!, k, va.xs, va.ys) < mse(ws[b]!, b, va.xs, va.ys) ? k : b), 0);
      const kTest = DEG_SELECT.reduce((b, k) => (mse(ws[k]!, k, te.xs, te.ys) < mse(ws[b]!, b, te.xs, te.ys) ? k : b), 0);
      out.honest.reported += mse(ws[kVal]!, kVal, te.xs, te.ys) / REPS;
      out.honest.truth += mse(ws[kVal]!, kVal, fresh.xs, fresh.ys) / REPS;
      out.peek.reported += mse(ws[kTest]!, kTest, te.xs, te.ys) / REPS;
      out.peek.truth += mse(ws[kTest]!, kTest, fresh.xs, fresh.ys) / REPS;
    }
    return out;
  })();
  const shown = $derived(exp[mode]);
  const yCap = 0.6;
  const cap = (v: number) => Math.min(v, yCap);
</script>

<Widget
  title="Training error, test error, and why you must not peek"
  onreset={() => {
    degree = 3;
    mode = 'honest';
  }}
>
  <div class="grid gap-4 lg:grid-cols-2">
    <Plot x={[0, 1]} y={[-1.8, 1.8]} height={280} xLabel="x" yLabel="y" label={`Polynomial of degree ${degree} fitted to the training points, with the test points`}>
      <Line fn={fStar} concept="truth" width={2} label="f*" />
      <Line fn={(x) => dot(polyRow(x, degree, [0, 1]), fits[degree]!)} concept="est" width={2.5} samples={240} label="f̂" labelDy={14} />
      <Dots points={train.xs.map((x, i) => [x, train.ys[i]!] as [number, number])} concept="data" r={3.5} />
      <Dots points={test.xs.map((x, i) => [x, test.ys[i]!] as [number, number])} concept="data" r={3.5} hollow />
    </Plot>
    <Plot x={[0, 12]} y={[0, yCap]} height={280} xTicks={12} xLabel="model complexity (degree)" yLabel="mean squared error" label="Training error and test error as the degree grows">
      <Line points={DEG.map((k) => [k, cap(trainErr[k]!)] as [number, number])} concept="data" width={2} label="train" labelDy={-8} />
      <Line points={DEG.map((k) => [k, cap(testErr[k]!)] as [number, number])} concept="est" width={2.2} dash="6 4" label="test" labelDy={8} />
      <Line points={[[degree, 0], [degree, yCap]]} concept="muted" width={1} dash="3 3" />
    </Plot>
  </div>
  <div class="mt-4 rounded-lg bg-bg px-4 py-3 text-sm">
    <div class="flex flex-wrap items-center gap-3">
      <span class="font-medium">Choose the degree</span>
      <Segmented label="How the degree is chosen" bind:value={mode} options={[{ value: 'honest', label: 'on a separate validation set' }, { value: 'peek', label: 'on the test set (peeking)' }]} />
    </div>
    <p class="mt-2">
      Over {REPS} repetitions, choosing a degree from 0 to 9: reported test error <span class="font-mono font-semibold">{shown.reported.toFixed(3)}</span> vs. the true error of the chosen model on
      new data <span class="font-mono font-semibold">{shown.truth.toFixed(3)}</span> –
      {#if shown.reported < shown.truth * 0.93}
        <span class="font-semibold text-c-post">the report is too optimistic.</span>
      {:else}
        <span class="font-semibold text-c-truth">the report is honest.</span>
      {/if}
    </p>
  </div>
  {#snippet controls()}
    <Slider label="degree" bind:value={degree} min={0} max={12} step={1} format={(v) => v.toFixed(0)} concept="est" />
  {/snippet}
  {#snippet caption()}
    Filled dots: training data; hollow dots: test data. Degree {degree}: training error {trainErr[degree]!.toFixed(3)}, test error {testErr[degree]!.toFixed(3)}.
    Training error only goes down as the model grows; test error goes down, then up. Picking the degree with the smallest test error makes the chosen model
    depend on the test set, so its test error no longer estimates its error on new data.
  {/snippet}
</Widget>
