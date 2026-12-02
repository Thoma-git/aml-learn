<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Area from '../../plot/Area.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { FUNCS } from '../../../lib/data/m0';
  import { chordGap, deriv, deriv2, tangentGap } from '../../../lib/math/foundations';

  /**
   * M0.5 (E7.1): convexity seen three ways on one function – chords on or above the graph, tangents on or below it,
   * and a non-negative second derivative. Drag the chord's two ends and the tangent point; where a condition fails,
   * the offending region is shaded.
   */
  let fid = $state('sq');
  const F = $derived(FUNCS.find((g) => g.id === fid)!);
  let a = $state(-1.52);
  let b = $state(1.2);
  let x0 = $state(0.2);
  const setDefaults = () => {
    const [lo, hi] = F.dom;
    a = lo + 0.12 * (hi - lo);
    b = lo + 0.8 * (hi - lo);
    x0 = lo + 0.55 * (hi - lo);
  };
  const clampX = (v: number) => Math.min(F.dom[1], Math.max(F.dom[0], v));
  const XS = $derived(Array.from({ length: 241 }, (_, k) => F.dom[0] + ((F.dom[1] - F.dom[0]) * k) / 240));
  const lo = $derived(Math.min(a, b));
  const hi = $derived(Math.max(a, b));
  const chord = (x: number) => F.f(a) + ((F.f(b) - F.f(a)) * (x - a)) / (b - a || 1e-9);
  const slope = $derived(deriv(F.f, x0));
  const tangent = (x: number) => F.f(x0) + slope * (x - x0);
  const cGap = $derived(Math.abs(b - a) > 1e-6 ? chordGap(F.f, a, b) : 0);
  const tGap = $derived(tangentGap(F.f, x0, F.dom[0], F.dom[1]));
  const f2 = $derived(XS.map((x) => [x, deriv2(F.f, x)] as [number, number]));
  const f2min = $derived(Math.min(...f2.map((p) => p[1])));
  const f2range = $derived<[number, number]>([Math.min(-0.5, f2min * 1.1), Math.max(1, Math.min(12, Math.max(...f2.map((p) => p[1])) * 1.1))]);
  const between = $derived(XS.filter((x) => x >= lo && x <= hi));
  const fmt = (v: number) => (Math.abs(v) < 0.0005 ? '0' : v.toFixed(3).replace('-', '−'));
</script>

<Widget
  title="Convex: chords above, tangents below, curvature never negative"
  onreset={() => {
    fid = 'sq';
    setDefaults();
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">f(x) = {F.label} with a chord and a tangent (drag the three handles)</p>
      <Plot x={F.dom} y={F.y} width={540} height={330} xLabel="x" yLabel="f(x)" label="The function with a chord between two draggable points and a tangent at a third">
        <Area xs={between} lower={between.map((x) => Math.min(F.f(x), chord(x)))} upper={between.map((x) => Math.max(F.f(x), chord(x)))} concept={cGap > 1e-6 ? 'post' : 'est'} opacity={0.18} />
        <Line points={XS.map((x) => [x, F.f(x)] as [number, number])} concept="data" width={2.6} />
        <Line points={[[a, F.f(a)], [b, F.f(b)]]} concept="est" width={2.2} />
        <Line points={[[(a + b) / 2, chord((a + b) / 2)]]} concept="est" label="chord" labelDx={6} labelDy={-8} />
        <Line points={XS.map((x) => [x, tangent(x)] as [number, number])} concept="muted" width={1.8} dash="6 4" />
        <Line points={[[x0, F.f(x0)]]} concept="muted" label="tangent" labelDx={10} labelDy={16} />
        <Handle x={a} y={F.f(a)} axis="x" concept="est" label="chord, left end" valuetext={`chord end at x = ${a.toFixed(2)}`} bounds={{ x: F.dom }} step={[0.02, 0]} onchange={(v) => (a = clampX(v))} />
        <Handle x={b} y={F.f(b)} axis="x" concept="est" label="chord, right end" valuetext={`chord end at x = ${b.toFixed(2)}`} bounds={{ x: F.dom }} step={[0.02, 0]} onchange={(v) => (b = clampX(v))} />
        <Handle x={x0} y={F.f(x0)} axis="x" concept="muted" shape="square" label="tangent point" valuetext={`tangent at x = ${x0.toFixed(2)}`} bounds={{ x: F.dom }} step={[0.02, 0]} onchange={(v) => (x0 = clampX(v))} />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">second derivative f″(x)</p>
      <Plot x={F.dom} y={f2range} width={360} height={330} xLabel="x" yLabel="f″(x)" label="Second derivative of the function, with the regions where it is negative shaded">
        <Line points={[[F.dom[0], 0], [F.dom[1], 0]]} concept="muted" width={0.8} />
        <Area xs={XS} lower={f2.map((p) => Math.min(0, p[1]))} upper={XS.map(() => 0)} concept="post" opacity={0.3} />
        <Line points={f2} concept="data" width={2.2} />
        <Dots points={[[x0, deriv2(F.f, x0)]]} concept="muted" r={4.5} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Function" bind:value={() => fid, (v) => { fid = v; setDefaults(); }} options={FUNCS.map((g) => ({ value: g.id, label: g.label }))} />
  {/snippet}
  {#snippet caption()}
    {#if cGap > 1e-6}<strong>The graph rises above the chord</strong> by up to {fmt(cGap)} (shaded).{:else}The chord lies on or above the graph between its ends.{/if}
    {#if tGap > 1e-6}<strong>The tangent rises above the graph</strong> by up to {fmt(tGap)} somewhere.{:else}The tangent at x = {x0.toFixed(2)} lies on or below the whole graph.{/if}
    {#if f2min < -1e-6}f″ dips to {fmt(f2min)} (shaded): not convex.{:else}f″ ≥ 0 everywhere on the domain: convex.{/if}
    {F.convex ? 'Every chord and every tangent passes the test.' : 'Look for the chord or tangent that fails.'}
  {/snippet}
</Widget>
