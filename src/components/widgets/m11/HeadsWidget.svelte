<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Region from '../../plot/Region.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { mhaMults, mhaWeights, oneHead, twoHeads } from '../../../lib/math/attention';
  import type { P2 } from '../../../lib/math/svm';

  /**
   * M11.3 (E8.2): (1) n = 10 words with orthonormal keys, k_a = λu_a. One head with q = β(u_a + u_b) must balance a and
   * b inside one softmax, s_a/s_b = e^{β(λ−1)}; two heads find a and b separately and W_O averages them. (2) Cost:
   * 4d² weights for every h, 4nd² + 2n²d multiplications, the n² part larger once n > 2d.
   */
  let tab = $state<'heads' | 'cost'>('heads');
  let lambda = $state(0.8);
  let beta = $state(10);
  const one = $derived(oneHead(lambda, beta));
  const two = $derived(twoHeads(lambda, beta));
  // share of word a in the output's (a, b) mix
  const LS = Array.from({ length: 171 }, (_, i) => 0.3 + i * 0.01);
  const shareOne = (l: number) => {
    const r = oneHead(l, beta);
    return r.a / (r.a + r.b);
  };
  const shareTwo = (l: number) => {
    const r = twoHeads(l, beta);
    return r.a1 / (r.a1 + r.b2);
  };
  const rect = (x: number, h: number): P2[] => [
    [x - 0.3, 0],
    [x + 0.3, 0],
    [x + 0.3, h],
    [x - 0.3, h],
  ];
  const f3 = (v: number) => (v > 0.99995 ? '1.000' : v.toFixed(3));


  let d = $state(512);
  let h = $state(8);
  let n = $state(256);
  const NS = Array.from({ length: 81 }, (_, i) => 16 * Math.pow(1024, i / 80));
  const cost = $derived(mhaMults(Math.round(n), d));
  const sci = (v: number) => {
    const e = Math.floor(Math.log10(v));
    const m = v / 10 ** e;
    const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
    return `${m.toFixed(2)} · 10${String(e).split('').map((c) => SUP[c] ?? c).join('')}`;
  };
</script>

<Widget
  name="heads"
  state={{ tab, lambda, beta }}
  title={tab === 'heads' ? 'One head with a combined task, or two heads with one task each' : 'What multi-head attention costs'}
  onreset={() => {
    tab = 'heads';
    lambda = 0.8;
    beta = 10;
    d = 512;
    h = 8;
    n = 256;
  }}
