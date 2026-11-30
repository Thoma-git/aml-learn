<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { expKernel, gaussSamples, gram, normals, rbf } from '../../../lib/math/gp';

  /** M4.10: what prior samples reveal – zero crossings about every πℓ (RBF); roughness from the kernel's kink at 0. */
  const GRID = Array.from({ length: 401 }, (_, i) => i / 20);
  const Z = normals(2, GRID.length, 16);
  let ell = $state(1);
  let kind = $state<'rbf' | 'exp'>('rbf');
  const samples = $derived(gaussSamples(GRID.map(() => 0), gram(kind === 'rbf' ? rbf(ell) : expKernel(ell), GRID), Z) ?? []);
  const crossings = $derived(samples.map((s) => s.reduce((c, v, i) => (i && Math.sign(v) !== Math.sign(s[i - 1]!) ? c + 1 : c), 0)));
</script>

<Widget
  title="Reading prior samples: lengthscale and smoothness"
  onreset={() => {
    ell = 1;
    kind = 'rbf';
  }}
>
  <Plot x={[0, 20]} y={[-3, 3]} width={760} height={260} xLabel="x" label="Two samples from a zero-mean GP prior on the interval from 0 to 20">
    <Line points={[[0, 0], [20, 0]]} concept="muted" width={1} />
    {#each samples as s, i (i)}
      <Line points={GRID.map((x, j) => [x, s[j]!] as [number, number])} concept="prior" width={1.8} dash={i ? '6 3' : undefined} />
    {/each}
  </Plot>
  {#snippet controls()}
    <Segmented label="Kernel" bind:value={kind} options={[{ value: 'rbf', label: 'RBF' }, { value: 'exp', label: 'exponential exp(−|x − z|/ℓ)' }]} />
    <Slider label="lengthscale ℓ" bind:value={ell} min={0.25} max={8} log />
  {/snippet}
  {#snippet caption()}
    Zero crossings on [0, 20]: {crossings.join(' and ')}{kind === 'rbf' ? `; for the RBF kernel about 20/(πℓ) = ${(20 / (Math.PI * ell)).toFixed(1)} on average` : ''}.
    {kind === 'rbf'
      ? 'RBF samples are smooth (infinitely differentiable): the kernel is flat at x = z.'
      : 'Exponential-kernel samples are continuous but jagged everywhere: the kernel has a kink at x = z, so neighbouring values decorrelate fast. Same ℓ, different smoothness.'}
  {/snippet}
</Widget>
