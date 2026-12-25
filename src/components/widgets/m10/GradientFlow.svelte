<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { FLOW_SEED } from '../../../lib/data/m10';
  import { dact, gain, gradientFlowStats, type Act } from '../../../lib/math/nn';
  import { unitUrl } from '../../../lib/urls';

  /**
   * M10.5 key widget: random networks of depth L and width d (weights 𝒩(0, c²·g/d), g = 2 for ReLU-type units, 1
   * otherwise), one input, one random output gradient; the share ‖δ_i‖/‖δ_L‖ of the error signal reaching each layer,
   * on a log scale, for the chosen activation (bold) and the others (thin). Defaults (L = 10, d = 64, c = 1) give about
   * 0.0002 % (sigmoid), 26 % (tanh) and 91 % (ReLU) at layer 1. Side panel: φ′ on [−4, 4].
   */
  type A = 'sigmoid' | 'tanh' | 'relu' | 'leaky';
  const ACTS: { value: A; label: string }[] = [
    { value: 'sigmoid', label: 'sigmoid' },
    { value: 'tanh', label: 'tanh' },
    { value: 'relu', label: 'ReLU' },
    { value: 'leaky', label: 'leaky ReLU' },
  ];
  let chosen = $state<A>('sigmoid');
  let L = $state(10);
  let width = $state(64);
  let scale = $state(1);
  let residual = $state(false);
  const stats = $derived(
    Object.fromEntries(
      ACTS.map((a) => [a.value, gradientFlowStats({ act: a.value as Act, depth: Math.round(L), width: Math.round(width), scale, residual, seed: FLOW_SEED, trials: 8 })]),
    ) as Record<A, { share: number[]; saturated: number }>,
  );
  const flows = $derived(Object.fromEntries(ACTS.map((a) => [a.value, stats[a.value].share])) as Record<A, number[]>);
  // y-axis: the decades the four curves actually span
  const dom = $derived.by((): [number, number] => {
    const all = ACTS.flatMap((a) => flows[a.value]);
    const lo = 10 ** Math.floor(Math.log10(Math.max(1e-16, Math.min(...all))) - 0.3);
    const hi = 10 ** Math.max(1, Math.ceil(Math.log10(Math.max(...all)) + 0.3));
    return [Math.max(1e-16, lo), Math.min(1e12, hi)];
  });
  const ticks = $derived.by(() => {
    const a = Math.round(Math.log10(dom[0]));
    const b = Math.round(Math.log10(dom[1]));
    const step = Math.max(1, Math.ceil((b - a) / 5));
    const t: number[] = [];
    for (let e = b - step; e >= a; e -= step) t.push(10 ** e);
    return t.reverse();
  });
  const clampY = (v: number) => Math.min(dom[1], Math.max(dom[0], v));
  const series = (a: A) => flows[a].map((v, i) => [i + 1, clampY(v)] as [number, number]);
  // labels at layer 1, nudged apart by at least 14 px (plot height 340 minus margins 54)
  const labelDy = $derived.by(() => {
    const H = 286;
    const span = Math.log10(dom[1]) - Math.log10(dom[0]);
    const px = (v: number) => (H * (Math.log10(dom[1]) - Math.log10(clampY(v)))) / span;
    const items = ACTS.map((a) => ({ a: a.value, y: px(flows[a.value][0]!) })).sort((p, q) => p.y - q.y);
    const out = {} as Record<A, number>;
    let last = -Infinity;
    for (const it of items) {
      const ly = Math.max(it.y - 5, last + 14);
      out[it.a] = ly - it.y;
      last = ly;
    }
    return out;
  });
  const pct = (v: number) => {
    const p = 100 * v;
    if (p >= 1) return `${p.toFixed(p >= 100 ? 0 : 1)} %`;
    if (p >= 1e-3) return `${Number(p.toPrecision(2))} %`;
    const [m, e] = p.toExponential(1).split('e');
    const SUP: Record<string, string> = { '-': '⁻', '+': '', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
    return `${m} · 10${e!.split('').map((c) => SUP[c] ?? c).join('')} %`;
  };
  const sd = $derived(scale * Math.sqrt(gain(chosen) / Math.round(width)));
  const AS = Array.from({ length: 161 }, (_, i) => -4 + i * 0.05);
</script>

<Widget
  name="gradient-flow"
  state={{ act: chosen, depth: Math.round(L), width: Math.round(width), scale, residual }}
  title="Gradient flow across depth"
  onreset={() => {
    chosen = 'sigmoid';
    L = 10;
    width = 64;
    scale = 1;
    residual = false;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">share of the output's error signal that reaches layer i, ‖δ<sub>i</sub>‖ / ‖δ<sub>L</sub>‖ (log scale)</p>
      <Plot x={[1, Math.max(2, Math.round(L))]} y={dom} yLog yTickValues={ticks} width={560} height={340} xLabel="layer i (output layer at the right)" yLabel="share" label="Share of the error signal reaching each layer for four activation functions, log scale">
        <Line points={[[1, 1], [Math.round(L), 1]]} concept="muted" width={0.8} dash="3 3" />
        {#each ACTS as a (a.value)}
          {#if a.value !== chosen}
            <Line points={series(a.value)} concept="muted" width={1.1} opacity={0.75} dash={a.value === 'tanh' ? '6 3' : a.value === 'sigmoid' ? '2 3' : undefined} />
            <Line points={[series(a.value)[0]!]} concept="muted" label={a.label} labelDx={8} labelDy={labelDy[a.value]} />
          {/if}
        {/each}
        <Line points={series(chosen)} concept="lik" width={2.8} />
        <Dots points={series(chosen)} concept="lik" r={3.2} />
        <Line points={[series(chosen)[0]!]} concept="lik" label={`${ACTS.find((a) => a.value === chosen)!.label}: ${pct(flows[chosen][0]!)}`} labelDx={8} labelDy={labelDy[chosen]} />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">the factor each layer multiplies by: φ′(a)</p>
      <Plot x={[-4, 4]} y={[0, 1.1]} width={360} height={240} xLabel="pre-activation a" yLabel="φ′(a)" label="Derivatives of sigmoid, tanh and ReLU on minus four to four">
        <Line points={AS.map((a) => [a, dact('sigmoid', a)] as [number, number])} concept={chosen === 'sigmoid' ? 'data' : 'muted'} width={chosen === 'sigmoid' ? 2.6 : 1.4} />
        <Line points={[[0, 0.25]]} concept={chosen === 'sigmoid' ? 'data' : 'muted'} label="σ′ ≤ ¼" labelDx={10} labelDy={-6} />
        <Line points={AS.map((a) => [a, dact('tanh', a)] as [number, number])} concept={chosen === 'tanh' ? 'data' : 'muted'} width={chosen === 'tanh' ? 2.6 : 1.4} dash="6 3" />
        <Line points={[[-1.2, dact('tanh', -1.2)]]} concept={chosen === 'tanh' ? 'data' : 'muted'} label="tanh′" labelDx={-46} labelDy={-4} />
        <Line points={AS.map((a) => [a, dact(chosen === 'leaky' ? 'leaky' : 'relu', a)] as [number, number])} concept={chosen === 'relu' || chosen === 'leaky' ? 'data' : 'muted'} width={chosen === 'relu' || chosen === 'leaky' ? 2.6 : 1.4} dash="2 3" />
        <Line points={[[2.4, 1]]} concept={chosen === 'relu' || chosen === 'leaky' ? 'data' : 'muted'} label={chosen === 'leaky' ? 'leaky ReLU′' : 'ReLU′'} labelDx={-10} labelDy={-8} />
      </Plot>
      <p class="mt-2 text-sm">
        {#if residual}
          Residual blocks z<sub>i</sub> = z<sub>i−1</sub> + φ(W<sub>i</sub>z<sub>i−1</sub>) add an identity route: the share no longer collapses. Why, and why it can even
          grow: <a href={unitUrl('M10.6')}>M10.6</a>.
        {:else}
          Weights drawn from N(0, {scale === 1 ? '' : `${scale.toFixed(2)}² · `}{gain(chosen)}/{Math.round(width)}), standard deviation {sd.toFixed(3)}.
        {/if}
        {#if chosen === 'sigmoid' || chosen === 'tanh'}
          Saturated units (φ′ below 1 % of its maximum): <span class="font-mono">{(100 * stats[chosen].saturated).toFixed(0)} %</span>.
        {:else if chosen === 'relu'}
          Inactive units (φ′ = 0): <span class="font-mono">{(100 * stats.relu.saturated).toFixed(0)} %</span> – but the active ones pass the signal unchanged.
        {/if}
      </p>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Activation" bind:value={chosen} options={ACTS} />
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-3">
      <Slider label="depth L" bind:value={L} min={2} max={20} step={1} format={(v) => String(Math.round(v))} />
      <Slider label="width d" bind:value={width} min={8} max={128} step={8} format={(v) => String(Math.round(v))} />
      <Slider label="weight scale c" bind:value={scale} min={0.25} max={4} step={0.05} log format={(v) => v.toFixed(2)} />
    </div>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={residual} /> residual connections</label>
  {/snippet}
  {#snippet caption()}
    At layer 1 of {Math.round(L)}: sigmoid {pct(flows.sigmoid[0]!)}, tanh {pct(flows.tanh[0]!)}, ReLU {pct(flows.relu[0]!)}, leaky ReLU
    {pct(flows.leaky[0]!)} (geometric mean over 8 random networks). Each layer multiplies the error signal by φ′ and by W<sup>T</sup>; with
    σ′ ≤ ¼ the sigmoid loses most of it in every layer. The weight scale moves the share both ways: smaller weights shrink every factor
    W<sup>T</sup>, so even ReLU's gradient vanishes; larger ones saturate more sigmoid and tanh units and soon make tanh and ReLU gradients
    explode (share far above 100 %). Only c = 1 keeps ReLU near 100 %.
  {/snippet}
</Widget>
