<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import Heatmap from '../../plot/Heatmap.svelte';
  import { kernelData, kernelTarget } from '../../../lib/data/m4';
  import { gram, kernelRidge, normals, rbf, rffMap, rffRidge } from '../../../lib/math/gp';

  /**
   * M4.5 key animation: the Gaussian kernel as an average of random cosines (Bochner), with frequencies
   * ω_q ~ 𝒩(0, 1) drawn once. Views: the average converging to the bump; K against ΨΨᵀ; the fit; error vs Q.
   */
  const OMEGA = normals(1, 512, 11)[0]!;
  const D = kernelData(30);
  const GRID = Array.from({ length: 161 }, (_, i) => -3.2 + (6.4 * i) / 160);
  const TAU = Array.from({ length: 241 }, (_, i) => -4 + i / 30);
  const target = (t: number) => Math.exp(-(t * t) / 2);
  const LAMBDA = 0.1;

  let view = $state<'kernel' | 'gram' | 'fit' | 'error'>('kernel');
  let qv = $state(4);
  const Q = $derived(Math.max(1, Math.round(qv)));
  const avg = (q: number) => (t: number) => {
    let s = 0;
    for (let i = 0; i < q; i++) s += Math.cos(OMEGA[i]! * t);
    return s / q;
  };
  const K = gram(rbf(1), D.x);
  const psiGram = (q: number) => {
    const psi = rffMap(OMEGA.slice(0, q));
    const P = D.x.map(psi);
    return P.map((a) => P.map((b) => a.reduce((s, v, i) => s + v * b[i]!, 0)));
  };
  const KQ = $derived(view === 'gram' ? psiGram(Q) : K);
  const exact = kernelRidge(rbf(1), D.x, D.y, LAMBDA, GRID);
  const approx = $derived(view === 'fit' ? rffRidge(rffMap(OMEGA.slice(0, Q)), D.x, D.y, LAMBDA, GRID) : exact);
  const QS = [2, 4, 8, 16, 32, 64, 128, 256, 512];
  const errs = QS.map((q) => {
    const G = psiGram(q);
    let e = 0;
    let m = 0;
    G.forEach((r, i) => r.forEach((v, j) => {
      if (i !== j) {
        e += (v - K[i]![j]!) ** 2;
        m++;
      }
    }));
    return [q, Math.sqrt(e / m)] as [number, number];
  });
</script>

<Widget
  title="Random Fourier features: the kernel as an average of random cosines"
  onreset={() => {
    view = 'kernel';
    qv = 4;
  }}
>
  {#if view === 'kernel'}
    <Plot x={[-4, 4]} y={[-1.1, 1.15]} width={760} height={320} xLabel="τ = x − x′" label="Random cosines, their average and the Gaussian kernel">
      {#each OMEGA.slice(0, Math.min(Q, 12)) as w, i (i)}
        <Line fn={(t) => Math.cos(w * t)} samples={240} concept="muted" width={1} opacity={0.35} />
      {/each}
      <Line fn={target} samples={240} concept="truth" width={3} />
      <Line points={[[1.3, 0.75]]} concept="truth" label="e^(−τ²/2)" />
      <Line points={TAU.map((t) => [t, avg(Q)(t)] as [number, number])} concept="est" width={2.4} dash="7 4" />
      <Line points={[[-3.9, 1.05]]} concept="est" label={`average of ${Q} cosine${Q === 1 ? '' : 's'}`} />
    </Plot>
  {:else if view === 'gram'}
    <div class="mx-auto grid max-w-2xl grid-cols-2 gap-6">
      <Heatmap matrix={K} range={[-1, 1]} signed size={240} title="exact K" label="Exact Gram matrix of the Gaussian kernel" />
      <Heatmap matrix={KQ} range={[-1, 1]} signed size={240} title={`ΨΨᵀ with Q = ${Q}`} label={`Random-feature Gram matrix with ${Q} frequencies`} />
    </div>
  {:else if view === 'fit'}
    <Plot x={[-3.2, 3.2]} y={[-2.2, 2.2]} width={760} height={320} xLabel="x" label="Exact kernel ridge fit and the random-feature fit">
      <Line fn={kernelTarget} concept="truth" width={1.5} dash="2 3" />
      <Line points={GRID.map((g, i) => [g, exact[i]!] as [number, number])} concept="est" width={3} opacity={0.5} />
      <Line points={[[-3.1, 2]]} concept="est" label="exact kernel ridge (faint)" />
      <Line points={GRID.map((g, i) => [g, approx[i]!] as [number, number])} concept="est" width={2.2} dash="7 4" />
      <Line points={[[1.2, -1.9]]} concept="est" label={`random features, Q = ${Q}`} />
      <Dots points={D.x.map((x, i) => [x, D.y[i]!] as [number, number])} concept="data" r={3.5} />
    </Plot>
  {:else}
    <Plot x={[2, 512]} y={[0.005, 1]} xLog yLog xTickValues={[2, 8, 32, 128, 512]} yTickValues={[0.01, 0.1, 1]} width={760} height={320} xLabel="number of frequencies Q" yLabel="RMS error of ΨΨᵀ" label="Error of the random-feature Gram matrix against Q on log–log axes, with the guide line one over the square root of 2Q">
      <Line points={QS.map((q) => [q, 1 / Math.sqrt(2 * q)] as [number, number])} concept="muted" width={1.5} dash="5 4" />
      <Line points={[[3, 0.55]]} concept="muted" label="1/√(2Q)" />
      <Line points={errs} concept="est" width={2} />
      <Dots points={errs} concept="est" r={4} />
    </Plot>
  {/if}
  {#snippet controls()}
    <Segmented
      label="View"
      bind:value={view}
      options={[
        { value: 'kernel', label: 'kernel' },
        { value: 'gram', label: 'Gram matrix' },
        { value: 'fit', label: 'fit' },
        { value: 'error', label: 'error vs Q' },
      ]}
    />
    {#if view !== 'error'}
      <Slider label="frequencies Q" bind:value={qv} min={1} max={512} log format={(v) => Math.max(1, Math.round(v)).toFixed(0)} />
      <button type="button" onclick={() => (qv = Math.min(512, Q + 1))} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Add a cosine</button>
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if view === 'kernel'}
      Grey: the first cosines cos(ω_q τ), each with a random frequency ω_q ~ N(0, 1). Their average is right on average and closes in on the Gaussian bump as Q grows –
      the law of large numbers. One cosine looks nothing like the kernel.
    {:else if view === 'gram'}
      With Q = 1 the random-feature Gram matrix is a single cosine pattern; by Q ≈ 50 the band of the exact K is back. ΨΨᵀ needs only the n × 2Q matrix Ψ.
    {:else if view === 'fit'}
      Ridge regression on the 2Q features ψ(x) = (cos ω_q x, sin ω_q x)/√Q, λ = {LAMBDA}: it solves a 2Q × 2Q system instead of an n × n one and approaches the exact
      kernel fit as Q grows.
    {:else}
      Root-mean-square error of the entries of ΨΨᵀ against K: it falls like 1/√(2Q) – a hundredfold more frequencies for one more correct digit.
    {/if}
  {/snippet}
</Widget>
