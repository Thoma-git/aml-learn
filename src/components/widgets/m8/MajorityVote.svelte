<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { majorityError } from '../../../lib/math/pac';

  /**
   * M8.12: the majority of T weak learners with error ½ − γ. Independent errors: a binomial tail that falls quickly
   * with T. With probability ρ all learners copy one common draw: the error is ρ(½ − γ) + (1 − ρ)·tail, so correlation
   * caps the gain.
   */
  let gamma = $state(0.1);
  let T = $state(25);
  let rho = $state(0);
  const TS = Array.from({ length: 101 }, (_, i) => 2 * i + 1);
  const e = $derived(0.5 - gamma);
  const indep = $derived(TS.map((t) => [t, majorityError(t, e)] as [number, number]));
  const corr = $derived(TS.map((t) => [t, majorityError(t, e, rho)] as [number, number]));
  const Todd = $derived(2 * Math.floor(T / 2) + 1);
  const cur = $derived(majorityError(Todd, e, rho));
</script>

<Widget
  name="majority-vote"
  state={{ gamma, T: Todd, rho }}
  title="Weak learners in a majority vote"
  onreset={() => {
    gamma = 0.1;
    T = 25;
    rho = 0;
  }}
>
  <div class="mx-auto max-w-2xl">
    <Plot x={[1, 201]} y={[0, 0.5]} width={620} height={300} xLabel="number of voters T" yLabel="majority error" yTickValues={[0, 0.1, 0.2, 0.3, 0.4]} label="Error of a majority vote against the number of voters">
      <Line points={[[1, 0.5], [201, 0.5]]} concept="muted" width={1} dash="3 3" label="coin flip ½" labelDx={-76} labelDy={12} />
      <Line points={[[1, e], [201, e]]} concept="muted" width={1} dash="6 3" label="one weak learner" labelDx={-110} labelDy={-6} />
      {#if rho > 0}<Line points={indep} concept="est" width={1.4} dash="4 3" />{/if}
      <Line points={corr} concept="est" width={2.6} />
      <Line points={[corr[60]!]} concept="est" label={rho > 0 ? `correlated, ρ = ${rho.toFixed(2)}` : 'independent'} labelDx={4} labelDy={-8} />
      <Dots points={[[Todd, cur]]} concept="est" r={5} />
    </Plot>
  </div>
  {#snippet controls()}
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
      <Slider label="edge γ" bind:value={gamma} min={0.01} max={0.3} step={0.01} format={(v) => v.toFixed(2)} />
      <Slider label="voters T" bind:value={T} min={1} max={201} step={2} format={(v) => String(2 * Math.floor(v / 2) + 1)} />
      <Slider label="correlation ρ" bind:value={rho} min={0} max={1} step={0.01} format={(v) => v.toFixed(2)} />
    </div>
  {/snippet}
  {#snippet caption()}
    Each voter errs with probability ½ − γ = {e.toFixed(2)}. A majority of {Todd} errs with probability <span class="font-mono font-semibold">{cur.toFixed(4)}</span>.
    {#if rho > 0}
      With probability ρ all voters repeat one shared mistake, so the error can never fall below ρ(½ − γ) = {(rho * e).toFixed(3)}; the dashed curve is the independent case.
    {:else}
      For γ = 0.1 the independent majority errs with 0.317 at T = 5, 0.154 at T = 25 and 0.021 at T = 101. Real learners trained on the same data are correlated – ensembles
      must create diversity.
    {/if}
  {/snippet}
</Widget>
