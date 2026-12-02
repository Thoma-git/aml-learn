<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Arrow from '../../plot/Arrow.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { gaussCharFn, gaussCharFnNumeric } from '../../../lib/math/foundations';
  import type { P2 } from '../../../lib/math/svm';

  /**
   * M0.6: (1) the 𝒩(0, σ²) density and its characteristic function E[cos ωX] = e^{−σ²ω²/2}: a Gaussian of width 1/σ;
   * dots are the integral computed numerically. (2) e^{iθ} on the unit circle and the addition theorems as a rotation.
   */
  let tab = $state<'gauss' | 'rotate'>('gauss');
  let sigma = $state(1);
  let A = $state(0.6);
  let B = $state(0.9);
  const XS = Array.from({ length: 241 }, (_, k) => -6 + k * 0.05);
  const WS = Array.from({ length: 241 }, (_, k) => -6 + k * 0.05);
  const WD = Array.from({ length: 25 }, (_, k) => -6 + k * 0.5);
  const dens = (x: number) => Math.exp(-(x * x) / (2 * sigma * sigma)) / (sigma * Math.sqrt(2 * Math.PI));
  const pt = (t: number): P2 => [Math.cos(t), Math.sin(t)];
  const arc = (from: number, to: number, r: number): P2[] => Array.from({ length: 41 }, (_, k) => {
    const t = from + ((to - from) * k) / 40;
    return [r * Math.cos(t), r * Math.sin(t)];
  });
  const f3 = (v: number) => v.toFixed(3).replace('-', '−');
</script>

<Widget
  title={tab === 'gauss' ? 'The characteristic function of a Gaussian is a Gaussian' : 'Euler’s formula and the addition theorems'}
  onreset={() => {
    tab = 'gauss';
    sigma = 1;
    A = 0.6;
    B = 0.9;
  }}
>
  {#if tab === 'gauss'}
    <div class="grid gap-4 md:grid-cols-2">
      <div>
        <p class="mb-1 text-center text-sm">density of N(0, σ²), σ = {sigma.toFixed(2)}</p>
        <Plot x={[-6, 6]} y={[0, 1.65]} width={420} height={260} xLabel="x" yLabel="p(x)" label="Gaussian density">
          <Line points={XS.map((x) => [x, Math.min(1.65, dens(x))] as P2)} concept="data" width={2.4} />
          <Line points={[[-sigma, dens(sigma)], [sigma, dens(sigma)]]} concept="muted" width={1.2} dash="3 3" />
          <Line points={[[sigma, dens(sigma)]]} concept="muted" label="width σ" labelDx={6} labelDy={4} />
        </Plot>
      </div>
      <div>
        <p class="mb-1 text-center text-sm">characteristic function E[e<sup>iωX</sup>] = e<sup>−σ²ω²/2</sup></p>
        <Plot x={[-6, 6]} y={[0, 1.1]} width={420} height={260} xLabel="ω" yLabel="φ(ω)" label="Characteristic function of the Gaussian, closed form and numerical integral">
          <Line points={WS.map((w) => [w, gaussCharFn(w, sigma)] as P2)} concept="est" width={2.4} />
          <Dots points={WD.map((w) => [w, gaussCharFnNumeric(w, sigma, 600)] as P2)} concept="data" r={3} hollow />
          <Line points={[[-1 / sigma, gaussCharFn(1 / sigma, sigma)], [1 / sigma, gaussCharFn(1 / sigma, sigma)]]} concept="muted" width={1.2} dash="3 3" />
          <Line points={[[1 / sigma, gaussCharFn(1 / sigma, sigma)]]} concept="muted" label="width 1/σ" labelDx={6} labelDy={4} />
        </Plot>
      </div>
    </div>
  {:else}
    <div class="grid gap-4 md:grid-cols-[1fr_1fr]">
      <div class="mx-auto w-full max-w-sm">
        <Plot x={[-1.3, 1.3]} y={[-1.3, 1.3]} width={340} height={340} xTickValues={[-1, 0, 1]} yTickValues={[-1, 0, 1]} xLabel="cos θ" yLabel="sin θ" label="Unit circle with the points at angles a and a plus b">
          <Line points={Array.from({ length: 121 }, (_, k) => pt((2 * Math.PI * k) / 120))} concept="muted" width={1} />
          <Line points={arc(0, A, 0.3)} concept="muted" width={1.4} />
          <Line points={arc(A, A + B, 0.42)} concept="est" width={2} />
          <Arrow from={[0, 0]} to={pt(A)} concept="data" width={2} label="angle a" />
          <Arrow from={[0, 0]} to={pt(A + B)} concept="est" width={2.4} label="angle a + b" />
          <Line points={[pt(A + B), [Math.cos(A + B), 0]]} concept="muted" width={1} dash="3 3" />
          <Line points={[pt(A + B), [0, Math.sin(A + B)]]} concept="muted" width={1} dash="3 3" />
        </Plot>
      </div>
      <div class="space-y-2 self-center font-mono text-sm">
        <p>sin(a + b) = {f3(Math.sin(A + B))}</p>
        <p class="text-muted">= sin a cos b + cos a sin b = {f3(Math.sin(A) * Math.cos(B))} + {f3(Math.cos(A) * Math.sin(B))}</p>
        <p>cos(a + b) = {f3(Math.cos(A + B))}</p>
        <p class="text-muted">= cos a cos b − sin a sin b = {f3(Math.cos(A) * Math.cos(B))} − {f3(Math.sin(A) * Math.sin(B))}</p>
        <p class="font-sans">Turning the point at angle a by b multiplies e<sup>ia</sup> by e<sup>ib</sup>: a rotation matrix acting on (sin a, cos a).</p>
      </div>
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={tab} options={[{ value: 'gauss', label: 'Gaussian pair' }, { value: 'rotate', label: 'rotation' }]} />
    {#if tab === 'gauss'}
      <Slider label="width σ" bind:value={sigma} min={0.25} max={3} step={0.05} format={(v) => v.toFixed(2)} />
    {:else}
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2">
        <Slider label="angle a" bind:value={A} min={0} max={6.28} step={0.01} format={(v) => v.toFixed(2)} />
        <Slider label="angle b" bind:value={B} min={-3.14} max={3.14} step={0.01} format={(v) => v.toFixed(2)} />
      </div>
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if tab === 'gauss'}
      A narrow density (small σ) has a wide characteristic function and vice versa: widths σ and 1/σ. The hollow dots are ∫ p(x) cos(ωx) dx
      computed numerically; the sine part vanishes because p is symmetric. This is the pair behind random Fourier features.
    {:else}
      e<sup>iθ</sup> = cos θ + i sin θ is the point at angle θ on the unit circle. Multiplying e<sup>ia</sup> by e<sup>ib</sup> adds the angles; reading off real and imaginary
      parts gives both addition theorems at once.
    {/if}
  {/snippet}
</Widget>
