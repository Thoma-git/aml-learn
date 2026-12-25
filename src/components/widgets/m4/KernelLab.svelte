<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import Heatmap from '../../plot/Heatmap.svelte';
  import { gaussSamples, gram, normals, symEigenvalues } from '../../../lib/math/gp';
  import { LAB_INPUTS, LAB_KERNELS, combine, isPsd, type LabOp } from '../../../lib/data/m4-figures';

  /**
   * M4.7 kernel lab: combine two kernels, look at the Gram matrix on 61 inputs, its smallest eigenvalue
   * (the PSD check) and – if it is PSD – three samples of a zero-mean GP with this covariance.
   */
  const BASE = LAB_KERNELS;
  const XS = LAB_INPUTS;
  const Z = normals(3, XS.length, 4);
  let k1 = $state('rbf');
  let k2 = $state('per');
  let op = $state<LabOp>('one');
  const k = $derived(combine(BASE[k1]!.k, BASE[k2]!.k, op));
  const K = $derived(gram(k, XS));
  const eigs = $derived(symEigenvalues(K));
  const lmin = $derived(eigs[0]!);
  const psd = $derived(isPsd(eigs));
  const samples = $derived(psd ? gaussSamples(XS.map(() => 0), K, Z) : null);
  const amp = $derived(Math.max(1, ...(samples ?? []).flat().map(Math.abs)) * 1.1);
  const name = $derived(op === 'one' ? BASE[k1]!.label : `${BASE[k1]!.label} ${op === 'sum' ? '+' : op === 'prod' ? '×' : '−'} ${BASE[k2]!.label}`);
  const selectCls = 'rounded-md border border-border bg-surface px-2 py-1 text-sm';
</script>

<Widget
  name="kernel-lab"
  state={{ k1, k2, op }}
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
    Sums and products of kernels always pass; a difference can fail (RBF − exponential does); exp(−(x − z)⁴) fails on its own although
    it is symmetric and bounded by 1. A finite Gram matrix can only refute validity, never prove it. Red cells in the matrix are negative entries, which valid kernels
    may have.
  {/snippet}
</Widget>
