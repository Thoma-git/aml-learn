<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Heatmap from '../../plot/Heatmap.svelte';
  import { kernelData, kernelTarget } from '../../../lib/data/m4';
  import { gram, kernelRidge, rbf } from '../../../lib/math/gp';

  /**
   * M4.4 key widget: the Gram matrix K of sorted 1-D inputs (a band: only nearby points are similar),
   * the kernel ridge fit k*ᵀ(K + λI)⁻¹y, and what the n × n route costs as n grows.
   */
  const D = kernelData(30);
  const GRID = Array.from({ length: 161 }, (_, i) => -3.2 + (6.4 * i) / 160);
  let ell = $state(0.6);
  let lambda = $state(0.1);
  let logn = $state(4);
  const k = $derived(rbf(ell));
  const K = $derived(gram(k, D.x));
  const fit = $derived(kernelRidge(k, D.x, D.y, lambda, GRID));
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 300), easing: cubicOut };
  const fitT = Tween.of(() => fit, motion);

  const n = $derived(Math.round(10 ** logn));
  const d = 10;
  const human = (v: number) => (v >= 1e15 ? `${(v / 1e15).toPrecision(2)}·10¹⁵` : v >= 1e12 ? `${(v / 1e12).toPrecision(2)}·10¹²` : v >= 1e9 ? `${(v / 1e9).toPrecision(2)}·10⁹` : v >= 1e6 ? `${(v / 1e6).toPrecision(2)}·10⁶` : v.toPrecision(2));
  const sig2 = (v: number) => Number(v.toPrecision(2)).toLocaleString('en-GB');
  const bytes = (b: number) => (b >= 1e12 ? `${sig2(b / 1e12)} TB` : b >= 1e9 ? `${sig2(b / 1e9)} GB` : b >= 1e6 ? `${sig2(b / 1e6)} MB` : `${sig2(b / 1e3)} kB`);
</script>

<Widget
  name="kernel-ridge"
  state={{ logn }}
  title="The kernel trick at work: Gram matrix, kernel ridge fit, cost"
  onreset={() => {
    ell = 0.6;
    lambda = 0.1;
    logn = 4;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[2fr_3fr]">
    <Heatmap matrix={K} range={[0, 1]} size={260} title="K, inputs sorted from left to right" label={`Gram matrix of the 30 sorted inputs for lengthscale ${ell.toFixed(2)}: a band along the diagonal`} />
    <div>
      <p class="mb-1 text-center text-sm">f̂(x*) = k*ᵀ(K + λI)⁻¹y</p>
      <Plot x={[-3.2, 3.2]} y={[-2.2, 2.2]} width={520} height={300} xLabel="x" label="Training data, the true function and the kernel ridge fit">
        <Line fn={kernelTarget} concept="truth" width={2} dash="2 3" />
        <Line points={[[-3.1, 2]]} concept="truth" label="f*" />
        <Line points={GRID.map((g, i) => [g, fitT.current[i]!] as [number, number])} concept="est" width={2.6} />
        <Line points={[[1.9, -1.9]]} concept="est" label="kernel ridge" />
        <Dots points={D.x.map((x, i) => [x, D.y[i]!] as [number, number])} concept="data" r={3.5} />
      </Plot>
    </div>
  </div>
  <table class="mt-3 w-full text-sm">
    <caption class="mb-1 text-left text-muted">cost for n = {n.toLocaleString('en-GB')} training points with d = {d} features</caption>
    <thead class="text-left text-muted">
      <tr><th class="font-normal">route</th><th class="font-normal">operations</th><th class="font-normal">largest matrix</th></tr>
    </thead>
    <tbody class="font-mono text-xs">
      <tr><td class="font-sans text-sm">linear features, O(nd² + d³)</td><td>{human(n * d * d + d ** 3)}</td><td>{bytes(8 * d * d)}</td></tr>
      <tr><td class="font-sans text-sm">kernel, O(n²d + n³)</td><td>{human(n * n * d + n ** 3)}</td><td>{bytes(8 * n * n)}</td></tr>
    </tbody>
  </table>
  {#snippet controls()}
    <Slider label="lengthscale ℓ" bind:value={ell} min={0.1} max={3} log />
    <Slider label="ridge λ" bind:value={lambda} min={0.001} max={10} log />
    <Slider label="log₁₀ n" bind:value={logn} min={1} max={6} step={0.1} format={(v) => v.toFixed(1)} concept="data" />
  {/snippet}
  {#snippet caption()}
    Kernel k(x, x′) = exp(−(x − x′)²/(2ℓ²)). A short ℓ makes K almost diagonal – every point is similar only to itself – and the fit chases the noise; a long ℓ fills K
    with near-ones and the fit flattens. λ is added to every diagonal entry before solving. At n = 10⁶ the n × n route needs 8 TB for K and about 10¹⁸ operations.
  {/snippet}
</Widget>
