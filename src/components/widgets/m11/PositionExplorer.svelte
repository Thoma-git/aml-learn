<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Arrow from '../../plot/Arrow.svelte';
  import Region from '../../plot/Region.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import CanvasMatrix from '../../plot/CanvasMatrix.svelte';
  import { wordRows } from '../../../lib/data/m11';
  import { addRows, attention, omega, posEncoding, posSim } from '../../../lib/math/attention';
  import { matMul } from '../../../lib/math/nn';
  import { rng } from '../../../lib/math/rng';
  import type { P2 } from '../../../lib/math/svm';

  /**
   * M11.4 (E8.4): (1) the sinusoidal code P (positions × dimensions) and the clock view of one pair j, where a shift by
   * k is the same rotation by kω_j from every position. (2) Similarities p_i p_lᵀ (constant along diagonals), their
   * profile Σ_j cos(kω_j), and a head whose position term peaks k words back. (3) Without positions, "dog" gets the
   * same new row in "the dog chased the cat" and "the cat chased the dog".
   */
  let tab = $state<'code' | 'sim' | 'order'>('code');
  let d = $state(64);
  let j = $state(3);
  let i = $state(10);
  let k = $state(4);
  const P = $derived(posEncoding(101, d));
  const jj = $derived(Math.min(Math.round(j), d / 2 - 1));
  const w = $derived(omega(jj, d));
  const pt = (pos: number): P2 => [Math.sin(pos * w), Math.cos(pos * w)];
  const arc = (from: number, to: number): P2[] => Array.from({ length: 41 }, (_, s) => pt(from + ((to - from) * s) / 40).map((v) => 1.18 * v) as P2);

  // similarity tab
  let back = $state(3);
  let at = $state(30);
  const SIMN = 61;
  const SIM = $derived(Array.from({ length: SIMN }, (_, a) => Array.from({ length: SIMN }, (_, b) => posSim(b - a, d))));
  const KS = Array.from({ length: 121 }, (_, s) => s - 60);
  const look = $derived(Array.from({ length: SIMN }, (_, jj) => [jj, posSim(jj + back - at, d)] as [number, number]));

  // order tab
  let withPos = $state(false);
  const S1 = ['the', 'dog', 'chased', 'the', 'cat'];
  const S2 = ['the', 'cat', 'chased', 'the', 'dog'];
  const DW = 8;
  const W = (() => {
    const r = rng(14);
    return [0, 1, 2].map(() => Array.from({ length: DW }, () => Array.from({ length: DW }, () => r.normal() / Math.sqrt(DW) * 1.5)));
  })();
  const PE = posEncoding(5, DW);
  const run = (words: string[]) => {
    const E0 = wordRows(words, DW);
    const E = withPos ? addRows(E0, PE) : E0;
    return attention(matMul(E, W[0]!), matMul(E, W[1]!), matMul(E, W[2]!));
  };
  const r1 = $derived(run(S1));
  const r2 = $derived(run(S2));
  const dog1 = $derived(r1.O[1]!);
  const dog2 = $derived(r2.O[4]!);
  const diff = $derived(Math.max(...dog1.map((v, c) => Math.abs(v - dog2[c]!))));
  const rect = (x: number, h: number, half = 0.18): P2[] => [
    [x - half, 0],
    [x + half, 0],
    [x + half, h],
    [x - half, h],
  ];
</script>

<Widget
  title={tab === 'code' ? 'Sinusoidal positions: every pair of dimensions is a clock hand' : tab === 'sim' ? 'Similarity of positions depends only on their distance' : 'Without positions, word order is invisible'}
  onreset={() => {
    tab = 'code';
    d = 64;
    j = 3;
    i = 10;
    k = 4;
    back = 3;
    at = 30;
    withPos = false;
  }}
