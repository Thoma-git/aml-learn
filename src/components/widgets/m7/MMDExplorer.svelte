<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Histogram from '../../plot/Histogram.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { rdbu, viridis } from '../../plot/colormap';
  import { MMD_PRESETS } from '../../../lib/data/m7';
  import { gaussK1, linearK1, mmd2Biased, mmd2Discrete, mmd2Unbiased, permutationTest, quadFeatK1, sampleDiscrete, witness, type K1 } from '../../../lib/math/mmd';
  import { gaussPdf } from '../../../lib/math/maxent';
  import { rng } from '../../../lib/math/rng';

  /**
   * M7.7 key widget: two samples, a kernel, the stacked kernel matrix with its three block averages, the witness
   * function and a permutation test. Gaussian mode: drag the two means (samples move with them – fixed seeds).
   * Preset mode: the two pairs of distributions that weak kernels cannot tell apart.
   */
  const N = 30;
  let mode = $state<'gauss' | 'coin' | 'moments'>('gauss');
  let kern = $state<'lin' | 'quad' | 'gauss'>('gauss');
  let bw = $state(1);
  let mp = $state(-0.5);
  let mq = $state(0.5);
  let sp = $state(1);
  let sq = $state(1);
  let seed = $state(1);

  const k = $derived<K1>(kern === 'lin' ? linearK1 : kern === 'quad' ? quadFeatK1 : gaussK1(bw));
  const zx = $derived.by(() => {
    const r = rng(100 + seed);
    return Array.from({ length: N }, () => r.normal());
  });
  const zy = $derived.by(() => {
    const r = rng(200 + seed);
    return Array.from({ length: N }, () => r.normal());
  });
  const preset = $derived(mode === 'coin' ? MMD_PRESETS[0]! : mode === 'moments' ? MMD_PRESETS[1]! : null);
  const xs = $derived((preset ? sampleDiscrete(preset.p, N, rng(300 + seed)) : zx.map((z) => mp + sp * z)).sort((u, v) => u - v));
  const ys = $derived((preset ? sampleDiscrete(preset.q, N, rng(400 + seed)) : zy.map((z) => mq + sq * z)).sort((u, v) => u - v));
  const est = $derived(mmd2Unbiased(xs, ys, k));
  const biased = $derived(mmd2Biased(xs, ys, k));
  const pop = $derived(preset ? mmd2Discrete(preset.p, preset.q, k) : null);
  const test = $derived(permutationTest(xs, ys, k, 200, rng(500 + seed)));

  const TS = Array.from({ length: 161 }, (_, i) => -4 + i * 0.05);
  const wit = $derived.by(() => {
    const f = witness(xs, ys, k);
    const v = TS.map(f);
    const m = Math.max(...v.map(Math.abs), 1e-12);
    return v.map((u) => (0.35 * u) / m);
  });

  const witMax = $derived(wit.reduce((b, v, i) => (Math.abs(v) > Math.abs(wit[b]!) ? i : b), 0));
  // stacked kernel matrix
  const all = $derived([...xs, ...ys]);
  const K = $derived(all.map((u) => all.map((v) => k(u, v))));
  const lim = $derived.by(() => {
    const f = K.flat();
    if (kern === 'gauss') return [0, 1] as [number, number];
    const m = Math.max(...f.map(Math.abs), 1e-12);
    return [-m, m] as [number, number];
  });
  const colour = (v: number) => {
    const t = (v - lim[0]) / (lim[1] - lim[0]);
    return kern === 'gauss' ? viridis(t) : rdbu(t);
  };
  const blocks = $derived.by(() => {
    let xx = 0;
    let yy = 0;
    let xy = 0;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        if (i !== j) {
          xx += K[i]![j]!;
          yy += K[N + i]![N + j]!;
        }
        xy += K[i]![N + j]!;
      }
    return { xx: xx / (N * (N - 1)), yy: yy / (N * (N - 1)), xy: xy / (N * N) };
  });
  const CELL = 4;
  /** the matrix as a bitmap (canvas, one pixel per entry): 3600 SVG cells would be slow to redraw while dragging */
  const matrixUrl = $derived.by(() => {
    if (typeof document === 'undefined') return '';
    const c = document.createElement('canvas');
    c.width = 2 * N;
    c.height = 2 * N;
    const g = c.getContext('2d');
    if (!g) return '';
    K.forEach((row, i) =>
      row.forEach((v, j) => {
        g.fillStyle = colour(v);
        g.fillRect(j, i, 1, 1);
      }),
    );
    return c.toDataURL();
  });
  const S = 2 * N * CELL;

  const nullEdges = $derived.by(() => {
    const lo = Math.min(...test.null, est);
    const hi = Math.max(...test.null, est);
    const w = (hi - lo) / 24 || 1e-3;
    return Array.from({ length: 26 }, (_, i) => lo - w + i * w);
  });
  const nullHeights = $derived(nullEdges.slice(0, -1).map((e, i) => test.null.filter((v) => v >= e && v < nullEdges[i + 1]!).length));
  const fmt = (v: number, d = 3) => v.toFixed(d).replace('-', '−');
