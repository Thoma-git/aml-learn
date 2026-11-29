<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { rng } from '../../../lib/math/rng';
  import { twoMeansThreshold } from '../../../lib/math/inference';

  /**
   * M1.2: the same items measured again (fresh noise) and the same algorithm (2-means) run again –
   * the output hypothesis, a split point between two groups, jitters. Its histogram is the posterior.
   */
  const N = 30;
  const groups = Array.from({ length: N }, (_, i) => (i < N / 2 ? -1 : 1));
  let sigma = $state(0.7);
  let run = $state(0);
  let outputs = $state<number[]>([]);
  let timer: ReturnType<typeof setInterval> | undefined;

  const measure = (r: number) => {
    const g = rng(5000 + r);
    return groups.map((m) => m + sigma * g.normal());
  };
  const xs = $derived(measure(run));
  const h = $derived(twoMeansThreshold(xs));

  function once() {
    run++;
    outputs = [...outputs, twoMeansThreshold(measure(run))];
  }
  function many() {
    clearInterval(timer);
    if (prefersReducedMotion.current) {
      const fresh = Array.from({ length: 100 }, (_, k) => twoMeansThreshold(measure(run + k + 1)));
      run += 100;
      outputs = [...outputs, ...fresh];
      return;
    }
    let left = 100;
    timer = setInterval(() => {
      once();
      if (--left <= 0) clearInterval(timer);
    }, 30);
  }
  function clear() {
    clearInterval(timer);
    outputs = [];
  }
  onDestroy(() => clearInterval(timer));
  function prefill(k: number) {
    const fresh = Array.from({ length: k }, (_, i) => twoMeansThreshold(measure(run + i + 1)));
    run += k;
    outputs = fresh;
  }
  $effect(() => {
    // a new noise level means a new experiment: start the histogram afresh, with 60 runs already in
    void sigma;
    untrack(() => {
      clearInterval(timer);
      prefill(60);
    });
  });

  const BINS = 30;
  const edges = Array.from({ length: BINS + 1 }, (_, i) => -1.5 + (3 * i) / BINS);
  const counts = $derived(
    edges.slice(0, -1).map((a, i) => outputs.filter((o) => o >= a && o < edges[i + 1]!).length / Math.max(outputs.length, 1)),
  );
</script>

<Widget title="Same algorithm, new measurements: the output is random" onreset={() => ((sigma = 0.7), clear())}>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">one measurement X of the 30 items, and the split ĥ = 𝒜(X)</p>
      <Plot x={[-3, 3]} y={[0, 2]} height={200} xLabel="measured value" label="Measured values of the items and the split point the algorithm returns" yTicks={0}>
        <Dots points={xs.slice(0, N / 2).map((x, i) => [x, 0.7 + (i % 5) * 0.12] as [number, number])} concept="data" hollow />
        <Dots points={xs.slice(N / 2).map((x, i) => [x, 0.7 + (i % 5) * 0.12] as [number, number])} concept="data" />
        <Line points={[[h, 0], [h, 2]]} concept="est" width={2.5} label="ĥ" labelDy={10} />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">where ĥ landed over {outputs.length} repetitions</p>
      <Plot x={[-1.5, 1.5]} y={[0, Math.max(0.1, ...counts) * 1.15]} height={200} xLabel="split point h" label="Histogram of the split points over repeated measurements: the posterior">
        <Histogram {edges} heights={counts} concept="post" />
        <Line points={[[h, 0], [h, 1]]} concept="est" width={1.5} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Slider label="measurement noise σ" bind:value={sigma} min={0.1} max={1.5} step={0.05} />
    <button type="button" onclick={once} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Measure again</button>
    <button type="button" onclick={many} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Repeat 100 times</button>
    <button type="button" onclick={clear} class="rounded px-2 py-1 text-sm text-muted hover:text-text">Clear</button>
  {/snippet}
  {#snippet caption()}
    The items never change – only the noise in measuring them does. Yet the split the algorithm returns moves every time. So "the" answer of a learning
    algorithm is a random variable, and the honest description of what it does is the distribution of its outputs given the data: the posterior P(h | X).
    More noise, wider posterior.
  {/snippet}
</Widget>
