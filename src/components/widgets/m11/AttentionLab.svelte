<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Arrow from '../../plot/Arrow.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Region from '../../plot/Region.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { FREE_KEYS, FREE_QUERY, FREE_WORDS, planeScores } from '../../../lib/data/m11-figures';
  import { avgTwo, betaMin, copyBound, entropy } from '../../../lib/math/attention';
  import { softmax } from '../../../lib/math/nn';
  import { convexHull, type P2 } from '../../../lib/math/svm';
  import { rng } from '../../../lib/math/rng';

  /**
   * M11.1 (E8.1): (1) lookup – draggable keys k_j and query q in a plane (d_k = 2), scores a_j = βqk_jᵀ/√2, softmax
   * weights with the copy bound from the current gap, and the output o = Σ s_j v_j inside the convex hull of the
   * draggable values; presets for copying, averaging two words and the toy sentence. (2) average of two among n words:
   * the share of a and b for a fixed β, and the β needed for 99 %. (3) why divide by √d_k: score spread and the
   * largest weight with and without the factor, for random unit-variance q and k.
   */
  type Preset = { words: string[]; keys: P2[]; values: P2[]; q: P2; beta: number };
  const PRESETS: Record<'free' | 'copy' | 'two' | 'toy', Preset> = {
    free: {
      words: FREE_WORDS,
      keys: FREE_KEYS,
      values: [[-1.5, 1.2], [1.4, 1.6], [1.8, -0.6], [-0.4, -1.6], [-1.8, -0.5]],
      q: FREE_QUERY,
      beta: 1,
    },
    copy: {
      words: ['cat', 'dog', 'sat', 'mat', 'on'],
      keys: [[2, 0], [0.3, 1.2], [-1, 0.8], [-1, -1], [0.5, -1.4]],
      values: [[-1.5, 1.2], [1.4, 1.6], [1.8, -0.6], [-0.4, -1.6], [-1.8, -0.5]],
      q: [1.5, 0],
      beta: 3,
    },
    two: {
      words: ['cat', 'dog', 'sat', 'mat', 'on'],
      keys: [[1.5, 0], [0, 1.5], [-1, -0.5], [-0.5, -1.2], [-1.3, 0.4]],
      values: [[-1.5, 1.2], [1.4, 1.6], [1.8, -0.6], [-0.4, -1.6], [-1.8, -0.5]],
      q: [1, 1],
      beta: 3,
    },
    toy: {
      words: ['bootet', 'kat', 'divin', 'feesh'],
      keys: [[Math.SQRT2, 1], [Math.SQRT2, -1], [0, 1], [0, -1]],
      values: [[-1.5, 1.1], [1.5, 1.1], [1.3, -1.4], [-1.3, -1.4]],
      q: [1, 0],
      beta: 1,
    },
  };
  const copyP = (p: Preset) => ({ words: [...p.words], keys: p.keys.map((k) => [...k] as P2), values: p.values.map((v) => [...v] as P2), q: [...p.q] as P2, beta: p.beta });
  let tab = $state<'lookup' | 'two' | 'scale'>('lookup');
  let preset = $state<'free' | 'copy' | 'two' | 'toy'>('free');
  let st = $state(copyP(PRESETS.free));
  const load = (p: 'free' | 'copy' | 'two' | 'toy') => {
    preset = p;
    st = copyP(PRESETS[p]);
  };
  const n = $derived(st.words.length);
  const scores = $derived(planeScores(st.q, st.keys, st.beta));
  const w = $derived(softmax(scores));
  const o = $derived<P2>([w.reduce((s, v, j) => s + v * st.values[j]![0], 0), w.reduce((s, v, j) => s + v * st.values[j]![1], 0)]);
  const hull = $derived(convexHull(st.values));
  const top = $derived(scores.indexOf(Math.max(...scores)));
  const gap = $derived(scores[top]! - Math.max(...scores.filter((_, j) => j !== top)));
  const H = $derived(entropy(w));
  const f2 = (v: number) => v.toFixed(2).replace('-', '−');
  const rect = (x: number, h: number, half = 0.32): P2[] => [
    [x - half, 0],
    [x + half, 0],
    [x + half, h],
    [x - half, h],
  ];

  // average of two among n words
  let beta2 = $state(5.98);
  let nTwo = $state(1000);
  const NS = Array.from({ length: 120 }, (_, i) => 3 * Math.pow(1000 / 3, i / 119));
  const share = (b: number, nn: number) => 2 * avgTwo(b, nn).ab;

  // √d_k
  const DKS = [2, 4, 8, 16, 32, 64, 128, 256, 512];
  let dk = $state(64);
  const SIM = (() => {
    const r = rng(17);
    const out: Record<number, { raw: number[]; maxScaled: number; maxRaw: number }> = {};
    for (const d of DKS) {
      const raw: number[] = [];
      let ms = 0;
      let mr = 0;
      const trials = 150;
      for (let t = 0; t < trials; t++) {
        const q = Array.from({ length: d }, () => r.normal());
        const a = Array.from({ length: 10 }, () => {
          let s = 0;
          for (let i = 0; i < d; i++) s += q[i]! * r.normal();
          return s;
        });
        raw.push(...a);
        ms += Math.max(...softmax(a.map((v) => v / Math.sqrt(d))));
        mr += Math.max(...softmax(a));
      }
      out[d] = { raw, maxScaled: ms / trials, maxRaw: mr / trials };
    }
    return out;
  })();
  const XR = $derived(3.5 * Math.max(1.2, Math.sqrt(dk)));
  const EDGES = $derived(Array.from({ length: 61 }, (_, i) => -XR + (i * 2 * XR) / 60));
  const histo = (vals: number[]) => {
    const wdt = EDGES[1]! - EDGES[0]!;
    return EDGES.slice(0, -1).map((e, i) => vals.filter((v) => v >= e && v < EDGES[i + 1]!).length / (vals.length * wdt));
  };
  const YH = $derived(Math.max(...histo(scaledVals)) * 1.15);
  const scaledVals = $derived(SIM[dk]!.raw.map((v) => v / Math.sqrt(dk)));
  const rawSd = $derived(Math.sqrt(SIM[dk]!.raw.reduce((s, v) => s + v * v, 0) / SIM[dk]!.raw.length));