</script>

<Widget
  name="mmd"
  state={{ mode, kern, bw, mp, mq, sp, sq, pValue: test.pValue }}
  title="Maximum mean discrepancy: kernel averages, the witness and a permutation test"
  onreset={() => {
    mode = 'gauss';
    kern = 'gauss';
    bw = 1;
    mp = -0.5;
    mq = 0.5;
    sp = 1;
    sq = 1;
    seed = 1;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">samples from p (filled) and q (hollow); witness function (scaled)</p>
      <Plot x={[-4, 4]} y={[-0.5, 0.6]} width={560} height={300} xLabel="x" yTickValues={[-0.25, 0, 0.25, 0.5]} label="Two samples, their distributions and the witness function">
        <Line points={[[-4, 0], [4, 0]]} concept="muted" width={1} />
        {#if preset}
          {#each preset.p as atom (atom.x)}
            <Line points={[[atom.x - 0.04, 0], [atom.x - 0.04, 0.5 * atom.w]]} concept="est" width={4} />
          {/each}
          {#each preset.q as atom (atom.x)}
            <Line points={[[atom.x + 0.04, 0], [atom.x + 0.04, 0.5 * atom.w]]} concept="post" width={4} dash="4 2" />
          {/each}
          <Line points={[[preset.p[0]!.x - 0.04, 0.5 * preset.p[0]!.w]]} concept="est" label="p" labelDx={-14} labelDy={-6} />
          <Line points={[[preset.q[0]!.x + 0.04, 0.5 * preset.q[0]!.w]]} concept="post" label="q" labelDx={4} labelDy={-6} />
        {:else}
          <Line fn={(t) => gaussPdf(t - mp, sp)} concept="est" width={2.2} />
          <Line fn={(t) => gaussPdf(t - mq, sq)} concept="post" width={2.2} dash="6 4" />
          <Line points={[[mp, gaussPdf(0, sp)]]} concept="est" label="p" labelDx={-16} labelDy={-8} />
          <Line points={[[mq, gaussPdf(0, sq)]]} concept="post" label="q" labelDx={8} labelDy={-8} />
          <Handle x={mp} y={gaussPdf(0, sp)} axis="x" concept="est" label="mean of p" valuetext={`mean of p ${fmt(mp, 2)}`} step={[0.05, 0]} bounds={{ x: [-3, 3] }} onchange={(x) => (mp = x)} />
          <Handle x={mq} y={gaussPdf(0, sq)} axis="x" concept="post" shape="square" label="mean of q" valuetext={`mean of q ${fmt(mq, 2)}`} step={[0.05, 0]} bounds={{ x: [-3, 3] }} onchange={(x) => (mq = x)} />
        {/if}
        <Line points={TS.map((t, i) => [t, wit[i]!] as [number, number])} concept="lik" width={2.6} />
        <Line points={[[TS[witMax]!, wit[witMax]!]]} concept="lik" label="witness" labelDx={6} labelDy={wit[witMax]! > 0 ? -8 : 16} />
        <Dots points={xs.map((x, i) => [x, -0.3 - 0.006 * (i % 5)] as [number, number])} concept="est" r={3} />
        <Dots points={ys.map((y, i) => [y, -0.42 - 0.006 * (i % 5)] as [number, number])} concept="post" r={3} hollow />
      </Plot>
    </div>
    <div class="text-sm">
      <p class="mb-1 text-center">stacked kernel matrix k(·, ·) on (x₁…x₃₀, y₁…y₃₀)</p>
      <svg viewBox={`-34 -18 ${S + 44} ${S + 26}`} class="mx-auto block h-auto w-full max-w-[300px]" role="img" aria-label={`Kernel matrix; block averages xx ${fmt(blocks.xx)}, xy ${fmt(blocks.xy)}, yy ${fmt(blocks.yy)}`}>
        {#if matrixUrl}<image href={matrixUrl} x="0" y="0" width={S} height={S} preserveAspectRatio="none" style="image-rendering: pixelated" />{/if}
        <rect x="0" y="0" width={S} height={S} fill="none" stroke="var(--text)" stroke-width="1" />
        <line x1={S / 2} x2={S / 2} y1="0" y2={S} stroke="var(--surface)" stroke-width="2.5" />
        <line y1={S / 2} y2={S / 2} x1="0" x2={S} stroke="var(--surface)" stroke-width="2.5" />
        <text x={S / 4} y="-5" text-anchor="middle" class="fill-[var(--text)] text-[11px]">x</text>
        <text x={(3 * S) / 4} y="-5" text-anchor="middle" class="fill-[var(--text)] text-[11px]">y</text>
        <text x="-6" y={S / 4} text-anchor="end" dy="0.35em" class="fill-[var(--text)] text-[11px]">x</text>
        <text x="-6" y={(3 * S) / 4} text-anchor="end" dy="0.35em" class="fill-[var(--text)] text-[11px]">y</text>
      </svg>
      <table class="mx-auto mt-2 font-mono text-xs">
        <tbody>
          <tr><td class="pr-3">xx block, i ≠ i′</td><td class="text-right">{fmt(blocks.xx)}</td></tr>
          <tr><td class="pr-3">− 2 × xy block</td><td class="text-right">{fmt(-2 * blocks.xy)}</td></tr>
          <tr><td class="pr-3">yy block, j ≠ j′</td><td class="text-right">{fmt(blocks.yy)}</td></tr>
          <tr class="border-t border-border font-semibold"><td class="pr-3">MMD² (unbiased)</td><td class="text-right">{fmt(est, 4)}</td></tr>
        </tbody>
      </table>
    </div>
  </div>
  <div class="mt-3">
    <p class="mb-1 text-center text-sm">permutation test: MMD² after 200 random relabellings of the pooled sample</p>
    <div class="mx-auto max-w-2xl">
      <Plot x={[nullEdges[0]!, nullEdges.at(-1)!]} y={[0, Math.max(...nullHeights, 1) * 1.15]} width={620} height={170} xLabel="MMD² under relabelling" label="Histogram of the permutation null distribution with the observed value">
        <Histogram edges={nullEdges} heights={nullHeights} concept="muted" opacity={0.45} />
        <Line points={[[est, 0], [est, Math.max(...nullHeights, 1) * 1.1]]} concept="lik" width={2.4} label="observed" labelDx={-62} labelDy={8} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Segmented
      label="Distributions"
      bind:value={mode}
      options={[
        { value: 'gauss', label: 'two Gaussians' },
        { value: 'coin', label: 'coin ±1 vs 0' },
        { value: 'moments', label: 'same mean and variance' },
      ]}
    />
    <Segmented
      label="Kernel"
      bind:value={kern}
      options={[
        { value: 'lin', label: 'linear xy' },
        { value: 'quad', label: 'φ(x) = (x, x²)' },
        { value: 'gauss', label: 'Gaussian' },
      ]}
    />
    {#if kern === 'gauss'}
      <Slider label="bandwidth" bind:value={bw} min={0.1} max={3} log format={(v) => v.toFixed(2)} />
    {/if}
    {#if mode === 'gauss'}
      <Slider label="sd of p" bind:value={sp} min={0.3} max={2} step={0.05} format={(v) => v.toFixed(2)} concept="est" />
      <Slider label="sd of q" bind:value={sq} min={0.3} max={2} step={0.05} format={(v) => v.toFixed(2)} concept="post" />
    {/if}
    <button type="button" onclick={() => seed++} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Draw new samples</button>
  {/snippet}
  {#snippet caption()}
    MMD² = <span class="font-mono">{fmt(est, 4)}</span> (unbiased; the biased version with i = i′ included gives {fmt(biased, 4)}){#if pop !== null}; population value {fmt(pop, 4)}{/if}.
    Permutation p-value {test.pValue.toFixed(3)}: {test.pValue < 0.05 ? 'the samples are unlikely to come from one distribution' : 'no evidence that p and q differ'}.
    {#if kern === 'lin'}The linear kernel compares only the means: equal means give MMD ≈ 0 whatever else differs.{:else if kern === 'quad'}φ(x) = (x, x²) compares mean and second
      moment: the "same mean and variance" pair is invisible to it.{:else}The Gaussian kernel is universal: with enough data any difference shows. Very small or very large
      bandwidths see little: every pair looks unrelated, or every pair looks alike.{/if}
    The witness is positive where p has more mass than q.
  {/snippet}
</Widget>
