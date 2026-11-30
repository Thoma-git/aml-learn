<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { emStep, mean, mixLogLik, normalPdf, responsibilities, variance, type Mix2 } from '../../../lib/math/estimation';
  import { rng } from '../../../lib/math/rng';

  /**
   * M2.11: a two-component Gaussian mixture in 1-D. EM mode: alternate E-steps (responsibilities γᵢ₁, shown as
   * the height of each point in the lower strip) and M-steps (weighted means, widths, weight), with the
   * log-likelihood trace. Collapse mode: component 1 sits on one data point and its width shrinks; ℓ grows
   * without bound unless the width is floored.
   */
  const g = rng(29);
  const XS = [...Array.from({ length: 24 }, () => -1.6 + 0.5 * g.normal()), ...Array.from({ length: 36 }, () => 1.2 + 0.9 * g.normal())];
  // start A reaches the best fit found (ℓ ≈ −94.4); start B gets stuck in a worse local maximum (ℓ ≈ −99.1)
  const INITS: Mix2[] = [
    { pi: 0.5, mu1: -0.5, s1: 0.6, mu2: 2.8, s2: 1 },
    { pi: 0.5, mu1: 2.5, s1: 1.2, mu2: 3.5, s2: 0.6 },
  ];
  let start = $state(0);

  let mode = $state<'em' | 'collapse'>('em');
  let p = $state<Mix2>({ ...INITS[0]! });
  let gamma = $state<number[]>(XS.map(() => 0.5));
  let next = $state<'E' | 'M'>('E');
  let trace = $state<number[]>([mixLogLik(XS, INITS[0]!)]);

  function step() {
    if (next === 'E') {
      gamma = responsibilities(XS, p);
      next = 'M';
    } else {
      p = emStep(XS, p);
      trace = [...trace, mixLogLik(XS, p)];
      next = 'E';
    }
  }
  function run() {
    for (let k = 0; k < 30; k++) {
      gamma = responsibilities(XS, p);
      p = emStep(XS, p);
      trace = [...trace, mixLogLik(XS, p)];
    }
    gamma = responsibilities(XS, p);
    next = 'M';
  }
  function restart(k = start) {
    start = k;
    p = { ...INITS[k]! };
    gamma = XS.map(() => 0.5);
    next = 'E';
    trace = [mixLogLik(XS, INITS[k]!)];
  }

  // collapse mode: component 1 pinned on x₁, component 2 covers all data
  const X1 = XS[0]!;
  const ALL_MU = mean(XS);
  const ALL_S = Math.sqrt(variance(XS));
  let logS1 = $state(-0.3);
  let floorOn = $state(false);
  const FLOOR = 0.1;
  const s1 = $derived(floorOn ? Math.max(10 ** logS1, FLOOR) : 10 ** logS1);
  const pc = $derived<Mix2>({ pi: 0.3, mu1: X1, s1, mu2: ALL_MU, s2: ALL_S });
  const LS = Array.from({ length: 121 }, (_, k) => -24 + (k / 120) * 24);
  const llCurve = $derived(LS.map((l) => [10 ** l, mixLogLik(XS, { ...pc, s1: floorOn ? Math.max(10 ** l, FLOOR) : 10 ** l })] as [number, number]));

  const shown = $derived(mode === 'em' ? p : pc);
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 400), easing: cubicOut };
  const pT = Tween.of(() => shown, motion);
  const gT = Tween.of(() => gamma, motion);
  const comp1 = (x: number) => pT.current.pi * normalPdf(x, pT.current.mu1, pT.current.s1 ** 2);
  const comp2 = (x: number) => (1 - pT.current.pi) * normalPdf(x, pT.current.mu2, pT.current.s2 ** 2);
  const ll = $derived(mixLogLik(XS, shown));
  const llMin = $derived(Math.min(...trace) - 3);
  const llMax = $derived(Math.max(...trace) + 3);
</script>

