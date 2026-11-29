<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { entropy, gibbs, thresholdErrors, twoClassSample } from '../../../lib/math/inference';

  /**
   * M1.4: hypotheses = thresholds h ("class 1 if x > h"), risk R(X, h) = number of training points
   * misclassified. The Gibbs posterior turns the risk curve into probabilities; β sets how peaked.
   */
  const H = Array.from({ length: 61 }, (_, i) => -3 + i * 0.1);
  const STEP = 0.1;
  let beta = $state(0.8);
  let seed = $state(3);

  const data = $derived(twoClassSample(24, seed));
  const risk = $derived(H.map((h) => thresholdErrors(data.x, data.y, h)));
  const post = $derived(gibbs(risk, beta));
  const rmin = $derived(Math.min(...risk));
  const edges = [...H.map((h) => h - STEP / 2), H.at(-1)! + STEP / 2];
  const maxP = $derived(Math.max(...post.p));
</script>

<Widget
  title="From a risk to a posterior: the Gibbs distribution"
  onreset={() => {
    beta = 0.8;
    seed = 3;
  }}
>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">risk R(X, h): training points misclassified by the threshold h</p>
      <Plot x={[-3, 3]} y={[0, 18]} height={260} xLabel="hypothesis h (threshold)" label="Risk of each threshold on the training data, with the data shown along the axis">
        <Line points={H.map((h, i) => [h, risk[i]!] as [number, number])} concept="muted" width={2} label="R" />
        <Dots points={data.x.filter((_, i) => data.y[i] === 0).map((x) => [x, 0.6] as [number, number])} concept="data" r={3.5} hollow />
        <Dots points={data.x.filter((_, i) => data.y[i] === 1).map((x) => [x, 1.6] as [number, number])} concept="data" r={3.5} />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">posterior P(h | X) ∝ exp(−β R(X, h))</p>
      <Plot x={[-3, 3]} y={[0, Math.max(0.12, maxP * 1.1)]} height={260} xLabel="hypothesis h (threshold)" label="Gibbs posterior over the thresholds">
        <Histogram {edges} heights={post.p} concept="post" opacity={0.75} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Slider label="inverse temperature β" bind:value={beta} min={0.02} max={20} log concept="post" />
    <button type="button" onclick={() => seed++} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Draw a new dataset X</button>
  {/snippet}
  {#snippet caption()}
    Smallest risk: {rmin} errors. Posterior entropy {entropy(post.p).toFixed(2)} nats (uniform over 61 thresholds: {Math.log(61).toFixed(2)}). Free energy
    F = −(1/β) log Σ exp(−βR) = <span class="font-mono">{post.freeEnergy.toFixed(2)}</span>, a soft minimum of the risk that approaches {rmin} as β grows.
    Hollow dots: class 0; filled dots: class 1. Small β spreads the posterior almost uniformly; large β piles it onto the thresholds with the fewest errors.
  {/snippet}
</Widget>
