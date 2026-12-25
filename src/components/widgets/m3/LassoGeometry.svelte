<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut, linear } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Region from '../../plot/Region.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { CONTOUR as A } from '../../../lib/data/m3-figures';
  import { ellipsePoints, lqBall, minOnL1Ball, minOnL2Ball, quad, type P2 } from '../../../lib/math/geometry2d';

  /**
   * M3.7 key animation: the least-squares contours grow around the unconstrained solution until they
   * touch the constraint set. The disc is touched at a generic point; the diamond usually at a corner,
   * where one coefficient is exactly zero.
   */
  const B0: P2 = [2.1, 1.1];
  let b1 = $state(B0[0]);
  let b2 = $state(B0[1]);
  let t = $state(1.2);

  const c = $derived<P2>([b1, b2]);
  const ridge = $derived(minOnL2Ball(A, c, t));
  const lasso = $derived(minOnL1Ball(A, c, t));
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 300), easing: cubicOut };
  const ridgeT = Tween.of(() => ridge, motion);
  const lassoT = Tween.of(() => lasso, motion);

  // "grow" animation: 0 → 1 times the touching level
  const grow = new Tween(1, { duration: 1400, easing: linear });
  async function play() {
    if (prefersReducedMotion.current) return;
    await grow.set(0, { duration: 0 });
    await grow.set(1);
  }
  const zeroTol = 1e-6;
  const fmt = (v: number) => (Math.abs(v) < zeroTol ? '0' : v.toFixed(2));
  const panels = $derived([
    { name: 'Ridge: ‖β‖₂ ≤ s', region: lqBall(2, t), sol: ridgeT.current, exact: ridge, kind: 'ridge' },
    { name: 'LASSO: ‖β‖₁ ≤ s', region: lqBall(1, t), sol: lassoT.current, exact: lasso, kind: 'LASSO' },
  ]);
</script>

<Widget name="lasso-geometry" state={{ b1, b2, t }}
  title="Why LASSO gives zeros: contours meet a disc or a diamond"
  onreset={() => {
    b1 = B0[0];
    b2 = B0[1];
    t = 1.2;
  }}
>
  <div class="grid gap-4 sm:grid-cols-2">
    {#each panels as p (p.kind)}
      {@const level = quad(A, p.exact, c)}
      <div>
        <p class="mb-1 text-center text-sm font-medium">{p.name}</p>
        <Plot
          x={[-3, 3]}
          y={[-3, 3]}
          width={360}
          height={360}
          margin={{ top: 10, right: 10, bottom: 10, left: 10 }}
          bare
          label={`${p.kind} solution: least-squares contours touching the constraint set`}
        >
          <Line points={[[-3, 0], [3, 0]]} concept="muted" width={1} />
          <Line points={[[0, -3], [0, 3]]} concept="muted" width={1} />
          <Region points={p.region} concept="constraint" />
          {#each [0.35, 0.7] as f (f)}
            <Region points={ellipsePoints(A, c, Math.max(level * f, 1e-6))} concept="muted" fill={false} strokeWidth={1} dash="3 3" />
          {/each}
          <Region points={ellipsePoints(A, c, Math.max(level * grow.current, 1e-6))} concept="est" fill={false} strokeWidth={2} />
          {#if grow.current > 0.999}
            <Dots points={[p.sol]} concept="est" r={6} />
          {/if}
          <Handle
            bind:x={b1}
            bind:y={b2}
            concept="muted"
            label="least-squares solution β̂ (unconstrained)"
            valuetext={`least-squares solution at ${b1.toFixed(2)}, ${b2.toFixed(2)}`}
            bounds={{ x: [-2.8, 2.8], y: [-2.8, 2.8] }}
          />
        </Plot>
        <p class="mt-1 text-center font-mono text-xs">
          β̂<sub>{p.kind}</sub> = ({fmt(p.exact[0])}, {fmt(p.exact[1])})
          {#if p.kind === 'LASSO' && (Math.abs(p.exact[0]) < zeroTol || Math.abs(p.exact[1]) < zeroTol) && Math.abs(c[0]) + Math.abs(c[1]) > t}
            <span class="ml-1 font-sans font-semibold text-c-est">– one coefficient is exactly zero</span>
          {/if}
        </p>
      </div>
    {/each}
  </div>
  {#snippet controls()}
    <Slider label="budget s" bind:value={t} min={0.2} max={3} step={0.01} concept="constraint" />
    <button type="button" onclick={play} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Grow the contour</button>
  {/snippet}
  {#snippet caption()}
    The hollow handle is the unconstrained least-squares solution β̂; the dashed rings are contours of the squared error around it. The regularised solution is
    the first point where a growing contour touches the constraint set. Drag β̂ around: on the diamond the contact point keeps landing on a corner, where a
    coefficient is exactly 0 – variable selection. On the disc it slides smoothly and never hits an axis exactly.
  {/snippet}
</Widget>
