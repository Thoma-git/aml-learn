<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicInOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Region from '../../plot/Region.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { ellipsePoints, lqBall, quad, type P2, type Sym2 } from '../../../lib/math/geometry2d';

  /** M3.8: the ball Σ|βⱼ|^q ≤ t morphs from a rounded square (q = 4) to a star (q = 0.1). */
  const A: Sym2 = [
    [1.6, 0.6],
    [0.6, 1],
  ];
  const T = 1.2;
  let q = $state(1);
  let b1 = $state(2.1);
  let b2 = $state(1.1);
  const qT = Tween.of(() => q, { duration: () => (prefersReducedMotion.current ? 0 : 600), easing: cubicInOut });
  // the ball of radius t in the sense Σ|βⱼ|^q ≤ t^q, so that its corners stay at ±t on the axes
  const ball = $derived(lqBall(qT.current, T, 360));
  const c = $derived<P2>([b1, b2]);
  const inside = $derived(Math.abs(b1) ** q + Math.abs(b2) ** q <= T ** q);
  const contact = $derived.by<P2>(() => {
    if (inside) return c;
    let best: P2 = ball[0]!;
    let val = Infinity;
    for (const pt of lqBall(q, T, 1440)) {
      const v = quad(A, pt, c);
      if (v < val) {
        val = v;
        best = pt;
      }
    }
    return best;
  });
  const presets = [4, 2, 1, 0.5, 0.1];
</script>

<Widget
  title="Bridge penalties: how the allowed set changes with q"
  onreset={() => {
    q = 1;
    b1 = 2.1;
    b2 = 1.1;
  }}
>
  <div class="mx-auto max-w-md">
    <Plot x={[-3, 3]} y={[-3, 3]} width={400} height={400} margin={{ top: 10, right: 10, bottom: 10, left: 10 }} bare label={`Unit ball of the q = ${q.toPrecision(2)} penalty and the point where the squared-error contours first touch it`}>
      <Line points={[[-3, 0], [3, 0]]} concept="muted" width={1} />
      <Line points={[[0, -3], [0, 3]]} concept="muted" width={1} />
      <Region points={ball} concept="constraint" />
      {#if !inside}
        <Region points={ellipsePoints(A, c, quad(A, contact, c))} concept="est" fill={false} strokeWidth={1.6} />
      {/if}
      <Dots points={[contact]} concept="est" r={5.5} />
      <Handle bind:x={b1} bind:y={b2} concept="muted" label="least-squares solution" valuetext={`least-squares solution at ${b1.toFixed(2)}, ${b2.toFixed(2)}`} bounds={{ x: [-2.8, 2.8], y: [-2.8, 2.8] }} />
    </Plot>
  </div>
  {#snippet controls()}
    <Slider label="exponent q" bind:value={q} min={0.1} max={4} log concept="constraint" />
    <div class="flex gap-1" role="group" aria-label="Preset exponents">
      {#each presets as v (v)}
        <button type="button" onclick={() => (q = v)} class="rounded border border-border px-2 py-0.5 text-sm hover:border-link" aria-pressed={Math.abs(q - v) < 1e-9}>q = {v}</button>
      {/each}
    </div>
    <span class={`rounded-full px-2.5 py-0.5 text-sm font-medium ${q >= 1 ? 'bg-c-truth/15 text-c-truth' : 'bg-c-post/15 text-c-post'}`}>
      {q >= 1 ? 'convex' : 'not convex'}
    </span>
  {/snippet}
  {#snippet caption()}
    q = 2 is ridge (a disc), q = 1 is LASSO (a diamond); q &gt; 2 rounds the square, q &lt; 1 pinches the ball into a star whose corners on the axes are even
    sharper – the contact point (blue) lands on an axis even more readily, but the set is no longer convex, which makes the optimisation hard. Only q ≥ 1 gives
    a convex problem.
  {/snippet}
</Widget>
