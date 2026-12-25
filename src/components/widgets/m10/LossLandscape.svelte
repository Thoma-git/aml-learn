<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { anneal1D, gradientDescent1D, landscape } from '../../../lib/math/nn';

  /**
   * M10.4: a non-convex loss with three valleys. Gradient descent from a draggable start rolls into the nearest
   * valley; simulated annealing proposes random moves, accepts uphill ones with probability e^{−Δℒ/T} and cools T,
   * so early on it can climb out of a shallow valley.
   */
  const MINS = [
    { t: -3.58, name: 'shallow valley' },
    { t: -0.39, name: 'middle valley' },
    { t: 3.26, name: 'deepest valley' },
  ];
  let mode = $state<'gd' | 'anneal'>('gd');
  let t0 = $state(-4.6);
  let eta = $state(0.4);
  let T0 = $state(1);
  let seed = $state(1);
  const STEPS_GD = 60;
  const STEPS_SA = 400;
  const gd = $derived(gradientDescent1D(t0, eta, STEPS_GD));
  const sa = $derived(anneal1D(t0, T0, STEPS_SA, seed));
  const end = $derived(mode === 'gd' ? gd.at(-1)! : sa.path.at(-1)!);
  const valley = (t: number) => MINS.reduce((b, m) => (Math.abs(m.t - t) < Math.abs(b.t - t) ? m : b), MINS[0]!);
  const pt = (t: number): [number, number] => [t, landscape(t)];
  const fmt = (v: number) => v.toFixed(2).replace('-', '−');
</script>

<Widget
  name="loss-landscape"
  state={{ mode, t0, eta }}
  title="Gradient descent stops in the nearest valley; annealing can climb out"
  onreset={() => {
    mode = 'gd';
    t0 = -4.6;
    eta = 0.4;
    T0 = 1;
    seed = 1;
  }}
>
  <div class="mx-auto max-w-3xl">
    <Plot x={[-6, 6]} y={[-1.8, 1.2]} width={680} height={300} xLabel="parameter θ" yLabel="loss ℒ(θ)" label="A loss with three valleys of different depth, the start point and the path of the optimiser">
      <Line fn={landscape} concept="lik" width={2.4} samples={300} />
      {#each MINS as m (m.t)}
        <Line points={[pt(m.t)]} concept={m.t > 3 ? 'truth' : 'muted'} label={m.t > 3 ? 'global minimum' : m.name} labelDx={-40} labelDy={26} />
      {/each}
      {#if mode === 'gd'}
        <Line points={gd.map(pt)} concept="est" width={1.1} opacity={0.7} />
        <Dots points={gd.slice(1).map(pt)} concept="est" r={2.6} />
      {:else}
        <Dots points={sa.path.filter((_, k) => k % 4 === 0).map(pt)} concept="est" r={2.2} opacity={0.35} />
      {/if}
      <Dots points={[pt(end)]} concept="est" r={6.5} />
      <Handle x={t0} y={landscape(t0)} axis="x" concept="data" label="start point θ₀" valuetext={`start at θ = ${fmt(t0)}`} bounds={{ x: [-5.9, 5.9] }} step={[0.05, 0]} onchange={(v) => (t0 = v)} />
    </Plot>
    {#if mode === 'anneal'}
      <Plot x={[0, STEPS_SA]} y={[-6, 6]} width={680} height={170} xLabel="iteration (temperature falls →)" yLabel="θ" label="The annealing path: parameter value against iteration">
        {#each MINS as m (m.t)}
          <Line points={[[0, m.t], [STEPS_SA, m.t]]} concept={m.t > 3 ? 'truth' : 'muted'} width={1} dash="4 4" />
        {/each}
        <Line points={sa.path.map((t, k) => [k, t] as [number, number])} concept="est" width={1.4} />
      </Plot>
    {/if}
  </div>
  {#snippet controls()}
    <Segmented label="Optimiser" bind:value={mode} options={[{ value: 'gd', label: 'gradient descent' }, { value: 'anneal', label: 'simulated annealing' }]} />
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2">
      {#if mode === 'gd'}
        <Slider label="learning rate η" bind:value={eta} min={0.05} max={2.5} step={0.05} format={(v) => v.toFixed(2)} />
      {:else}
        <Slider label="start temperature T₀" bind:value={T0} min={0.05} max={3} step={0.05} format={(v) => v.toFixed(2)} />
        <button type="button" onclick={() => (seed += 1)} class="self-end rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">New random run</button>
      {/if}
    </div>
  {/snippet}
  {#snippet caption()}
    {#if mode === 'gd'}
      Start θ₀ = {fmt(t0)} (drag the dark handle). After {STEPS_GD} steps θ = {fmt(end)}, ℒ = {fmt(landscape(end))}: the {valley(end).name}.
      Gradient descent only goes downhill, so the valley it starts in decides where it ends; a large η can jump over a ridge, but it can
      just as well jump away from the deepest valley.
    {:else}
      {STEPS_SA} random moves, cooling T by 1 % per move from T₀ = {fmt(T0)}. {sa.uphillAt.length} uphill moves were accepted, {sa.uphillAt.filter((k) => k < STEPS_SA / 2).length} of them in the first half.
      Ends at θ = {fmt(end)}, ℒ = {fmt(landscape(end))}: the {valley(end).name}. Annealing makes the deepest valley likely, not certain – try
      other runs, or a low T₀, which behaves like a random descent.
    {/if}
  {/snippet}
</Widget>
