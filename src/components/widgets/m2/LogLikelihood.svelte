<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { ALAN_TEN } from '../../../lib/data/m2';
  import { mean } from '../../../lib/math/estimation';

  /**
   * M2.4: the log-likelihood as a function of the parameter. Gaussian mean (Alan's ten sizes): the
   * maximum is the sample mean. Bernoulli coin (worked example): the maximum is k/n, on the boundary for k = n.
   */
  let mode = $state<'gauss' | 'bern'>('gauss');
  const ys = ALAN_TEN;
  const ybar = mean(ys);
  const ellG = (m: number) => -(ys.length / 2) * Math.log(2 * Math.PI) - 0.5 * ys.reduce((s, y) => s + (y - m) ** 2, 0);
  const scoreG = (m: number) => ys.reduce((s, y) => s + (y - m), 0);
  let mu = $state(42);

  let n = $state(10);
  let k = $state(7);
  let p = $state(0.4);
  $effect(() => {
    if (k > n) k = n;
  });
  const ellB = (q: number) => (k ? k * Math.log(q) : 0) + (n - k ? (n - k) * Math.log(1 - q) : 0);
  const phat = $derived(k / n);
  const topB = $derived(ellB(Math.min(Math.max(phat, 1e-9), 1 - 1e-9)));

  function snapG(x: number) {
    if (Math.abs(x - ybar) < 0.08) mu = ybar;
  }
  function snapB(x: number) {
    if (Math.abs(x - phat) < 0.015) p = Math.min(Math.max(phat, 0.001), 0.999);
  }
  const tangent = (m: number): [number, number][] => [
    [m - 0.6, ellG(m) - 0.6 * scoreG(m)],
    [m + 0.6, ellG(m) + 0.6 * scoreG(m)],
  ];
  const atMax = $derived(mode === 'gauss' ? Math.abs(mu - ybar) < 1e-9 : Math.abs(p - phat) < 0.0011);
</script>

<Widget
  title="The log-likelihood as a function of the parameter"
  onreset={() => {
    mu = 42;
    n = 10;
    k = 7;
    p = 0.4;
  }}
>
  {#if mode === 'gauss'}
    <Plot x={[40, 47]} y={[-70, -5]} height={290} xLabel="μ" yLabel="log-likelihood ℓ(μ)" label="Log-likelihood of Alan's ten shoe sizes as a function of the mean μ">
      <Line fn={ellG} concept="lik" width={2.5} />
      <Line points={[[45.6, ellG(45.6)]]} concept="lik" label="ℓ(μ)" labelDx={10} />
      <Line points={[[ybar, ellG(ybar)], [ybar, -62]]} concept="est" width={1.2} dash="3 3" label="Ȳ" labelDx={5} labelDy={0} />
      <Line points={tangent(mu)} concept="muted" width={1.5} />
      <Dots points={ys.map((y) => [y, -67] as [number, number])} concept="data" r={3.5} hollow />
      <Handle bind:x={mu} y={ellG(mu)} axis="x" concept="lik" label="μ" valuetext={`μ = ${mu.toFixed(2)}, log-likelihood ${ellG(mu).toFixed(2)}`} step={[0.05, 1]} onchange={snapG} />
    </Plot>
  {:else}
    <Plot x={[0, 1]} y={[topB - 14, Math.max(topB + 1, 0.5)]} height={290} xLabel="p" yLabel="log-likelihood ℓ(p)" label="Bernoulli log-likelihood as a function of p">
      <Line fn={(q) => ellB(Math.min(Math.max(q, 1e-6), 1 - 1e-6))} samples={300} concept="lik" width={2.5} />
      <Line points={[[phat, topB - 14], [phat, topB]]} concept="est" width={1.2} dash="3 3" label={`p̂ = k/n = ${phat.toFixed(2)}`} labelDx={phat > 0.7 ? -110 : 6} labelDy={-6} />
      <Handle bind:x={p} y={ellB(p)} axis="x" concept="lik" label="p" bounds={{ x: [0.001, 0.999] }} valuetext={`p = ${p.toFixed(3)}, log-likelihood ${ellB(p).toFixed(2)}`} step={[0.005, 1]} onchange={snapB} />
    </Plot>
  {/if}
  {#snippet controls()}
    <Segmented label="Model" bind:value={mode} options={[{ value: 'gauss', label: 'Gaussian mean (Alan)' }, { value: 'bern', label: 'Bernoulli coin' }]} />
    {#if mode === 'bern'}
      <Slider label="tosses n" bind:value={n} min={1} max={20} step={1} format={(v) => v.toFixed(0)} concept="data" />
      <Slider label="ones k" bind:value={k} min={0} max={n} step={1} format={(v) => v.toFixed(0)} concept="data" />
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if mode === 'gauss'}
      Drag the handle (or use the arrow keys): ℓ(μ) = <span class="font-mono">{ellG(mu).toFixed(2)}</span>, slope Σ(yᵢ − μ) = <span class="font-mono">{scoreG(mu).toFixed(2)}</span>
      (grey tangent). {atMax ? 'At the maximum: the slope is zero and μ̂ = Ȳ = ' + ybar.toFixed(2) + '.' : 'The slope is zero only at the sample mean, where the handle snaps.'}
      Hollow dots: the ten shoe sizes.
    {:else}
      ℓ(p) = k log p + (n − k) log(1 − p) = <span class="font-mono">{ellB(p).toFixed(2)}</span>.
      {#if k === n}All {n} tosses came up 1: the maximum sits on the boundary, p̂ = 1, and the model declares a 0 impossible.{:else if k === 0}No 1 in {n}
        tosses: p̂ = 0 on the boundary.{:else}{atMax ? 'At the maximum p̂ = k/n.' : 'The maximum is at p̂ = k/n.'} Set k = n to see maximum likelihood overfit a small sample.{/if}
    {/if}
  {/snippet}
</Widget>
