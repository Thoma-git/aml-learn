<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { logisticFit, logisticLoss, sigmoid } from '../../../lib/math/estimation';
  import { rng } from '../../../lib/math/rng';

  /**
   * M2.10: 1-D logistic regression P(y = 1 | x) = σ(wx + b).
   * Overlapping classes: Newton's method (IRLS) step by step to the unique minimiser.
   * Separable classes: along the ray t·w̄ the loss falls to 0 as t → ∞; an L2 penalty gives a finite optimum.
   */
  const g = rng(14);
  const overlap = (() => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < 16; i++) {
      xs.push(-0.8 + g.normal());
      ys.push(0);
      xs.push(0.8 + g.normal());
      ys.push(1);
    }
    return { xs, ys };
  })();
  const separable = (() => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < 12; i++) {
      xs.push(-0.35 - 2.2 * g.uniform());
      ys.push(0);
      xs.push(0.35 + 2.2 * g.uniform());
      ys.push(1);
    }
    return { xs, ys };
  })();

  let mode = $state<'overlap' | 'sep'>('overlap');
  let iter = $state(0);
  let t = $state(1);
  let lambda = $state<0 | 0.5>(0);

  const ITERS = Array.from({ length: 8 }, (_, k) => logisticFit(overlap.xs, overlap.ys, 0, k));
  const lossOverlap = ITERS.map((f) => logisticLoss(overlap.xs, overlap.ys, f.w, f.b));
  const W_BAR = 1.5;
  const TS = Array.from({ length: 81 }, (_, k) => 10 ** (-1 + (k / 80) * 3));
  const lossRay = (tv: number, lam: number) => logisticLoss(separable.xs, separable.ys, tv * W_BAR, 0) + (lam / 2) * (tv * W_BAR) ** 2;
  const tBest = $derived(lambda ? TS.reduce((a, c) => (lossRay(c, lambda) < lossRay(a, lambda) ? c : a)) : Infinity);

  const data = $derived(mode === 'overlap' ? overlap : separable);
  const wb = $derived(mode === 'overlap' ? { w: ITERS[iter]!.w, b: ITERS[iter]!.b } : { w: t * W_BAR, b: 0 });
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 400), easing: cubicOut };
  const wbT = Tween.of(() => wb, motion);
  const loss = $derived(mode === 'overlap' ? lossOverlap[iter]! : lossRay(t, lambda));
  const grad = $derived(data.xs.reduce((s, x, i) => s + (sigmoid(wb.w * x + wb.b) - data.ys[i]!) * x, 0) + (mode === 'sep' ? lambda * wb.w : 0));
  const extreme = $derived(Math.max(...data.xs.map((x) => Math.max(sigmoid(wb.w * x + wb.b), 1 - sigmoid(wb.w * x + wb.b)))));
</script>

<Widget
  title="Logistic regression: fitted by iteration, broken by separable data"
  onreset={() => {
    iter = 0;
    t = 1;
    lambda = 0;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">P(y = 1 | x) = σ(wx + b) with w = {wb.w.toFixed(2)}, b = {wb.b.toFixed(2)}</p>
      <Plot x={[-3, 3]} y={[-0.08, 1.08]} width={560} height={300} xLabel="x" yLabel="P(y = 1 | x)" yTicks={2} label="Data with labels 0 and 1 and the fitted sigmoid">
        <Line fn={(x) => sigmoid(wbT.current.w * x + wbT.current.b)} samples={300} concept="est" width={2.8} label="σ(wx + b)" labelDx={-70} labelDy={22} />
        <Dots points={data.xs.filter((_, i) => !data.ys[i]).map((x) => [x, 0] as [number, number])} concept="data" r={4} hollow />
        <Dots points={data.xs.filter((_, i) => data.ys[i]).map((x) => [x, 1] as [number, number])} concept="data" r={4} />
      </Plot>
    </div>
    <div>
      {#if mode === 'overlap'}
        <p class="mb-1 text-center text-sm">loss L after each Newton step</p>
        <Plot x={[-0.3, 7.3]} y={[14, 23]} width={420} height={330} xLabel="Newton step" yLabel="L" label="Cross-entropy loss after each Newton step">
          <Line points={lossOverlap.slice(0, iter + 1).map((l, k) => [k, l] as [number, number])} concept="lik" width={2} />
          <Dots points={lossOverlap.slice(0, iter + 1).map((l, k) => [k, l] as [number, number])} concept="lik" r={4} />
        </Plot>
      {:else}
        <p class="mb-1 text-center text-sm">loss along the ray w = t·w̄</p>
        <Plot x={[0.1, 100]} y={[0, 20]} xLog xTickValues={[0.1, 1, 10, 100]} width={420} height={330} xLabel="scale t" yLabel="loss" label="Loss along a ray of separating weights, with and without the penalty">
          <Line points={TS.map((tv) => [tv, lossRay(tv, 0)] as [number, number])} concept="lik" width={2} label="L" labelDx={-16} labelDy={-10} />
          {#if lambda}
            <Line points={TS.map((tv) => [tv, lossRay(tv, lambda)] as [number, number])} concept="prior" width={2} dash="6 4" />
            <Line points={[[5.5, 17]]} concept="prior" label="L + (λ/2)‖w‖²" labelDx={-128} />
            <Dots points={[[tBest, lossRay(tBest, lambda)]]} concept="prior" r={5} />
          {/if}
          <Dots points={[[t, lossRay(t, lambda)]]} concept="est" r={5} hollow />
        </Plot>
      {/if}
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Data" bind:value={mode} options={[{ value: 'overlap', label: 'overlapping classes' }, { value: 'sep', label: 'separable classes' }]} />
    {#if mode === 'overlap'}
      <button type="button" onclick={() => (iter = Math.min(iter + 1, ITERS.length - 1))} disabled={iter === ITERS.length - 1} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Newton step</button>
      <button type="button" onclick={() => (iter = 0)} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Start again from w = 0</button>
    {:else}
      <Slider label="scale t" bind:value={t} min={0.1} max={100} log concept="est" />
      <Segmented label="Penalty" bind:value={lambda} options={[{ value: 0, label: 'λ = 0' }, { value: 0.5, label: 'λ = 0.5' }]} />
    {/if}
  {/snippet}
  {#snippet caption()}
    Loss L = <span class="font-mono">{loss.toFixed(3)}</span>, gradient ∂L/∂w = <span class="font-mono">{grad.toFixed(3)}</span>, most confident prediction
    <span class="font-mono">{extreme.toFixed(4)}</span>.
    {#if mode === 'overlap'}
      {iter === 0
        ? 'Start at w = b = 0: every prediction is ½. Each Newton step solves a weighted least-squares problem.'
        : iter < 4
          ? 'The loss drops fast; the weights change with every step because the weights R of the least-squares problem do.'
          : 'Converged: the gradient is zero, and by convexity this is the global minimum – but no formula gave it to us.'}
    {:else if lambda}
      With the penalty the loss has a minimum at t ≈ {tBest.toFixed(1)}: large weights cost more than they gain. The prior w ~ N(0, λ⁻¹) makes the MAP estimate finite.
    {:else}
      Every w = t·w̄ separates the classes. Increase t: the loss keeps falling towards 0 and the curve becomes a step – the predictions snap to 0 and 1. There is no
      minimiser; gradient descent would walk off to infinity.
    {/if}
    Hollow dots: label 0; filled dots: label 1.
  {/snippet}
</Widget>
