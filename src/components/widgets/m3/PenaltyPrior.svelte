<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';

  /** M3.5: a penalty R(θ) and the prior P(θ) ∝ exp(−R(θ)) it stands for. */
  let kind = $state<'l2' | 'l1'>('l2');
  let lambda = $state(1);
  const R = (th: number) => (kind === 'l2' ? lambda * th * th : lambda * Math.abs(th));
  // normalising constants: ∫exp(−λθ²) = √(π/λ), ∫exp(−λ|θ|) = 2/λ
  const Z = $derived(kind === 'l2' ? Math.sqrt(Math.PI / lambda) : 2 / lambda);
  const prior = (th: number) => Math.exp(-R(th)) / Z;
</script>

<Widget name="penalty-prior" state={{ kind, lambda }}
  title="Penalty on the left, the prior it stands for on the right"
  onreset={() => {
    kind = 'l2';
    lambda = 1;
  }}
>
  <div class="grid gap-4 sm:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">penalty R(θ) = {kind === 'l2' ? 'λθ²' : 'λ|θ|'}</p>
      <Plot x={[-3, 3]} y={[0, 6]} height={260} xLabel="θ" label="The penalty as a function of θ">
        <Line fn={R} concept="prior" width={2.5} dash="6 4" label="R" />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">prior P(θ) ∝ exp(−R(θ)) – {kind === 'l2' ? 'Gaussian' : 'Laplace'}</p>
      <Plot x={[-3, 3]} y={[0, 1.6]} height={260} xLabel="θ" label="The prior density implied by the penalty">
        <Line fn={prior} concept="prior" width={2.5} samples={300} label="P" />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Penalty" bind:value={kind} options={[{ value: 'l2', label: 'squared (ridge)' }, { value: 'l1', label: 'absolute (LASSO)' }]} />
    <Slider label="strength λ" bind:value={lambda} min={0.2} max={4} log concept="prior" />
  {/snippet}
  {#snippet caption()}
    Minimising loss + R(θ) is maximising likelihood × exp(−R(θ)): the penalty is a negative log-prior. A larger λ makes the prior narrower – a stronger belief
    that θ is small. The squared penalty gives a Gaussian prior; the absolute penalty gives a Laplace prior with a sharp peak at 0.
  {/snippet}
</Widget>
