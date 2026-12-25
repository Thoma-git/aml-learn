<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { voteError } from '../../../lib/math/ensembles';

  /**
   * M3.10 (E6.2): with probability λ all B classifiers agree (wrong with probability p), otherwise they err
   * independently with probability p. The majority-vote error λp + (1 − λ)q_B falls towards the floor λp.
   */
  let p = $state(0.2);
  let lambda = $state(0.25);
  let B = $state(15);
  const BS = Array.from({ length: 50 }, (_, i) => 2 * i + 1);
  const Bo = $derived(2 * Math.floor(B / 2) + 1);
  const curve = $derived(BS.map((b) => [b, voteError(b, p, lambda)] as [number, number]));
  const ymax = $derived(Math.max(0.3, p * 1.15));
</script>

<Widget name="vote-floor" state={{ p, lambda, B: Bo }}
  title="Majority vote with correlated classifiers: the floor λp"
  onreset={() => {
    p = 0.2;
    lambda = 0.25;
    B = 15;
  }}
>
  <div class="mx-auto max-w-2xl">
    <Plot x={[1, 99]} y={[0, ymax]} width={620} height={290} xLabel="number of classifiers B (odd)" yLabel="majority-vote error" label="Majority-vote error against the number of classifiers, with its floor">
      <Line points={[[1, p], [99, p]]} concept="muted" width={1} dash="3 3" label="one classifier p" labelDx={-118} labelDy={-6} />
      <Line points={[[1, lambda * p], [99, lambda * p]]} concept="post" width={1.6} dash="6 4" label="floor λp" labelDx={-60} labelDy={-6} />
      {#if lambda > 0}<Line points={BS.map((b) => [b, voteError(b, p, 0)] as [number, number])} concept="est" width={1.2} dash="3 3" />{/if}
      <Line points={curve} concept="est" width={2.6} />
      <Dots points={[[Bo, voteError(Bo, p, lambda)]]} concept="est" r={5} />
    </Plot>
  </div>
  {#snippet controls()}
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-3">
      <Slider label="error p" bind:value={p} min={0.05} max={0.45} step={0.01} format={(v) => v.toFixed(2)} />
      <Slider label="agreement λ" bind:value={lambda} min={0} max={1} step={0.01} format={(v) => v.toFixed(2)} concept="post" />
      <Slider label="classifiers B" bind:value={B} min={1} max={99} step={2} format={(v) => String(2 * Math.floor(v / 2) + 1)} />
    </div>
  {/snippet}
  {#snippet caption()}
    Majority of {Bo}: error <span class="font-mono font-semibold">{voteError(Bo, p, lambda).toFixed(4)}</span>; with three classifiers λp + (1 − λ)(3p² − 2p³) =
    {voteError(3, p, lambda).toFixed(3)}. The independent part is voted away exponentially fast (thin dashed curve: λ = 0); the shared part λp stays, however many
    classifiers vote. λ is the correlation between any two classifiers' errors.
  {/snippet}
</Widget>
