<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { approxTarget } from '../../../lib/data/m4';
  import { chebFit } from '../../../lib/math/gp';

  /** M4.1: least-squares polynomials of growing degree approach a continuous target on [−1, 1]. */
  const DEGREES = [1, 3, 7, 15, 31];
  const XS = Array.from({ length: 401 }, (_, i) => -1 + i / 200);
  const YS = XS.map(approxTarget);
  const fits = DEGREES.map((d) => {
    const f = chebFit(XS, YS, d);
    return { d, f, err: Math.max(...XS.map((x, i) => Math.abs(f(x) - YS[i]!))) };
  });
  let deg = $state(7);
  const cur = $derived(fits.find((f) => f.d === deg)!);
</script>

<Widget title="Polynomials of growing degree approach any continuous function" onreset={() => (deg = 7)}>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <Plot x={[-1, 1]} y={[-0.4, 1.6]} width={560} height={300} xLabel="x" label="Target function and its least-squares polynomial approximation">
      <Line fn={approxTarget} samples={400} concept="truth" width={3} />
      <Line points={[[-0.95, 1.45]]} concept="truth" label="f*(x) = |x| + 0.35 sin 5x" />
      <Line fn={cur.f} samples={400} concept="est" width={2.2} dash="7 4" />
      <Line points={[[0.25, -0.25]]} concept="est" label={`degree ${cur.d}`} />
    </Plot>
    <div>
      <p class="mb-1 text-center text-sm">largest error max |f(x) − f*(x)|</p>
      <Plot x={[1, 31]} y={[0.002, 1]} xLog yLog xTickValues={[1, 3, 7, 15, 31]} yTickValues={[0.01, 0.1, 1]} width={400} height={300} xLabel="degree" label="Largest error against the polynomial degree, on logarithmic axes">
        <Line points={fits.map((f) => [f.d, f.err] as [number, number])} concept="est" width={1.5} />
        <Dots points={fits.map((f) => [f.d, f.err] as [number, number])} concept="est" r={4} hollow />
        <Dots points={[[cur.d, cur.err]]} concept="est" r={6} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Degree" bind:value={deg} options={fits.map((f) => ({ value: f.d, label: `degree ${f.d}` }))} />
  {/snippet}
  {#snippet caption()}
    Degree {cur.d}: largest error <span class="font-mono">{cur.err.toFixed(3)}</span> on [−1, 1]. Each step up in degree lowers the error, and by the
    Weierstrass theorem it can be pushed below any δ > 0 – although the kink at 0 makes the last digits slow to come. A straight line (degree 1) is stuck far
    from the target.
  {/snippet}
</Widget>
