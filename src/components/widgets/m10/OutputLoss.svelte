<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Region from '../../plot/Region.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { bceLogit, crossEntropy, sigmoid, softmax } from '../../../lib/math/nn';

  /**
   * M10.2 (E6.5): (1) sigmoid output z = σ(α_L), label y ∈ {0, 1}: binary cross-entropy and the squared loss ½(z − y)²
   * against α_L, and their error signals z − y and (z − y)z(1 − z); the ratio 1/(z(1 − z)) is ≈ 150 at α_L = −5, y = 1.
   * (2) softmax over three logits: probabilities p, one-hot target y and the error signal p − y.
   */
  let tab = $state<'binary' | 'softmax'>('binary');
  let a = $state(-5);
  let y = $state<0 | 1>(1);
  let l1 = $state(2);
  let l2 = $state(0.5);
  let l3 = $state(-1);
  let c = $state<0 | 1 | 2>(1);
  const z = $derived(sigmoid(a));
  const dCE = $derived(z - y);
  const dSq = $derived((z - y) * z * (1 - z));
  const sq = (t: number) => 0.5 * (sigmoid(t) - y) ** 2;
  const logits = $derived([l1, l2, l3]);
  const p = $derived(softmax(logits));
  const onehot = $derived([0, 1, 2].map((k) => (k === c ? 1 : 0)));
  const fmt = (v: number, d = 3) => v.toFixed(d).replace('-', '−');
  const rect = (x: number, h: number): [number, number][] => [
    [x - 0.11, 0],
    [x + 0.11, 0],
    [x + 0.11, h],
    [x - 0.11, h],
  ];
  const SUP: Record<string, string> = { '-': '⁻', '+': '', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  const num = (v: number, d = 4) => {
    if (v === 0 || Math.abs(v) >= 1e-3) return fmt(v, d);
    const [m, e] = v.toExponential(2).split('e');
    return `${m!.replace('-', '−')} · 10${e!.split('').map((c) => SUP[c] ?? c).join('')}`;
  };
  const wrong = $derived(Math.abs(z - y) > 0.5);
</script>

<Widget
  title={tab === 'binary' ? 'Matched and mismatched losses on a sigmoid output' : 'Softmax and cross-entropy: the error signal p − y'}
  onreset={() => {
    tab = 'binary';
    a = -5;
    y = 1;
    l1 = 2;
    l2 = 0.5;
    l3 = -1;
    c = 1;
  }}
>
  {#if tab === 'binary'}
    <div class="grid gap-4 md:grid-cols-2">
      <div>
        <p class="mb-1 text-center text-sm">loss against the output pre-activation α<sub>L</sub> (label y = {y})</p>
        <Plot x={[-8, 8]} y={[0, 6]} width={420} height={300} xLabel="output pre-activation α" yLabel="loss" label="Binary cross-entropy and squared loss against the output pre-activation">
          <Line fn={(t) => bceLogit(t, y)} concept="lik" width={2.6} />
          <Line points={[[y === 1 ? -5.2 : 5.2, bceLogit(y === 1 ? -5.2 : 5.2, y)]]} concept="lik" label="cross-entropy" labelDx={y === 1 ? 8 : -92} labelDy={-4} />
          <Line fn={sq} concept="muted" width={2} dash="6 4" />
          <Line points={[[y === 1 ? -6.5 : 6.5, sq(y === 1 ? -6.5 : 6.5)]]} concept="muted" label="squared loss ½(z − y)²" labelDx={y === 1 ? -10 : -140} labelDy={-10} />
          <Line points={[[a, 0], [a, 6]]} concept="muted" width={0.8} dash="2 3" />
          <Dots points={[[a, Math.min(6, bceLogit(a, y))]]} concept="lik" r={5} />
          <Dots points={[[a, sq(a)]]} concept="muted" r={4.5} hollow />
        </Plot>
      </div>
      <div>
        <p class="mb-1 text-center text-sm">error signal δ<sub>L</sub> = ∂ℒ/∂α<sub>L</sub></p>
        <Plot x={[-8, 8]} y={[-1.05, 1.05]} width={420} height={300} xLabel="output pre-activation α" yLabel="error signal" label="Error signals of the two losses against the output pre-activation">
          <Line points={[[-8, 0], [8, 0]]} concept="muted" width={0.8} />
          <Line fn={(t) => sigmoid(t) - y} concept="lik" width={2.6} />
          <Line points={[[y === 1 ? 0.5 : -0.5, sigmoid(y === 1 ? 0.5 : -0.5) - y]]} concept="lik" label="z − y" labelDx={y === 1 ? 10 : -48} labelDy={4} />
          <Line fn={(t) => (sigmoid(t) - y) * sigmoid(t) * (1 - sigmoid(t))} concept="muted" width={2} dash="6 4" />
          <Line points={[[y === 1 ? -6 : 6, 0]]} concept="muted" label="(z − y)·z(1 − z)" labelDx={y === 1 ? -10 : -110} labelDy={y === 1 ? -10 : 18} />
          <Line points={[[a, -1.05], [a, 1.05]]} concept="muted" width={0.8} dash="2 3" />
          <Dots points={[[a, dCE]]} concept="lik" r={5} />
          <Dots points={[[a, dSq]]} concept="muted" r={4.5} hollow />
        </Plot>
      </div>
    </div>
  {:else}
    <div class="mx-auto max-w-xl">
      <Plot x={[0.4, 3.6]} y={[-1.05, 1.05]} width={560} height={300} xTickValues={[1, 2, 3]} xLabel="class k" yLabel="value" label="Softmax probabilities, the one-hot target and the error signal p minus y for three classes">
        <Line points={[[0.4, 0], [3.6, 0]]} concept="muted" width={0.8} />
        {#each [0, 1, 2] as k (k)}
          {@const xl = k + 1 - 0.14}
          {@const xr = k + 1 + 0.14}
          {@const e = p[k]! - onehot[k]!}
          <Region points={rect(xl, p[k]!)} concept="est" fillOpacity={0.7} strokeWidth={1.2} />
          {#if onehot[k]}<Region points={rect(xl, 1)} concept="truth" fill={false} dash="5 3" strokeWidth={2} />{/if}
          <Region points={rect(xr, e)} concept="lik" fillOpacity={0.7} strokeWidth={1.2} />
          <Line points={[[xl, onehot[k] ? 1 : p[k]!]]} concept="est" label={fmt(p[k]!, 2)} labelDx={-14} labelDy={-6} />
          <Line points={[[xr, e]]} concept="lik" label={fmt(e, 2)} labelDx={-16} labelDy={e >= 0 ? -6 : 15} />
        {/each}
      </Plot>
      <p class="text-center text-sm">left bar: probability p<sub>k</sub> · dashed outline: target y<sub>k</sub> = 1 · right bar: error signal p<sub>k</sub> − y<sub>k</sub></p>
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={tab} options={[{ value: 'binary', label: 'two classes: sigmoid' }, { value: 'softmax', label: 'three classes: softmax' }]} />
    {#if tab === 'binary'}
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2">
        <Slider label="output pre-activation α" bind:value={a} min={-8} max={8} step={0.1} format={(v) => fmt(v, 1)} concept="est" />
        <Segmented label="Label" bind:value={y} options={[{ value: 0, label: 'y = 0' }, { value: 1, label: 'y = 1' }]} />
      </div>
    {:else}
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-3">
        <Slider label="logit α₁" bind:value={l1} min={-4} max={4} step={0.1} format={(v) => fmt(v, 1)} concept="est" />
        <Slider label="logit α₂" bind:value={l2} min={-4} max={4} step={0.1} format={(v) => fmt(v, 1)} concept="est" />
        <Slider label="logit α₃" bind:value={l3} min={-4} max={4} step={0.1} format={(v) => fmt(v, 1)} concept="est" />
      </div>
      <Segmented label="True class" bind:value={c} options={[{ value: 0, label: 'class 1' }, { value: 1, label: 'class 2' }, { value: 2, label: 'class 3' }]} />
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if tab === 'binary'}
      z = σ({fmt(a, 1)}) = <span class="font-mono">{num(z)}</span>. Cross-entropy: δ = z − y = <span class="font-mono">{num(dCE)}</span>. Squared loss:
      δ = (z − y)·z(1 − z) = <span class="font-mono">{num(dSq)}</span>, {(1 / (z * (1 - z))).toFixed(0)} times smaller.
      {#if wrong}The prediction is confidently wrong, yet the squared loss barely reacts: its error signal carries the sigmoid's flat slope, which
        the logarithm in the cross-entropy cancels.{:else}The prediction is on the right side, so both error signals are small – as they should
        be. Move α across 0 to make it wrong.{/if}
    {:else}
      p = softmax(α) = ({p.map((v) => v.toFixed(3)).join(', ')}), target class {c + 1}. Loss −log p<sub>{c + 1}</sub> =
      <span class="font-mono">{crossEntropy(logits, c).toFixed(3)}</span>. The error signal p − y pushes the true class's logit up and every other
      logit down, each in proportion to its probability; its entries sum to 0.
    {/if}
  {/snippet}
</Widget>
