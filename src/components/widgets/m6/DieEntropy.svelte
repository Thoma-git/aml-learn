<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Region from '../../plot/Region.svelte';
  import Handle from '../../plot/Handle.svelte';
  import { DICE } from '../../../lib/data/m6';
  import { entropy, setProbability, surprise } from '../../../lib/math/maxent';

  /**
   * M6.1: a die's distribution as six draggable bars (the others rescale so the total stays 1), and the
   * entropy as an area: face i gets a rectangle of width pᵢ and height −log pᵢ, so the total area is H(p).
   */
  const START = DICE[1]!.p;
  let p = $state<number[]>([...START]);
  const H = $derived(entropy(p));
  const LOG6 = Math.log(6);
  const SMAX = 5;
  const rect = (x0: number, x1: number, y0: number, y1: number): [number, number][] => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  const cum = $derived(p.reduce<number[]>((acc, v) => [...acc, acc.at(-1)! + v], [0]));
</script>

<Widget name="die-entropy" state={{ p: [...p] }} title="Entropy of a die: the average surprise of a throw" onreset={() => (p = [...START])}>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">probabilities pᵢ – drag a bar; the others rescale</p>
      <Plot x={[0.4, 6.6]} y={[0, 1]} width={460} height={300} xLabel="face" xTickValues={[1, 2, 3, 4, 5, 6]} yTickValues={[0, 0.2, 0.4, 0.6, 0.8]} label="Probabilities of the six faces of a die">
        <Line points={[[6.6, 1 / 6], [0.4, 1 / 6]]} concept="muted" width={1} dash="4 4" label="fair 1/6" labelDx={4} labelDy={-8} />
        {#each p as v, i (i)}
          <Region points={rect(i + 0.7, i + 1.3, 0, v)} concept="est" fillOpacity={0.35} strokeWidth={1.2} />
          <Handle
            x={i + 1}
            y={v}
            axis="y"
            concept="est"
            label={`probability of face ${i + 1}`}
            valuetext={`face ${i + 1}: probability ${v.toFixed(2)}`}
            step={[0, 0.01]}
            bounds={{ y: [0, 1] }}
            onchange={(_, y) => (p = setProbability(p, i, y))}
          />
        {/each}
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">surprise −log pᵢ over width pᵢ: total area = H(p)</p>
      <Plot x={[0, 1]} y={[0, SMAX]} width={460} height={300} xLabel="cumulative probability" yLabel="surprise (nats)" yTickValues={[0, 1, 2, 3, 4]} label="Each face as a rectangle of width p and height minus log p; the total area is the entropy">
        <Line points={[[0, LOG6], [1, LOG6]]} concept="muted" width={1} dash="4 4" label="log 6" labelDx={-44} labelDy={-8} />
        {#each p as v, i (i)}
          {#if v > 1e-4}
            <Region points={rect(cum[i]!, cum[i + 1]!, 0, Math.min(surprise(v), SMAX))} concept="est" fillOpacity={0.25 + 0.1 * (i % 2)} strokeWidth={1} />
            {#if v > 0.06}
              <Line points={[[(cum[i]! + cum[i + 1]!) / 2, Math.min(surprise(v), SMAX - 0.3) + 0.15]]} concept="est" label={String(i + 1)} labelDx={-4} labelDy={-4} />
            {/if}
          {/if}
        {/each}
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <div class="flex flex-wrap gap-2 text-sm">
      {#each DICE as d (d.name)}
        <button type="button" onclick={() => (p = [...d.p])} class="rounded-md border border-border px-3 py-1.5 hover:border-link">{d.name}</button>
      {/each}
    </div>
  {/snippet}
  {#snippet caption()}
    H(p) = −Σ pᵢ log pᵢ = <span class="font-mono">{H.toFixed(3)}</span> nats; the maximum over all dice is log 6 = {LOG6.toFixed(3)}, reached only by the fair die. A
    certain outcome carries no surprise (−log 1 = 0); a rare one carries a lot, but it is rarely paid, because its rectangle is thin. Heights are cut at {SMAX}.
  {/snippet}
</Widget>
