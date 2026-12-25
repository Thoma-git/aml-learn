<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { jamesStein, steinMSE } from '../../../lib/math/estimation';
  import { rng } from '../../../lib/math/rng';

  /**
   * M2.9 key widget: one observation y ~ N(θ₀, I) in ℝ^d. Mean squared error of the MLE y (always d)
   * and of James–Stein (1 − (d − 2)/‖y‖²) y, as a function of ‖θ₀‖. Right: the first two coordinates
   * of 40 draws and where James–Stein moves them.
   */
  const RS = Array.from({ length: 33 }, (_, i) => i * 0.25);
  let d = $state(5);
  let r = $state(2);

  const curve = $derived(RS.map((rv) => steinMSE(d, rv, 1500, 7).js));
  const jsAt = (rv: number) => {
    const i = Math.min(RS.length - 2, Math.floor(rv / 0.25));
    const t = (rv - RS[i]!) / 0.25;
    return curve[i]! * (1 - t) + curve[i + 1]! * t;
  };
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 350), easing: cubicOut };
  const curveT = Tween.of(() => curve, motion);
  const dT = Tween.of(() => d, motion);

  const draws = $derived.by(() => {
    const g = rng(12);
    return Array.from({ length: 40 }, () => {
      const y = Array.from({ length: d }, (_, j) => (j === 0 ? r : 0) + g.normal());
      const s = jamesStein(y);
      return { y: [y[0]!, y[1]!] as [number, number], s: [s[0]!, s[1]!] as [number, number] };
    });
  });
  const gain = $derived(1 - jsAt(r) / d);
</script>

<Widget name="stein-paradox" state={{ d, r }}
  title="Stein's paradox: shrinking towards 0 beats the MLE in three or more dimensions"
  onreset={() => {
    d = 5;
    r = 2;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">mean squared error E‖θ̂ − θ₀‖² in d = {d} dimensions</p>
      <Plot x={[0, 8]} y={[0, 13]} width={560} height={330} xLabel="distance of the truth from 0, ‖θ₀‖" yLabel="MSE" label="Mean squared error of the maximum likelihood estimate and of James–Stein as a function of the norm of the true mean">
        <Line points={[[0, dT.current], [8, dT.current]]} concept="est" width={2.5} label="MLE y: d" labelDx={-70} labelDy={-11} />
        <Line points={RS.map((rv, i) => [rv, curveT.current[i]!] as [number, number])} concept="est" width={2.5} dash="7 4" label="James–Stein" labelDx={-80} labelDy={14} />
        <Line points={[[r, 0], [r, 13]]} concept="truth" width={1} dash="2 3" />
        <Handle bind:x={r} y={jsAt(r)} axis="x" concept="truth" label="distance of the true mean from 0" valuetext={`‖θ₀‖ = ${r.toFixed(2)}`} step={[0.05, 1]} bounds={{ x: [0, 8] }} />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">first two coordinates of 40 draws</p>
      <Plot x={[-3, 8]} y={[-5.5, 5.5]} width={360} height={340} xLabel="coordinate 1" yLabel="coordinate 2" label="Draws of y and their James–Stein shrinkage towards the origin">
        {#each draws as p, k (k)}
          <Line points={[p.y, p.s]} concept="muted" width={1} opacity={0.6} />
        {/each}
        <Dots points={draws.map((p) => p.y)} concept="data" r={2.8} hollow />
        <Dots points={draws.map((p) => p.s)} concept="est" r={2.8} />
        <Dots points={[[r, 0]]} concept="truth" r={6} />
        <Line points={[[r, 0]]} concept="truth" label="θ₀" labelDx={8} labelDy={-10} />
        <Line points={[[0, 0]]} concept="muted" label="0" labelDx={-14} labelDy={-10} />
        <Dots points={[[0, 0]]} concept="muted" r={2.5} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Slider label="dimension d" bind:value={d} min={2} max={12} step={1} format={(v) => v.toFixed(0)} />
    <Slider label="‖θ₀‖" bind:value={r} min={0} max={8} step={0.05} format={(v) => v.toFixed(2)} concept="truth" />
  {/snippet}
  {#snippet caption()}
    At ‖θ₀‖ = {r.toFixed(2)}: MLE {d.toFixed(0)}, James–Stein <span class="font-mono">{jsAt(r).toFixed(2)}</span>
    {#if d === 2}– identical, since (d − 2) = 0: in two dimensions there is nothing to gain.{:else}(an improvement of {(100 * gain).toFixed(0)} %). The dashed curve
      stays below d everywhere; the gain is largest near 0, where James–Stein's error drops to 2 whatever d is.{/if}
    Right: hollow dots are draws y, filled dots their James–Stein estimates; each is pulled towards 0 by the factor 1 − (d − 2)/‖y‖². (Monte Carlo, 1500 draws per point.)
  {/snippet}
</Widget>