>
  {#if tab === 'heads'}
    <div class="grid gap-4 md:grid-cols-2">
      <div>
        <p class="mb-1 text-center text-sm">share of v<sub>a</sub> in the output's mix of v<sub>a</sub> and v<sub>b</sub></p>
        <Plot x={[0.3, 2]} y={[0, 1.02]} width={420} height={290} xLabel="length λ of the key of word a" yLabel="share of a" label="Share of word a in the output against the length of its key, for one head and for two heads">
          <Line points={[[1, 0], [1, 1.02]]} concept="muted" width={0.8} dash="2 3" />
          <Line points={LS.map((l) => [l, shareOne(l)] as [number, number])} concept="muted" width={2.2} dash="6 4" />
          <Line points={[[1.55, shareOne(1.55)]]} concept="muted" label="one head" labelDx={-20} labelDy={-10} />
          <Line points={LS.map((l) => [l, shareTwo(l)] as [number, number])} concept="est" width={2.8} />
          <Line points={[[1.55, shareTwo(1.55)]]} concept="est" label="two heads" labelDx={-20} labelDy={-10} />
          <Dots points={[[lambda, shareOne(lambda)]]} concept="muted" r={5} hollow />
          <Dots points={[[lambda, shareTwo(lambda)]]} concept="est" r={5.5} />
        </Plot>
      </div>
      <div>
        <p class="mb-1 text-center text-sm">weights at λ = {lambda.toFixed(2)}, β = {beta.toFixed(0)}</p>
        <Plot x={[0.3, 5.7]} y={[-0.3, 1.1]} width={420} height={290} xTickValues={[]} yTickValues={[0, 0.5, 1]} label="Weights on words a and b for one head and for two heads">
          <Line points={[[0.3, 0], [5.7, 0]]} concept="muted" width={0.8} />
          <Region points={rect(1, one.a)} concept="muted" fillOpacity={0.45} strokeWidth={1} />
          <Region points={rect(1.8, one.b)} concept="muted" fillOpacity={0.45} strokeWidth={1} />
          <Region points={rect(2.6, 8 * one.other)} concept="muted" fillOpacity={0.2} strokeWidth={1} />
          <Region points={rect(4, two.a1)} concept="est" fillOpacity={0.6} strokeWidth={1.2} />
          <Region points={rect(4.8, two.b2)} concept="est" fillOpacity={0.6} strokeWidth={1.2} />
          {#each [[1, one.a, 'a'], [1.8, one.b, 'b'], [2.6, 8 * one.other, 'others'], [4, two.a1, 'a '], [4.8, two.b2, 'b ']] as [x, v, lab] (lab)}
            <Line points={[[x as number, v as number]]} concept={(x as number) > 3 ? 'est' : 'muted'} label={f3(v as number)} labelDx={-17} labelDy={-6} />
            <Line points={[[x as number, -0.07]]} concept="muted" label={lab as string} labelDx={-3.2 * (lab as string).length} labelDy={4} />
          {/each}
          <Line points={[[1.8, -0.2]]} concept="muted" label="one head" labelDx={-28} labelDy={4} />
          <Line points={[[4.4, -0.2]]} concept="est" label="two heads (1 finds a, 2 finds b)" labelDx={-92} labelDy={4} />
        </Plot>
      </div>
    </div>
  {:else}
    <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <div>
        <p class="mb-1 text-center text-sm">multiplications of one layer against the number of words n (d = {d}, log–log)</p>
        <Plot x={[16, 16384]} y={[1e6, 1e13]} xLog yLog xTickValues={[16, 128, 1024, 8192]} yTickValues={[1e6, 1e8, 1e10, 1e12]} width={560} height={320} xLabel="words n" yLabel="multiplications" label="Multiplications of the weight products and of the score blocks against the sentence length">
          <Line points={NS.map((v) => [v, 4 * v * d * d] as [number, number])} concept="est" width={2.2} />
          <Line points={[[24, 4 * 24 * d * d]]} concept="est" label="4nd² (weights)" labelDx={0} labelDy={-14} />
          <Line points={NS.map((v) => [v, 2 * v * v * d] as [number, number])} concept="lik" width={2.2} dash="6 4" />
          <Line points={[[120, 2 * 120 * 120 * d]]} concept="lik" label="2n²d (scores)" labelDx={8} labelDy={18} />
          <Line points={[[2 * d, 1e6], [2 * d, 1e13]]} concept="muted" width={1} dash="3 3" />
          <Line points={[[2 * d, 2e6]]} concept="muted" label={`n = 2d = ${2 * d}`} labelDx={6} labelDy={-4} />
          <Dots points={[[n, 4 * n * d * d], [n, 2 * n * n * d]]} concept="data" r={4.5} />
        </Plot>
      </div>
      <div class="space-y-2 self-center text-sm">
        <p><strong>{h} head{h > 1 ? 's' : ''}</strong> of width d/h = {d / h}.</p>
        <p>Weights: <span class="font-mono">{mhaWeights(d, h).toLocaleString('en-GB')}</span> = 4d² – try another h: it does not change.</p>
        <p>At n = {Math.round(n)}: weight products 4nd² = {sci(cost.proj + cost.out)}, score blocks 2n²d = {sci(cost.scores + cost.mix)}; {cost.scores + cost.mix > cost.proj + cost.out ? 'the score blocks dominate.' : 'the weight products dominate.'}</p>
      </div>
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={tab} options={[{ value: 'heads', label: 'one head vs two heads' }, { value: 'cost', label: 'cost' }]} />
    {#if tab === 'heads'}
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2">
        <Slider label="length λ of the key of a" bind:value={lambda} min={0.3} max={2} step={0.01} format={(v) => v.toFixed(2)} />
        <Slider label="query scale β" bind:value={beta} min={1} max={20} step={0.5} format={(v) => v.toFixed(1)} concept="est" />
      </div>
    {:else}
      <Segmented label="Row width d" bind:value={d} options={[128, 256, 512, 1024].map((v) => ({ value: v, label: `d = ${v}` }))} />
      <Segmented label="Heads h" bind:value={h} options={[1, 2, 4, 8, 16].map((v) => ({ value: v, label: `h = ${v}` }))} />
      <Slider label="words n" bind:value={n} min={16} max={16384} log format={(v) => String(Math.round(v))} />
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if tab === 'heads'}
      One head: s<sub>a</sub>/s<sub>b</sub> = e<sup>β(λ−1)</sup> = {Math.exp(beta * (lambda - 1)).toPrecision(3)}, so the output is about
      {#if one.a > 0.9}v<sub>a</sub>{:else if one.b > 0.9}v<sub>b</sub>{:else if Math.abs(one.a - one.b) < 0.05}½(v<sub>a</sub> + v<sub>b</sub>){:else}{one.a.toFixed(2)} v<sub>a</sub> + {one.b.toFixed(2)} v<sub>b</sub>{/if}. Two heads:
      head 1 finds a with weight {f3(two.a1)}, head 2 finds b with {f3(two.b2)}, and W<sub>O</sub> = ½(I; I) averages them – from λ ≈ 0.5 upwards the output stays
      near ½(v<sub>a</sub> + v<sub>b</sub>). The large β needed to ignore the eight other words is what makes the single head jump.
    {:else}
      Every head projects to width d/h, so h heads cost exactly what one wide head costs: 4d² weights and 4nd² + 2n²d multiplications
      (softmax and the division by √d<sub>k</sub> not counted). Short sentences pay for the weights, long texts for the n × n blocks.
    {/if}
  {/snippet}
</Widget>
