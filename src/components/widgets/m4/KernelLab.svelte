<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import Heatmap from '../../plot/Heatmap.svelte';
  import { expKernel, gaussSamples, gram, linearK, normals, periodic, polyK, rbf, symEigenvalues, type Kernel } from '../../../lib/math/gp';

  /**
   * M4.7 kernel lab: combine two kernels, look at the Gram matrix on 61 inputs, its smallest eigenvalue
   * (the PSD check) and – if it is PSD – three samples of a zero-mean GP with this covariance.
   */
  const BASE: Record<string, { label: string; k: Kernel }> = {
    lin: { label: 'linear xz', k: linearK(0) },
    poly: { label: 'polynomial (1 + xz)²', k: polyK(2, 1) },
    rbf: { label: 'RBF exp(−(x − z)²/2)', k: rbf(1) },
    exp: { label: 'exponential exp(−|x − z|)', k: expKernel(1) },
    per: { label: 'periodic, period 2', k: periodic(1, 2) },
    cos: { label: 'cos(x − z)', k: (x, z) => Math.cos(x - z) },
    quart: { label: 'exp(−(x − z)⁴)', k: (x, z) => Math.exp(-((x - z) ** 4)) },
  };
  const XS = Array.from({ length: 61 }, (_, i) => -3 + i / 10);
  const Z = normals(3, XS.length, 4);
  let k1 = $state('rbf');
  let k2 = $state('per');
  let op = $state<'one' | 'sum' | 'prod' | 'diff'>('one');
  const k = $derived.by((): Kernel => {
    const a = BASE[k1]!.k;
    const b = BASE[k2]!.k;
    if (op === 'sum') return (x, z) => a(x, z) + b(x, z);
    if (op === 'prod') return (x, z) => a(x, z) * b(x, z);
    if (op === 'diff') return (x, z) => a(x, z) - b(x, z);
    return a;
  });
  const K = $derived(gram(k, XS));
  const eigs = $derived(symEigenvalues(K));
  const lmin = $derived(eigs[0]!);
  const scale = $derived(Math.max(...eigs.map(Math.abs)));
  const psd = $derived(lmin >= -1e-9 * scale);
  const samples = $derived(psd ? gaussSamples(XS.map(() => 0), K, Z) : null);
  const amp = $derived(Math.max(1, ...(samples ?? []).flat().map(Math.abs)) * 1.1);
  const name = $derived(op === 'one' ? BASE[k1]!.label : `${BASE[k1]!.label} ${op === 'sum' ? '+' : op === 'prod' ? '×' : '−'} ${BASE[k2]!.label}`);
  const selectCls = 'rounded-md border border-border bg-surface px-2 py-1 text-sm';
</script>

<Widget
  title="Kernel lab: build a kernel, check its Gram matrix, sample from it"
  onreset={() => {
    k1 = 'rbf';
    k2 = 'per';
    op = 'one';
  }}
>
  <div class="grid gap-4 lg:grid-cols-[2fr_3fr]">
    <Heatmap matrix={K} signed size={250} title="Gram matrix on 61 inputs in [−3, 3]" label={`Gram matrix of ${name}`} />
    <div>
      <p class="mb-1 text-center text-sm">{psd ? 'three samples of a zero-mean GP with this kernel' : 'no Gaussian has this covariance'}</p>
      <Plot x={[-3, 3]} y={[-amp, amp]} width={520} height={300} xLabel="x" label="Samples from a Gaussian process prior with the chosen kernel">
        {#if samples}
          {#each samples as s, i (i)}
            <Line points={XS.map((x, j) => [x, s[j]!] as [number, number])} concept="prior" width={1.8} dash={i === 1 ? '6 3' : i === 2 ? '2 3' : undefined} />
          {/each}
        {:else}
          <text x="20" y="40" class="fill-[var(--c-post-ink)] text-[14px]">smallest eigenvalue {lmin.toPrecision(2)} &lt; 0: not positive semi-definite</text>
        {/if}
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <label class="flex items-center gap-2 text-sm">k₁
      <select bind:value={k1} class={selectCls}>{#each Object.entries(BASE) as [v, b] (v)}<option value={v}>{b.label}</option>{/each}</select>
    </label>
    <Segmented label="Combination" bind:value={op} options={[{ value: 'one', label: 'k₁' }, { value: 'sum', label: 'k₁ + k₂' }, { value: 'prod', label: 'k₁ × k₂' }, { value: 'diff', label: 'k₁ − k₂' }]} />
    <label class="flex items-center gap-2 text-sm">k₂
      <select bind:value={k2} class={selectCls} disabled={op === 'one'}>{#each Object.entries(BASE) as [v, b] (v)}<option value={v}>{b.label}</option>{/each}</select>
    </label>
  {/snippet}
  {#snippet caption()}
    Kernel: {name}. Smallest eigenvalue of K: <span class="font-mono">{lmin.toPrecision(3)}</span> –
    {psd ? 'non-negative (up to rounding), so K is a valid covariance matrix.' : 'negative, so some c gives cᵀKc < 0 and this is not a kernel.'}
    Sums and products of kernels always pass; a difference can fail (try linear − polynomial); exp(−(x − z)⁴) fails on its own although
    it is symmetric and bounded by 1. A finite Gram matrix can only refute validity, never prove it. Red cells in the matrix are negative entries, which valid kernels
    may have.
  {/snippet}
</Widget>