</script>

<Widget
  name="attention-lab"
  state={{ tab, preset, keys: st.keys.map((k) => [...k]), q: [...st.q], beta: st.beta }}
  title={tab === 'lookup' ? 'Attention as a soft lookup' : tab === 'two' ? 'Reading two words among n: β must grow like ln n' : 'Why scores are divided by √dₖ'}
  onreset={() => {
    tab = 'lookup';
    load('free');
    beta2 = 5.98;
    nTwo = 1000;
    dk = 64;
  }}
>
  {#if tab === 'lookup'}
    <div class="grid gap-3 lg:grid-cols-3">
      <div>
        <p class="mb-1 text-center text-sm">keys k<sub>j</sub> and the query q (drag them)</p>
        <Plot x={[-2.5, 2.5]} y={[-2.5, 2.5]} width={330} height={330} xTicks={5} yTicks={5} label="Query and key vectors in a plane">
          {#each st.keys as k, j (j)}
            <Arrow from={[0, 0]} to={k} concept="muted" width={1.6} label={st.words[j]} />
            <Handle bind:x={() => st.keys[j]![0], (v) => (st.keys[j]![0] = v)} bind:y={() => st.keys[j]![1], (v) => (st.keys[j]![1] = v)} concept="muted" label={`key of ${st.words[j]}`} bounds={{ x: [-2.5, 2.5], y: [-2.5, 2.5] }} step={[0.05, 0.05]} r={6} />
          {/each}
          <Arrow from={[0, 0]} to={st.q} concept="est" width={2.6} label="q" />
          <Handle bind:x={() => st.q[0], (v) => (st.q[0] = v)} bind:y={() => st.q[1], (v) => (st.q[1] = v)} concept="est" label="query" bounds={{ x: [-2.5, 2.5], y: [-2.5, 2.5] }} step={[0.05, 0.05]} r={7} />
        </Plot>
      </div>
      <div>
        <p class="mb-1 text-center text-sm">weights s<sub>j</sub> = softmax of the scores a<sub>j</sub></p>
        <Plot x={[0.4, n + 0.6]} y={[-0.24, 1.08]} width={330} height={330} xTickValues={[]} yTickValues={[0, 0.25, 0.5, 0.75, 1]} label="Softmax weights of the words, with their scores">
          <Line points={[[0.4, 0], [n + 0.6, 0]]} concept="muted" width={0.8} />
          {#each w as s, j (j)}
            <Region points={rect(j + 1, s)} concept="est" fillOpacity={j === top ? 0.75 : 0.4} strokeWidth={1.2} />
            <Line points={[[j + 1, s]]} concept="est" label={f2(s)} labelDx={-12} labelDy={-6} />
            <Line points={[[j + 1, -0.07]]} concept="muted" label={st.words[j]} labelDx={-4 * st.words[j]!.length} labelDy={4} />
            <Line points={[[j + 1, -0.17]]} concept="muted" label={`a = ${f2(scores[j]!)}`} labelDx={-22} labelDy={4} />
          {/each}
          {#if gap > 0.05}
            <Line points={[[top + 0.62, copyBound(n, gap)], [top + 1.38, copyBound(n, gap)]]} concept="truth" width={2.2} dash="4 3" />
          {/if}
        </Plot>
      </div>
      <div>
        <p class="mb-1 text-center text-sm">values v<sub>j</sub> (drag) and the output o</p>
        <Plot x={[-2.5, 2.5]} y={[-2.5, 2.5]} width={330} height={330} xTicks={5} yTicks={5} label="Value vectors, their convex hull and the attention output">
          <Region points={hull} concept="constraint" fillOpacity={0.14} strokeWidth={1} />
          {#each st.values as v, j (j)}
            <Line points={[o, v]} concept="est" width={0.6 + 7 * w[j]!} opacity={0.55} />
          {/each}
          {#each st.values as v, j (j)}
            <Handle bind:x={() => st.values[j]![0], (x) => (st.values[j]![0] = x)} bind:y={() => st.values[j]![1], (y) => (st.values[j]![1] = y)} concept="data" label={`value of ${st.words[j]}`} shape="square" bounds={{ x: [-2.5, 2.5], y: [-2.5, 2.5] }} step={[0.05, 0.05]} r={6} />
            <Line points={[v]} concept="muted" label={st.words[j]} labelDx={8} labelDy={-8} />
          {/each}
          <Dots points={[o]} concept="est" r={7} />
          <Line points={[o]} concept="est" label="o" labelDx={9} labelDy={14} />
        </Plot>
      </div>
    </div>
  {:else if tab === 'two'}
    <div class="grid gap-4 md:grid-cols-2">
      <div>
        <p class="mb-1 text-center text-sm">weight on the two chosen words, s<sub>a</sub> + s<sub>b</sub>, at β = {beta2.toFixed(2)}</p>
        <Plot x={[3, 1000]} y={[0, 1.02]} xLog xTickValues={[3, 10, 30, 100, 300, 1000]} width={420} height={280} xLabel="number of words n" yLabel="share" label="Share of the weight on the two chosen words against the number of words">
          <Line points={[[3, 0.99], [1000, 0.99]]} concept="truth" width={1.2} dash="5 4" />
          <Line points={[[3, 0.99]]} concept="truth" label="99 %" labelDx={4} labelDy={-6} />
          <Line points={NS.map((nn) => [nn, share(beta2, nn)] as [number, number])} concept="est" width={2.6} />
          <Dots points={[[10, share(beta2, 10)], [nTwo, share(beta2, nTwo)]]} concept="est" r={5} />
          <Line points={[[nTwo, share(beta2, nTwo)]]} concept="est" label={`n = ${Math.round(nTwo)}: ${f2(share(beta2, nTwo))}`} labelDx={-120} labelDy={18} />
        </Plot>
      </div>
      <div>
        <p class="mb-1 text-center text-sm">the β needed for 99 % grows like ln n</p>
        <Plot x={[3, 1000]} y={[0, 12]} xLog xTickValues={[3, 10, 30, 100, 300, 1000]} width={420} height={280} xLabel="number of words n" yLabel="β" label="The scale needed for 99 percent against the number of words, next to ln n">
          <Line points={NS.map((nn) => [nn, betaMin(nn)] as [number, number])} concept="est" width={2.6} />
          <Line points={[[300, betaMin(300)]]} concept="est" label="β needed = ln(49.5(n − 2))" labelDx={-170} labelDy={-10} />
          <Line points={NS.map((nn) => [nn, Math.log(nn)] as [number, number])} concept="muted" width={1.4} dash="5 4" />
          <Line points={[[300, Math.log(300)]]} concept="muted" label="ln n" labelDx={6} labelDy={14} />
          <Line points={[[3, beta2], [1000, beta2]]} concept="muted" width={1} dash="2 3" />
          <Dots points={[[10, betaMin(10)], [1000, betaMin(1000)]]} concept="est" r={4.5} />
        </Plot>
      </div>
    </div>
  {:else}
    <div class="grid gap-4 md:grid-cols-2">
      <div>
        <p class="mb-1 text-center text-sm">scores of random q, k with d<sub>k</sub> = {dk}: raw (spread ≈ √d<sub>k</sub> = {Math.sqrt(dk).toFixed(1)}) and divided by √d<sub>k</sub></p>
        <Plot x={[-XR, XR]} y={[0, YH]} width={420} height={280} xLabel="score" yLabel="density" label="Histogram of raw and scaled scores">
          <Histogram edges={EDGES} heights={histo(SIM[dk]!.raw)} concept="lik" opacity={0.4} />
          <Histogram edges={EDGES} heights={histo(scaledVals)} concept="est" opacity={0.55} />
          <Line points={[[0.6, YH * 0.85]]} concept="est" label="÷ √dₖ: spread 1" labelDx={10} labelDy={-4} />
          <Line points={[[-XR * 0.95, YH * 0.3]]} concept="lik" label={`raw: spread ${rawSd.toFixed(1)}`} labelDx={0} labelDy={-6} />
        </Plot>
      </div>
      <div>
        <p class="mb-1 text-center text-sm">average largest weight among 10 keys</p>
        <Plot x={[2, 512]} y={[0, 1.02]} xLog xTickValues={DKS} width={420} height={280} xLabel="dₖ" yLabel="largest weight" label="Average largest softmax weight against the key width, with and without the scaling">
          <Line points={DKS.map((d) => [d, SIM[d]!.maxRaw] as [number, number])} concept="lik" width={2.2} dash="6 4" />
          <Line points={[[128, SIM[128]!.maxRaw]]} concept="lik" label="raw scores" labelDx={-70} labelDy={-8} />
          <Line points={DKS.map((d) => [d, SIM[d]!.maxScaled] as [number, number])} concept="est" width={2.6} />
          <Line points={[[128, SIM[128]!.maxScaled]]} concept="est" label="divided by √dₖ" labelDx={-60} labelDy={18} />
          <Dots points={[[dk, SIM[dk]!.maxRaw], [dk, SIM[dk]!.maxScaled]]} concept="est" r={4.5} />
        </Plot>
      </div>
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={tab} options={[{ value: 'lookup', label: 'lookup' }, { value: 'two', label: 'average of two among n' }, { value: 'scale', label: 'why √dₖ' }]} />
    {#if tab === 'lookup'}
      <Segmented label="Preset" bind:value={() => preset, (p) => load(p)} options={[{ value: 'free', label: 'free' }, { value: 'copy', label: 'copy one' }, { value: 'two', label: 'average two' }, { value: 'toy', label: 'toy sentence' }]} />
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2">
        <Slider label="query scale β" bind:value={st.beta} min={0.05} max={30} log format={(v) => v.toFixed(2)} concept="est" />
        {#if preset === 'toy'}<button type="button" onclick={() => (st.beta = 20)} class="self-end rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Query 20 times as long</button>{/if}
      </div>
    {:else if tab === 'two'}
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2">
        <Slider label="scale β" bind:value={beta2} min={1} max={12} step={0.01} format={(v) => v.toFixed(2)} concept="est" />
        <Slider label="words n" bind:value={nTwo} min={3} max={1000} log format={(v) => String(Math.round(v))} />
      </div>
    {:else}
      <Segmented label="Key width" bind:value={dk} options={[2, 16, 64, 512].map((d) => ({ value: d, label: `dₖ = ${d}` }))} />
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if tab === 'lookup'}
      Scores a<sub>j</sub> = βqk<sub>j</sub><sup>T</sup>/√2, weights summing to 1, output o = Σ s<sub>j</sub>v<sub>j</sub> – always inside the shaded hull of the
      values. Entropy of the weights {H.toFixed(2)} (between 0 for copying and ln {n} = {Math.log(n).toFixed(2)} for a plain average).
      {#if gap > 0.05}The top score leads by γ = {f2(gap)}, so its weight is at least 1/(1 + (n − 1)e<sup>−γ</sup>) = {f2(copyBound(n, gap))} (green tick).{/if}
      {#if preset === 'toy'}Scores 1, 1, 0, 0 give 0.31, 0.31, 0.19, 0.19 – not sharp; a query 20 times as long gives 0.5, 0.5, 0, 0.{/if}
    {:else if tab === 'two'}
      q = β(k<sub>a</sub> + k<sub>b</sub>) with orthonormal keys: s<sub>a</sub> = s<sub>b</sub> = e<sup>β</sup>/(2e<sup>β</sup> + n − 2). β = 5.98 puts 99 % on the two words among 10
      but only {f2(share(5.98, 1000))} among 1000; there β must reach {betaMin(1000).toFixed(2)}. The other n − 2 words are individually small but
      many.
    {:else}
      Each product q<sub>i</sub>k<sub>i</sub> has variance 1, so the raw score has variance d<sub>k</sub>. Without the factor 1/√d<sub>k</sub> wide heads start with
      nearly one-hot weights ({f2(SIM[dk]!.maxRaw)} on average at d<sub>k</sub> = {dk}) and tiny gradients; with it the spread stays 1 for every width.
    {/if}
  {/snippet}
</Widget>
