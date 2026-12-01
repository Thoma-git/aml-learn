<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Region from '../../plot/Region.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { allOrNothing, coinStates, countsOnly, entropy, maxEntCoins, meanHeads } from '../../../lib/math/maxent';

  /**
   * M6.3: three coin flips (8 states) with one measured expectation, E[(X₁ + X₂ + X₃)/3] = μ. Every blend
   * (1 − t)·p_ME + t·p_alt satisfies the constraint, because it is linear; the entropy along the blend is
   * concave and largest at t = 0, the max-ent choice (independent flips).
   */
  const n = 3;
  const STATES = coinStates(n);
  let mu = $state(0.25);
  let alt = $state<'all' | 'counts'>('all');
  let t = $state(0.5);
  const pME = $derived(maxEntCoins(n, mu));
  const pAlt = $derived(alt === 'all' ? allOrNothing(n, mu) : countsOnly(n, mu));
  const blend = (s: number) => pME.map((v, i) => (1 - s) * v + s * pAlt[i]!);
  const p = $derived(blend(t));
  const TS = Array.from({ length: 101 }, (_, i) => i / 100);
  const Hs = $derived(TS.map((s) => entropy(blend(s))));
  const H = $derived(entropy(p));
  const rect = (x0: number, x1: number, y0: number, y1: number): [number, number][] => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  const ymax = $derived(Math.max(0.5, ...p, ...pME) * 1.1);
</script>

<Widget
  title="One measured average, many distributions: maximum entropy picks one"
  onreset={() => {
    mu = 0.25;
    alt = 'all';
    t = 0.5;
  }}
>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">distribution over the 2³ = 8 outcomes (dashed: max-ent)</p>
      <Plot x={[-0.6, 7.6]} y={[0, ymax]} width={460} height={300} xTickValues={[]} yTickValues={[0, 0.2, 0.4, 0.6, 0.8, 1].filter((v) => v < ymax)} label="Probabilities of the eight outcomes of three coin flips">
        {#each STATES as x, i (i)}
          <Region points={rect(i - 0.32, i + 0.32, 0, p[i]!)} concept="est" fillOpacity={0.35} strokeWidth={1.2} />
          <Region points={rect(i - 0.38, i + 0.38, 0, pME[i]!)} concept="post" fill={false} strokeWidth={1.4} dash="4 3" />
          <Line points={[[i, -0.06 * ymax]]} concept="muted" label={x.join('')} labelDx={-11} labelDy={4} clip={false} />
        {/each}
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">entropy along the blend (1 − t)·max-ent + t·alternative</p>
      <Plot x={[0, 1]} y={[0, 2.2]} width={460} height={300} xLabel="blend weight t" yLabel="H (nats)" label="Entropy of the blended distribution as a function of the blend weight">
        <Line points={[[0, Math.log(8)], [1, Math.log(8)]]} concept="muted" width={1} dash="4 4" label="log 8: uniform, violates the constraint" labelDx={-250} labelDy={-8} />
        <Line points={TS.map((s, i) => [s, Hs[i]!] as [number, number])} concept="est" width={2.4} />
        <Line points={[[0, Hs[0]!]]} concept="post" label="max-ent" labelDx={6} labelDy={-10} />
        <Handle x={t} y={H} axis="x" concept="est" label="blend weight t" valuetext={`t = ${t.toFixed(2)}, entropy ${H.toFixed(3)} nats`} step={[0.01, 0]} bounds={{ x: [0, 1] }} onchange={(x) => (t = x)} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Slider label="measured mean μ" bind:value={mu} min={0.05} max={0.95} step={0.01} format={(v) => v.toFixed(2)} />
    <Segmented
      label="Alternative"
      bind:value={alt}
      options={[
        { value: 'all', label: 'all coins equal' },
        { value: 'counts', label: 'head counts next to 3μ only' },
      ]}
    />
  {/snippet}
  {#snippet caption()}
    Every distribution shown has E[(X₁ + X₂ + X₃)/3] = <span class="font-mono">{meanHeads(n, p).toFixed(3)}</span> = μ. Here H = {H.toFixed(3)} nats against {Hs[0]!.toFixed(3)} for the max-ent
    choice, which treats the flips as independent with P(heads) = μ – it adds no structure that the measurement did not ask for. "All coins equal" invents a perfect
    correlation; "head counts" forbids outcomes that nothing rules out. With 8 outcomes, normalisation and one measured mean leave 8 − 2 = 6 degrees of freedom.
  {/snippet}
</Widget>
