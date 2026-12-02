<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { EN6 } from '../../../lib/data/m10';
  import { backward, dact, forward, mulCounts, nParams, sgdStep, type Act, type Net } from '../../../lib/math/nn';

  /**
   * M10.3 / M10.4 (EN.6): a 2–2–1 network (hidden activation selectable, identity output, loss ½(z₂ − y)²). "Next" fills
   * the forward values node by node from left to right, then the error signals δ from right to left; each edge then
   * shows its gradient δ·(input it carries). A gradient step θ ← θ − η∇ℒ updates every weight; with `train` the widget
   * starts fully revealed and plots the loss per step.
   */
  let { train = false }: { train?: boolean } = $props();

  const clone = (n: Net): Net => ({ W: n.W.map((W) => W.map((r) => [...r])), b: n.b.map((b) => [...b]), acts: [...n.acts] });
  let net = $state<Net>(clone(EN6.net));
  let x = $state([...EN6.x]);
  let y = $state(EN6.y);
  let eta = $state(EN6.eta);
  let hiddenAct = $state<Act>('relu');
  const LAST = 7;
  // svelte-ignore state_referenced_locally
  let s = $state(train ? LAST : 0);
  const model = $derived<Net>({ ...net, acts: [hiddenAct, 'id'] });
  const fw = $derived(forward(model, x));
  const out = $derived(fw.z[2]![0]!);
  const loss = $derived(0.5 * (out - y) ** 2);
  const bw = $derived(backward(model, fw, [out - y]));
  // svelte-ignore state_referenced_locally
  let history = $state<number[]>([0.5 * (forward({ ...EN6.net }, EN6.x).z[2]![0]! - EN6.y) ** 2]);
  let steps = $state(0);

  const resetNet = () => {
    net = clone(EN6.net);
    x = [...EN6.x];
    y = EN6.y;
    eta = EN6.eta;
    hiddenAct = 'relu';
    s = train ? LAST : 0;
    steps = 0;
    history = [loss];
  };
  const restart = () => {
    s = train ? LAST : 0;
    steps = 0;
    history = [loss];
  };
  const gradStep = (k = 1) => {
    for (let i = 0; i < k; i++) {
      const m: Net = { ...net, acts: [hiddenAct, 'id'] };
      const f = forward(m, x);
      const o = f.z[2]![0]!;
      const g = backward(m, f, [o - y]);
      net = { ...sgdStep(m, g, eta), acts: net.acts };
      steps += 1;
      const o2 = forward({ ...net, acts: [hiddenAct, 'id'] }, x).z[2]![0]!;
      history = [...history, 0.5 * (o2 - y) ** 2];
    }
    s = LAST;
  };

  // layout
  const NX: [number, number][] = [
    [70, 95],
    [70, 245],
  ];
  const NH: [number, number][] = [
    [340, 95],
    [340, 245],
  ];
  const NO: [number, number] = [575, 170];
  const NL: [number, number] = [700, 170];
  const R = 38;
  const at = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  const SUP: Record<string, string> = { '-': '⁻', '+': '', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  /** up to four significant digits; very small values as m · 10⁻ᵏ */
  const f = (v: number) => {
    if (v === 0 || Math.abs(v) < 1e-12) return '0';
    if (Math.abs(v) >= 1e-3) return Number(v.toPrecision(4)).toString().replace('-', '−');
    const [m, e] = v.toExponential(1).split('e');
    return `${m!.replace('-', '−')} · 10${e!.split('').map((c) => SUP[c] ?? c).join('')}`;
  };
  const name = (a: Act) => ({ relu: 'ReLU', sigmoid: 'σ', tanh: 'tanh', id: 'id', leaky: 'leaky', step: 'step' })[a];

  const msg = $derived.by(() => {
    const W1 = model.W[0]!;
    const b1 = model.b[0]!;
    const W2 = model.W[1]![0]!;
    if (s === 0) return 'Press “Next” to run the forward pass node by node.';
    if (s <= 2) {
      const j = s - 1;
      return `Hidden unit ${j + 1}: α = ${f(W1[j]![0]!)}·${f(x[0]!)} + ${f(W1[j]![1]!)}·${f(x[1]!)} + ${f(b1[j]!)} = ${f(fw.alpha[0]![j]!)}, z = ${name(hiddenAct)}(${f(fw.alpha[0]![j]!)}) = ${f(fw.z[1]![j]!)}.`;
    }
    if (s === 3) return `Output: α = ${f(W2[0]!)}·${f(fw.z[1]![0]!)} + ${f(W2[1]!)}·${f(fw.z[1]![1]!)} + ${f(model.b[1]![0]!)} = ${f(out)}, and z = α (identity output).`;
    if (s === 4) return `Loss ℒ = ½(z − y)² = ½(${f(out)} − ${f(y)})² = ${f(loss)}. The forward pass is done; every α and z is stored.`;
    if (s === 5) return `Backward: the output's error signal δ₂ = ∂ℒ/∂α = (z − y)·1 = ${f(bw.delta[1]![0]!)}. Gradients of the output weights: δ times the activation each one carries, (${f(bw.gW[1]![0]![0]!)}, ${f(bw.gW[1]![0]![1]!)}); bias: δ = ${f(bw.gb[1]![0]!)}.`;
    const j = s - 6;
    const d = dact(hiddenAct, fw.alpha[0]![j]!);
    return `Hidden unit ${j + 1}: δ = φ′(α)·w·δ₂ = ${f(d)}·${f(W2[j]!)}·${f(bw.delta[1]![0]!)} = ${f(bw.delta[0]![j]!)}. Incoming gradients δ·x = (${f(bw.gW[0]![j]![0]!)}, ${f(bw.gW[0]![j]![1]!)}), bias ${f(bw.gb[0]![j]!)}.${bw.delta[0]![j] === 0 ? ' This unit is inactive, so nothing before it learns from this example.' : ''}`;
  });

  const small = mulCounts([2, 2, 1]);
  const big = mulCounts([784, 100, 10]);
  const n = (v: number) => v.toLocaleString('en-GB');
  const fields = $derived([
    { label: 'x₁', get: () => x[0]!, set: (v: number) => (x[0] = v) },
    { label: 'x₂', get: () => x[1]!, set: (v: number) => (x[1] = v) },
    { label: 'target y', get: () => y, set: (v: number) => (y = v) },
    { label: 'W₁ (1,1)', get: () => net.W[0]![0]![0]!, set: (v: number) => (net.W[0]![0]![0] = v) },
    { label: 'W₁ (1,2)', get: () => net.W[0]![0]![1]!, set: (v: number) => (net.W[0]![0]![1] = v) },
    { label: 'W₁ (2,1)', get: () => net.W[0]![1]![0]!, set: (v: number) => (net.W[0]![1]![0] = v) },
    { label: 'W₁ (2,2)', get: () => net.W[0]![1]![1]!, set: (v: number) => (net.W[0]![1]![1] = v) },
    { label: 'b₁ (1)', get: () => net.b[0]![0]!, set: (v: number) => (net.b[0]![0] = v) },
    { label: 'b₁ (2)', get: () => net.b[0]![1]!, set: (v: number) => (net.b[0]![1] = v) },
    { label: 'W₂ (1)', get: () => net.W[1]![0]![0]!, set: (v: number) => (net.W[1]![0]![0] = v) },
    { label: 'W₂ (2)', get: () => net.W[1]![0]![1]!, set: (v: number) => (net.W[1]![0]![1] = v) },
    { label: 'b₂', get: () => net.b[1]![0]!, set: (v: number) => (net.b[1]![0] = v) },
  ]);
</script>

<Widget title={train ? 'Training the 2–2–1 network step by step' : 'Backpropagation, one node at a time'} onreset={resetNet}>
  <svg viewBox="0 0 770 330" class="block h-auto w-full font-sans" role="img" aria-label="A network with two inputs, two hidden units and one output, with forward values, error signals and gradients">
    <!-- edges -->
    {#each NH as h, j (j)}
      {#each NX as xn, k (k)}
        {@const w = at(xn, h, 0.3)}
        {@const g = at(xn, h, k === j ? 0.6 : j === 1 ? 0.7 : 0.72)}
        <line x1={xn[0]} y1={xn[1]} x2={h[0]} y2={h[1]} stroke={s >= 6 + j ? 'var(--c-lik)' : 'var(--text-muted)'} stroke-width={s >= 6 + j && bw.gW[0]![j]![k] !== 0 ? 2.4 : 1.3} stroke-dasharray={s >= 6 + j && bw.gW[0]![j]![k] === 0 ? '4 4' : undefined} />
        <text x={w[0]} y={w[1] - 7} text-anchor="middle" class="fill-[var(--text)] text-[12px]" stroke="var(--surface)" stroke-width="4" paint-order="stroke">w = {f(model.W[0]![j]![k]!)}</text>
        {#if s >= 6 + j}
          <text x={g[0]} y={g[1] + (k === j ? (k === 0 ? -8 : 16) : j === 1 ? 18 : 16)} text-anchor="middle" class="fill-[var(--c-lik-ink)] text-[12px] font-semibold" stroke="var(--surface)" stroke-width="4" paint-order="stroke">∂ℒ/∂w = {f(bw.gW[0]![j]![k]!)}</text>
        {/if}
      {/each}
    {/each}
    {#each NH as h, j (j)}
      {@const w = at(h, NO, 0.3)}
      {@const g = at(h, NO, 0.68)}
      <line x1={h[0]} y1={h[1]} x2={NO[0]} y2={NO[1]} stroke={s >= 5 ? 'var(--c-lik)' : 'var(--text-muted)'} stroke-width={s >= 5 && bw.gW[1]![0]![j] !== 0 ? 2.4 : 1.3} stroke-dasharray={s >= 5 && bw.gW[1]![0]![j] === 0 ? '4 4' : undefined} />
      <text x={w[0]} y={w[1] + (j === 0 ? -8 : 18)} text-anchor="middle" class="fill-[var(--text)] text-[12px]" stroke="var(--surface)" stroke-width="4" paint-order="stroke">w = {f(model.W[1]![0]![j]!)}</text>
      {#if s >= 5}
        <text x={g[0]} y={g[1] + (j === 0 ? -10 : 20)} text-anchor="middle" class="fill-[var(--c-lik-ink)] text-[12px] font-semibold" stroke="var(--surface)" stroke-width="4" paint-order="stroke">∂ℒ/∂w = {f(bw.gW[1]![0]![j]!)}</text>
      {/if}
    {/each}
    <line x1={NO[0] + R} y1={NO[1]} x2={NL[0] - 52} y2={NL[1]} stroke="var(--text-muted)" stroke-width="1.3" />
    <!-- input nodes -->
    {#each NX as p, k (k)}
      <circle cx={p[0]} cy={p[1]} r={30} fill="var(--surface)" stroke="var(--c-data)" stroke-width="1.6" />
      <text x={p[0]} y={p[1]} dy="0.35em" text-anchor="middle" class="fill-[var(--text)] text-[13px]">x{k ? '₂' : '₁'} = {f(x[k]!)}</text>
    {/each}
    <!-- hidden nodes -->
    {#each NH as p, j (j)}
      <circle cx={p[0]} cy={p[1]} r={R} fill="var(--surface)" stroke={s >= 1 + j ? 'var(--c-est)' : 'var(--text-muted)'} stroke-width="1.8" stroke-dasharray={s >= 1 + j && fw.alpha[0]![j]! <= 0 && hiddenAct === 'relu' ? '5 3' : undefined} />
      <text x={p[0]} y={p[1] - R - 22} text-anchor="middle" class="fill-[var(--text)] text-[13px] font-semibold">hidden {j + 1} ({name(hiddenAct)})</text>
      <text x={p[0]} y={p[1] - R - 7} text-anchor="middle" class="fill-[var(--text-muted)] text-[12px]">b = {f(model.b[0]![j]!)}</text>
      {#if s >= 1 + j}
        <text x={p[0]} y={p[1] - 7} text-anchor="middle" class="fill-[var(--c-est-ink)] text-[12px]">α = {f(fw.alpha[0]![j]!)}</text>
        <text x={p[0]} y={p[1] + 12} text-anchor="middle" class="fill-[var(--c-est-ink)] text-[12px] font-semibold">z = {f(fw.z[1]![j]!)}</text>
      {/if}
      {#if s >= 6 + j}
        <text x={p[0]} y={p[1] + R + 17} text-anchor="middle" class="fill-[var(--c-lik-ink)] text-[13px] font-semibold" stroke="var(--surface)" stroke-width="4" paint-order="stroke">δ = {f(bw.delta[0]![j]!)}</text>
      {/if}
    {/each}
    <!-- output node -->
    <circle cx={NO[0]} cy={NO[1]} r={R} fill="var(--surface)" stroke={s >= 3 ? 'var(--c-est)' : 'var(--text-muted)'} stroke-width="1.8" />
    <text x={NO[0]} y={NO[1] - R - 22} text-anchor="middle" class="fill-[var(--text)] text-[13px] font-semibold">output (identity)</text>
    <text x={NO[0]} y={NO[1] - R - 7} text-anchor="middle" class="fill-[var(--text-muted)] text-[12px]">b = {f(model.b[1]![0]!)}</text>
    {#if s >= 3}
      <text x={NO[0]} y={NO[1] - 7} text-anchor="middle" class="fill-[var(--c-est-ink)] text-[12px]">α = {f(fw.alpha[1]![0]!)}</text>
      <text x={NO[0]} y={NO[1] + 12} text-anchor="middle" class="fill-[var(--c-est-ink)] text-[12px] font-semibold">z = {f(out)}</text>
    {/if}
    {#if s >= 5}
      <text x={NO[0]} y={NO[1] + R + 17} text-anchor="middle" class="fill-[var(--c-lik-ink)] text-[13px] font-semibold" stroke="var(--surface)" stroke-width="4" paint-order="stroke">δ = {f(bw.delta[1]![0]!)}</text>
    {/if}
    <!-- loss node -->
    <rect x={NL[0] - 52} y={NL[1] - 26} width="104" height="52" rx="8" fill="var(--surface)" stroke={s >= 4 ? 'var(--c-lik)' : 'var(--text-muted)'} stroke-width="1.8" />
    <text x={NL[0]} y={NL[1] - 40} text-anchor="middle" class="fill-[var(--c-truth-ink)] text-[12px] font-semibold">target y = {f(y)}</text>
    <text x={NL[0]} y={NL[1]} dy="0.35em" text-anchor="middle" class="fill-[var(--c-lik-ink)] text-[13px] font-semibold">{s >= 4 ? `ℒ = ${f(loss)}` : 'loss ℒ'}</text>
  </svg>
  <p class="min-h-[3.2em] text-sm" aria-live="polite">{msg}</p>
  {#if train}
    <div class="mx-auto max-w-xl">
      <Plot x={[0, Math.max(10, history.length - 1)]} y={[1e-12, 1]} yLog yTickValues={[1e-12, 1e-9, 1e-6, 1e-3, 1]} width={520} height={200} xLabel="gradient steps" yLabel="loss" label="Loss of the training example after each gradient step, on a log scale">
        <Line points={history.map((v, k) => [k, Math.max(v, 1e-12)] as [number, number])} concept="lik" width={2.2} />
        <Dots points={history.map((v, k) => [k, Math.max(v, 1e-12)] as [number, number])} concept="lik" r={3.5} />
      </Plot>
    </div>
  {/if}
  {#snippet controls()}
    <button type="button" onclick={() => (s = Math.max(0, s - 1))} disabled={s <= 0} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Back</button>
    <button type="button" onclick={() => (s = Math.min(LAST, s + 1))} disabled={s >= LAST} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">{s < 4 ? 'Next (forward)' : 'Next (backward)'}</button>
    <button type="button" onclick={() => (s = LAST)} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Show all</button>
    <button type="button" onclick={() => gradStep(1)} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Gradient step θ ← θ − η∇ℒ</button>
    {#if train}<button type="button" onclick={() => gradStep(10)} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">10 steps</button>{/if}
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2">
      <Slider label="learning rate η" bind:value={eta} min={0.01} max={0.5} step={0.01} format={(v) => v.toFixed(2)} />
      <Segmented label="Hidden activation" bind:value={() => hiddenAct, (v) => { hiddenAct = v; restart(); }} options={[{ value: 'relu', label: 'ReLU' }, { value: 'sigmoid', label: 'sigmoid' }, { value: 'tanh', label: 'tanh' }]} />
    </div>
    <details class="w-full text-sm">
      <summary class="cursor-pointer">Edit the numbers</summary>
      <div class="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {#each fields as fd (fd.label)}
          <label class="flex flex-col gap-0.5"
            >{fd.label}
            <input type="number" step="0.1" value={fd.get()} oninput={(e) => { const v = Number(e.currentTarget.value); if (Number.isFinite(v)) { fd.set(v); restart(); } }} class="w-full rounded border border-border bg-surface px-1.5 py-0.5" />
          </label>
        {/each}
      </div>
    </details>
  {/snippet}
  {#snippet caption()}
    {#if train}
      After {steps} step{steps === 1 ? '' : 's'}: loss <span class="font-mono">{f(loss)}</span> (started at {f(history[0]!)}). Each step runs the
      forward pass, the backward pass and θ ← θ − η∇ℒ.
    {:else}
      Multiplications for this network: forward {small.forward}, backward {small.backward} (outer products δz<sup>T</sup> plus W<sup>T</sup>δ),
      finite differences {nParams([2, 2, 1])} parameters × {small.forward} = {small.finiteDiff}. For a 784–100–10 network: forward {n(big.forward)},
      backward {n(big.backward)}, finite differences ≈ {(big.finiteDiff / 1e9).toFixed(1)} · 10⁹.
    {/if}
  {/snippet}
</Widget>
