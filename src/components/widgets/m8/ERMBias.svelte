<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { rng } from '../../../lib/math/rng';

  /**
   * M8.2: x uniform on [0, 1], concept c = [0.3, 0.7]. A hypothesis fixed in advance has an unbiased training error
   * (histogram centred on its true error, spread ∝ 1/√n). The ERM winner among 100 random intervals is chosen on the
   * same sample: its training error sits left of its true error.
   */
  const C: [number, number] = [0.3, 0.7];
  const H0: [number, number] = [0.22, 0.6];
  const CLASS: [number, number][] = (() => {
    const r = rng(808);
    return Array.from({ length: 100 }, () => {
      const a = r.uniform();
      const b = r.uniform();
      return [Math.min(a, b), Math.max(a, b)] as [number, number];
    });
  })();
  const inI = (I: [number, number], x: number) => x >= I[0] && x <= I[1];
  /** true error of an interval: length of its symmetric difference with c */
  const trueErr = (I: [number, number]) => {
    const inter = Math.max(0, Math.min(I[1], C[1]) - Math.max(I[0], C[0]));
    return I[1] - I[0] + (C[1] - C[0]) - 2 * inter;
  };
  const TRUE = CLASS.map(trueErr);
  const BEST = Math.min(...TRUE);
  const TRIALS = 600;
  let n = $state(20);
  let mode = $state<'fixed' | 'erm'>('fixed');
  const res = $derived.by(() => {
    const r = rng(17);
    const N = Math.round(n);
    const train: number[] = [];
    const truth: number[] = [];
    for (let t = 0; t < TRIALS; t++) {
      const xs = Array.from({ length: N }, () => r.uniform());
      const lab = xs.map((x) => inI(C, x));
      const emp = (I: [number, number]) => xs.reduce((s, x, i) => s + (inI(I, x) !== lab[i] ? 1 : 0), 0) / N;
      if (mode === 'fixed') {
        train.push(emp(H0));
        truth.push(trueErr(H0));
      } else {
        let bi = 0;
        let be = Infinity;
        CLASS.forEach((I, k) => {
          const e = emp(I);
          if (e < be) {
            be = e;
            bi = k;
          }
        });
        train.push(be);
        truth.push(TRUE[bi]!);
      }
    }
    return { train, truth };
  });
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const EDGES = Array.from({ length: 31 }, (_, i) => i / 50);
  const hist = (v: number[]) => EDGES.slice(0, -1).map((e, i) => v.filter((x) => x >= e && x < EDGES[i + 1]!).length);
  const hTrain = $derived(hist(res.train));
  const hTrue = $derived(hist(res.truth));
  const ymax = $derived(Math.max(...hTrain, ...(mode === 'erm' ? hTrue : []), 1) * 1.15);
</script>

<Widget
  title="Training error: honest for a fixed hypothesis, optimistic for the ERM winner"
  onreset={() => {
    n = 20;
    mode = 'fixed';
  }}
>
  <div class="mx-auto max-w-2xl">
    <p class="mb-1 text-center text-sm">
      {mode === 'fixed' ? `training error of the fixed interval [${H0[0]}, ${H0[1]}] on ${TRIALS} samples` : `the ERM winner among 100 intervals, on ${TRIALS} samples`}
    </p>
    <Plot x={[0, 0.6]} y={[0, ymax]} width={620} height={300} xLabel="error" yLabel="samples" label="Histogram of training errors and, for ERM, the winner's true errors">
      {#if mode === 'erm'}
        <Histogram edges={EDGES} heights={hTrue} concept="post" outline dash="4 3" />
      {/if}
      <Histogram edges={EDGES} heights={hTrain} concept="est" opacity={0.5} />
      {#if mode === 'fixed'}
        <Line points={[[trueErr(H0), 0], [trueErr(H0), ymax]]} concept="truth" width={2.2} dash="6 4" label="true error" labelDx={6} labelDy={14} />
      {:else}
        <Line points={[[BEST, 0], [BEST, ymax]]} concept="truth" width={2} dash="6 4" label="best in class" labelDx={6} labelDy={14} />
      {/if}
      <Line points={[[mean(res.train), 0], [mean(res.train), ymax * 0.93]]} concept="est" width={1.6} dash="3 3" />
      <Line points={[[mean(res.train), ymax * 0.93]]} concept="est" label="mean training error" labelDx={-138} labelDy={0} />
      {#if mode === 'erm'}<Line points={[[mean(res.truth), 0], [mean(res.truth), ymax * 0.8]]} concept="post" width={1.6} dash="3 3" /><Line points={[[mean(res.truth), ymax * 0.8]]} concept="post" label="winner's mean true error" labelDx={8} labelDy={0} />{/if}
    </Plot>
  </div>
  {#snippet controls()}
    <Segmented label="Hypothesis" bind:value={mode} options={[{ value: 'fixed', label: 'fixed in advance' }, { value: 'erm', label: 'ERM on this sample' }]} />
    <Slider label="sample size n" bind:value={n} min={5} max={200} step={1} format={(v) => String(Math.round(v))} />
  {/snippet}
  {#snippet caption()}
    Concept c = [0.3, 0.7] on uniform x.
    {#if mode === 'fixed'}
      Average training error <span class="font-mono">{mean(res.train).toFixed(3)}</span> against the true error {trueErr(H0).toFixed(3)}: unbiased. The spread shrinks like 1/√n.
    {:else}
      Average training error of the winner <span class="font-mono">{mean(res.train).toFixed(3)}</span>, its average true error {mean(res.truth).toFixed(3)} (dashed outline), the best
      in the class {BEST.toFixed(3)}. The winner was picked because it looked good on this sample, so its training error is biased downwards; the gap shrinks as n grows.
    {/if}
  {/snippet}
</Widget>
