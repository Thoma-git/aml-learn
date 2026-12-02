<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Area from '../../plot/Area.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { oneWordMove, weightBand } from '../../../lib/math/attention';
  import { sigmoid, softmax } from '../../../lib/math/nn';
  import type { P2 } from '../../../lib/math/svm';

  /**
   * M11.7 (E8.5): the last word of a T-word sentence reads all T words. Scores |a_t| ≤ A and values ‖v_t‖ ≤ B: every
   * weight lies in [e^{−2A}/T, e^{2A}/T], and turning one "not" into "really" moves the output o by at most 3Be^{2A}/T,
   * so the readout ŷ = σ(owᵀ) changes by at most C/(4T). A toggle lets the scores of "not" grow like ln T instead.
   */
  let T = $state(100);
  let A = $state(1);
  let B = $state(1);
  let flip = $state(true);
  let grow = $state(false);
  const Tn = $derived(Math.round(T));
  const nots = $derived([Math.max(2, Math.round(Tn * 0.2)), Math.max(4, Math.round(Tn * 0.5)), Math.max(6, Math.round(Tn * 0.8))]);
  const FLIPPED = 1; // the middle "not"
  const W: P2 = [3, 0];
  const build = (flipped: boolean) => {
    const a: number[] = [];
    const v: P2[] = [];
    for (let t = 0; t < Tn; t++) {
      const k = nots.indexOf(t);
      if (k >= 0 && !(flipped && k === FLIPPED)) {
        a.push(grow ? Math.log(Tn) + 2 : A);
        v.push([B, 0]);
      } else if (k >= 0) {
        a.push(-0.2 * A);
        v.push([0, -B]);
      } else {
        a.push(-0.2 * A);
        v.push([-0.4 * B, 0.3 * B * Math.cos(t)]);
      }
    }
    const s = softmax(a);
    const o: P2 = [s.reduce((x, si, t) => x + si * v[t]![0], 0), s.reduce((x, si, t) => x + si * v[t]![1], 0)];
    return { s, o };
  };
  const before = $derived(build(false));
  const after = $derived(build(flip));
  const move = $derived(Math.hypot(before.o[0] - after.o[0], before.o[1] - after.o[1]));
  const bound = $derived(oneWordMove(Tn, A, B));
  const band = $derived(weightBand(Tn, A));
  const yhat = (o: P2) => sigmoid(o[0] * W[0] + o[1] * W[1]);
  const C = $derived(3 * B * Math.exp(2 * A) * Math.hypot(...W));
  const SHOW = 40;
  const shown = $derived([...new Set([...Array.from({ length: Math.min(SHOW, Tn) }, (_, k) => Math.round((k * (Tn - 1)) / Math.max(1, Math.min(SHOW, Tn) - 1))), ...nots])]);
  // zoomed value plane around o
  const half = $derived(Math.max((grow ? move : bound) * 1.5, 1e-6));
  const circle = $derived(Array.from({ length: 97 }, (_, k) => [before.o[0] + bound * Math.cos((2 * Math.PI * k) / 96), before.o[1] + bound * Math.sin((2 * Math.PI * k) / 96)] as P2));
  const AROUND = [
    ['I do', 'think'],
    ['it is', 'true'],
    ['is it', 'so'],
  ];
  const text = $derived(AROUND.map(([a, b], k) => `${a} ${flip && k === FLIPPED ? 'really' : 'not'} ${b}`).join(' … '));
  const sci = (v: number) => {
    if (v >= 0.001) return v.toPrecision(3);
    const e = Math.floor(Math.log10(v));
    const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
    return `${(v / 10 ** e).toFixed(1)} · 10${String(e).split('').map((c) => SUP[c] ?? c).join('')}`;
  };
</script>

<Widget
  title="Counting with an average: one word barely matters"
  onreset={() => {
    T = 100;
    A = 1;
    B = 1;
    flip = true;
    grow = false;
  }}
>
  <p class="mb-2 text-center text-sm">
    “… {text} …” – {Tn} words, {flip ? 2 : 3} × not{flip ? ', 1 × really' : ''} ({flip ? 'even' : 'odd'})
  </p>
  <div class="grid gap-4 md:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">weights of {Math.min(SHOW, Tn)} of the {Tn} words (log scale) and the band [e<sup>−2A</sup>/T, e<sup>2A</sup>/T]</p>
      <Plot x={[0, Tn - 1]} y={[1e-6, 1]} yLog yTickValues={[1e-6, 1e-4, 1e-2, 1]} width={420} height={280} xLabel="word position t" yLabel="weight" label="Attention weights of the words with the band allowed by bounded scores">
        <Area xs={[0, Tn - 1]} lower={[band.lo, band.lo]} upper={[Math.min(1, band.hi), Math.min(1, band.hi)]} concept="constraint" opacity={0.22} />
        {#each shown as t (t)}
          <Line points={[[t, 1e-6], [t, Math.max(1e-6, after.s[t]!)]]} concept={nots.includes(t) ? 'est' : 'muted'} width={nots.includes(t) ? 3 : 1.6} opacity={0.8} />
        {/each}
        {#each nots as t, k (t)}
          <Dots points={[[t, Math.max(1e-6, after.s[t]!)]]} concept="est" r={4} hollow={flip && k === FLIPPED} />
        {/each}
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">output o before and after the flip (zoomed), with the circle of radius 3Be<sup>2A</sup>/T</p>
      <Plot x={[before.o[0] - 1.276 * half, before.o[0] + 1.276 * half]} y={[before.o[1] - half, before.o[1] + half]} width={380} height={300} xTicks={3} yTicks={3} label="The attention output before and after flipping one word, with the bound on how far it can move">
        {#if !grow}<Line points={circle} concept="constraint" width={1.6} dash="5 3" />{/if}
        <Line points={[before.o, after.o]} concept="muted" width={1} />
        <Dots points={[before.o]} concept="est" r={6} />
        <Line points={[before.o]} concept="est" label="o (3 × not)" labelDx={8} labelDy={-8} />
        {#if flip}
          <Dots points={[after.o]} concept="lik" r={6} hollow />
          <Line points={[after.o]} concept="lik" label="o′ (one not → really)" labelDx={8} labelDy={16} />
        {/if}
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-3">
      <Slider label="words T" bind:value={T} min={10} max={10000} log format={(v) => String(Math.round(v))} />
      <Slider label="score bound A" bind:value={A} min={0.2} max={3} step={0.05} format={(v) => v.toFixed(2)} />
      <Slider label="value bound B" bind:value={B} min={0.5} max={3} step={0.05} format={(v) => v.toFixed(2)} />
    </div>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={flip} /> turn the middle “not” into “really”</label>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={grow} /> let the scores of “not” grow like ln T (unbounded)</label>
  {/snippet}
  {#snippet caption()}
    The output moved by <span class="font-mono">{sci(move)}</span>{grow ? '' : `, within the bound 3Be²ᴬ/T = ${sci(bound)}`}. Readout ŷ = σ(ow<sup>T</sup>) with
    w = (3, 0): {yhat(before.o).toFixed(4)} before, {yhat(after.o).toFixed(4)} after – a change of {sci(Math.abs(yhat(before.o) - yhat(after.o)))}{grow
      ? '.'
      : `, at most C/(4T) = ${sci(C / (4 * Tn))}.`}
    {#if grow}With scores growing like ln T the “not”s keep a share of the weight at every length, and flipping one still moves the output – but the scores are no longer
      bounded.{:else}Every bounded weight is of order 1/T, so as T grows the flip that decides the parity moves the output less and less.{/if}
  {/snippet}
</Widget>