<Widget
  title="A Gaussian mixture: EM steps, and a likelihood without a maximum"
  onreset={() => {
    restart(0);
    mode = 'em';
    logS1 = -0.3;
    floorOn = false;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <Plot x={[-4, 4.5]} y={[0, 0.75]} width={560} height={240} xLabel="x" yLabel="density" yTicks={3} label="Data, the two weighted components and the mixture density">
        <Line fn={comp1} samples={500} concept="muted" width={1.6} />
        {#if mode === 'collapse'}
          <!-- the spike is narrower than the sampling grid: draw its peak explicitly -->
          <Line points={[[X1, 0], [X1, Math.min(comp1(X1), 0.75)]]} concept="muted" width={1.6} />
        {/if}
        <Line points={[[pT.current.mu1, Math.min(comp1(pT.current.mu1), 0.7)]]} concept="muted" label={mode === 'collapse' && s1 < 0.2 ? 'component 1 → ∞' : 'component 1'} labelDx={-40} labelDy={-12} />
        <Line fn={comp2} samples={300} concept="muted" width={1.6} dash="6 4" />
        <Line points={[[pT.current.mu2 + 0.4, comp2(pT.current.mu2) + 0.02]]} concept="muted" label="component 2" labelDx={10} labelDy={-6} />
        <Line fn={(x) => comp1(x) + comp2(x)} samples={500} concept="est" width={2.6} />
        <Dots points={XS.map((x) => [x, 0.02] as [number, number])} concept="data" r={3} hollow />
      </Plot>
      {#if mode === 'em'}
        <Plot x={[-4, 4.5]} y={[0, 1]} width={560} height={140} margin={{ top: 8, right: 18, bottom: 34, left: 48 }} xLabel="x" yLabel="γᵢ₁" yTicks={2} label="Responsibility of component 1 for each data point">
          <Dots points={XS.map((x, i) => [x, gT.current[i]!] as [number, number])} concept="data" r={3.2} />
        </Plot>
      {/if}
    </div>
    <div>
      {#if mode === 'em'}
        <p class="mb-1 text-center text-sm">log-likelihood ℓ(θ) after each M-step</p>
        <Plot x={[-0.3, Math.max(6, trace.length - 1) + 0.3]} y={[llMin, llMax]} width={420} height={380} xLabel="iteration" yLabel="ℓ" label="Log-likelihood after each EM iteration">
          <Line points={trace.map((l, k) => [k, l] as [number, number])} concept="lik" width={2} />
          <Dots points={trace.map((l, k) => [k, l] as [number, number])} concept="lik" r={3} />
        </Plot>
      {:else}
        <p class="mb-1 text-center text-sm">ℓ as component 1 shrinks onto x₁</p>
        <Plot x={[1e-24, 1]} y={[-130, -70]} xLog xTickValues={[1e-24, 1e-16, 1e-8, 1]} width={420} height={380} xLabel="width σ₁" yLabel="ℓ" label="Log-likelihood as a function of the width of the collapsing component">
          <Line points={llCurve} concept="lik" width={2} />
          <Dots points={[[10 ** logS1, ll]]} concept="lik" r={5} />
          {#if floorOn}
            <Line points={[[FLOOR, -130], [FLOOR, -70]]} concept="constraint" width={1.5} dash="4 3" label="floor" labelDx={4} labelDy={10} />
          {/if}
        </Plot>
      {/if}
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Mode" bind:value={mode} options={[{ value: 'em', label: 'EM' }, { value: 'collapse', label: 'collapse' }]} />
    {#if mode === 'em'}
      <button type="button" onclick={step} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">{next === 'E' ? 'E-step: responsibilities' : 'M-step: refit components'}</button>
      <button type="button" onclick={run} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Run 30 iterations</button>
      <button type="button" onclick={() => restart(1 - start)} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Restart from start {start ? 'A' : 'B'}</button>
    {:else}
      <Slider label="log₁₀ σ₁" bind:value={logS1} min={-24} max={0} step={0.1} format={(v) => v.toFixed(2)} concept="est" />
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={floorOn} /> variance floor σ₁ ≥ {FLOOR}</label>
    {/if}
  {/snippet}
  {#snippet caption()}
    ℓ(θ) = <span class="font-mono">{ll.toFixed(2)}</span>.
    {#if mode === 'em'}
      π = {shown.pi.toFixed(2)}, μ₁ = {shown.mu1.toFixed(2)}, σ₁ = {shown.s1.toFixed(2)}, μ₂ = {shown.mu2.toFixed(2)}, σ₂ = {shown.s2.toFixed(2)}. The E-step moves each
      point in the lower strip to its responsibility γᵢ₁ – the posterior probability that component 1 produced it. The M-step refits each component to the points,
      weighted by those responsibilities. ℓ never decreases, but EM only finds a local maximum: start {start ? 'B ends lower than start A' : 'B ends in a worse one'}.
    {:else}
      Component 1 sits exactly on the data point x₁ = {X1.toFixed(2)}; component 2 covers the rest. As σ₁ → 0 the density at x₁ grows like 1/σ₁, so ℓ climbs
      without bound: no global maximum exists. {floorOn ? 'With the floor σ₁ ≥ 0.1 the climb stops.' : 'Switch on the variance floor to stop it.'}
    {/if}
  {/snippet}
</Widget>