>
  {#if tab === 'code'}
    <div class="grid gap-4 md:grid-cols-2">
      <div>
        <p class="mb-1 text-center text-sm">P: positions 0–100 (down) × dimensions 0–{d - 1} (across)</p>
        <CanvasMatrix matrix={P} signed range={[-1, 1]} width={400} height={330} xLabel="dimension: fast pairs on the left, slow pairs on the right" label="Heat map of the sinusoidal positional encoding" />
      </div>
      <div>
        <p class="mb-1 text-center text-sm">pair j = {jj}: ω<sub>j</sub> = {w.toPrecision(3)} radian per word</p>
        <Plot x={[-1.4, 1.4]} y={[-1.4, 1.4]} width={340} height={330} xTickValues={[-1, 0, 1]} yTickValues={[-1, 0, 1]} xLabel="P(i, 2j) = sin iω" yLabel="P(i, 2j+1) = cos iω" label="Clock view of one pair of the positional encoding">
          <Line points={Array.from({ length: 121 }, (_, s) => [Math.sin((2 * Math.PI * s) / 120), Math.cos((2 * Math.PI * s) / 120)] as P2)} concept="muted" width={1} />
          {#each [0, 25, 50] as start (start)}
            <Line points={arc(start, start + k)} concept="lik" width={1.6} opacity={0.5} />
          {/each}
          <Line points={arc(i, i + k)} concept="lik" width={2.6} />
          <Arrow from={[0, 0]} to={pt(i)} concept="est" width={2.2} label={`i = ${i}`} />
          <Arrow from={[0, 0]} to={pt(i + k)} concept="est" width={1.4} dash="5 3" label={`i + k = ${i + k}`} />
          <Dots points={[pt(i), pt(i + k)]} concept="est" r={4} />
        </Plot>
      </div>
    </div>
  {:else if tab === 'sim'}
    <div class="grid gap-4 md:grid-cols-[2fr_3fr]">
      <div>
        <p class="mb-1 text-center text-sm">p<sub>i</sub>p<sub>l</sub><sup>T</sup> for positions 0–60</p>
        <CanvasMatrix matrix={SIM} width={300} height={300} xLabel="position l (across) × position i (down)" label="Similarity of every pair of positions; constant along diagonals" />
      </div>
      <div class="space-y-2">
        <Plot x={[-60, 60]} y={[Math.min(...KS.map((kk) => posSim(kk, d))) - 1, d / 2 + 1]} width={460} height={170} xLabel="offset k" yLabel="Σ cos kω" label="Similarity of two positions against their offset">
          <Line points={KS.map((kk) => [kk, posSim(kk, d)] as [number, number])} concept="est" width={2.2} />
          <Dots points={[[0, d / 2]]} concept="est" r={4} />
          <Line points={[[0, d / 2]]} concept="est" label={`d/2 = ${d / 2} at k = 0`} labelDx={8} labelDy={4} />
        </Plot>
        <Plot x={[0, 60]} y={[Math.min(...look.map((p) => p[1])) - 1, d / 2 + 2]} width={460} height={170} xLabel="position j that word i = {at} reads" yLabel="position term" label="Position term of a head built to look k words back, over the positions it can read">
          <Line points={look} concept="est" width={2.2} />
          <Line points={[[at - back, look[0]![1] - 100], [at - back, d / 2 + 2]]} concept="truth" width={1.2} dash="4 3" />
          <Line points={[[at - back, d / 2]]} concept="truth" label={`peak at j = i − k = ${at - back}`} labelDx={8} labelDy={4} />
          <Line points={[[at, look[0]![1] - 100], [at, d / 2 + 2]]} concept="muted" width={1} dash="2 3" />
        </Plot>
      </div>
    </div>
  {:else}
    <div class="grid gap-4 md:grid-cols-2">
      {#each [{ words: S1, r: r1, idx: 1 }, { words: S2, r: r2, idx: 4 }] as sent, si (si)}
        <div>
          <p class="mb-1 text-center text-sm">“{sent.words.join(' ')}”: weights of dog</p>
          <Plot x={[0.4, 5.6]} y={[-0.14, 1.02]} width={400} height={220} xTickValues={[]} yTickValues={[0, 0.5, 1]} label="Attention weights of the word dog on the five words of the sentence">
            {#each sent.words as wd, c (c)}
              <Region points={rect(c + 1, sent.r.S[sent.idx]![c]!, 0.3)} concept="est" fillOpacity={0.55} strokeWidth={1} />
              <Line points={[[c + 1, -0.07]]} concept="muted" label={wd} labelDx={-14} labelDy={4} />
              <Line points={[[c + 1, sent.r.S[sent.idx]![c]!]]} concept="est" label={sent.r.S[sent.idx]![c]!.toFixed(2)} labelDx={-14} labelDy={-6} />
            {/each}
          </Plot>
        </div>
      {/each}
      <div class="md:col-span-2">
        <p class="mb-1 text-center text-sm">new row of dog (8 numbers): first sentence (left bars) and second sentence (right bars)</p>
        <Plot x={[0.4, 8.6]} y={[Math.min(-0.6, ...dog1, ...dog2) - 0.1, Math.max(0.6, ...dog1, ...dog2) + 0.1]} width={800} height={200} xTickValues={[1, 2, 3, 4, 5, 6, 7, 8]} xLabel="entry of the new row" label="The new row of dog in both sentences, entry by entry">
          <Line points={[[0.4, 0], [8.6, 0]]} concept="muted" width={0.8} />
          {#each dog1 as v, c (c)}
            <Region points={rect(c + 0.8, v)} concept="est" fillOpacity={0.6} strokeWidth={1} />
            <Region points={rect(c + 1.2, dog2[c]!)} concept="lik" fillOpacity={0.45} strokeWidth={1} />
          {/each}
        </Plot>
      </div>
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={tab} options={[{ value: 'code', label: 'the code' }, { value: 'sim', label: 'similarity and looking back' }, { value: 'order', label: 'word order' }]} />
    {#if tab === 'code'}
      <Segmented label="Width d" bind:value={d} options={[16, 64, 256, 512].map((v) => ({ value: v, label: `d = ${v}` }))} />
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-3">
        <Slider label="pair j" bind:value={j} min={0} max={d / 2 - 1} step={1} format={(v) => String(Math.round(v))} />
        <Slider label="position i" bind:value={i} min={0} max={100} step={1} format={(v) => String(Math.round(v))} />
        <Slider label="offset k" bind:value={k} min={0} max={20} step={1} format={(v) => String(Math.round(v))} />
      </div>
    {:else if tab === 'sim'}
      <Segmented label="Width d" bind:value={d} options={[16, 64, 256, 512].map((v) => ({ value: v, label: `d = ${v}` }))} />
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2">
        <Slider label="look back k" bind:value={back} min={0} max={20} step={1} format={(v) => String(Math.round(v))} />
        <Slider label="reading word i" bind:value={at} min={20} max={60} step={1} format={(v) => String(Math.round(v))} />
      </div>
    {:else}
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={withPos} /> add sinusoidal positions</label>
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if tab === 'code'}
      Each pair of dimensions is a point on a circle that turns by ω<sub>j</sub> per word, from ω<sub>0</sub> = 1 down to about 1/10000. Moving k words on
      turns it by kω<sub>j</sub> = {(k * w).toFixed(3)} radian wherever it starts (the faint arcs from positions 0, 25 and 50 are the same length).
    {:else if tab === 'sim'}
      p<sub>i</sub>p<sub>l</sub><sup>T</sup> = Σ<sub>j</sub> cos((l − i)ω<sub>j</sub>) depends only on l − i, so the matrix is constant along its diagonals. It is largest at
      k = 0 but does not fall monotonically. The lower plot is the position term of a head with W<sub>Q</sub>W<sub>K</sub><sup>T</sup> = R(k)<sup>T</sup>: it peaks
      at j = i − k for every i.
    {:else}
      {#if withPos}With positions the two rows differ (largest difference {diff.toFixed(3)}): the model can tell who chased whom.{:else}The same five rows in
        another order: dog reads the same words with the same weights and gets exactly the same new row (difference {diff.toFixed(3)}).{/if}
    {/if}
  {/snippet}
</Widget>
