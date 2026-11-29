<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Area from '../../plot/Area.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { gibbs, logAgreement, thresholdErrors, twoClassSample } from '../../../lib/math/inference';

  /**
   * M1.5: two measurements X', X'' of the same experiment give two posteriors. Broad posteriors agree
   * but say little; sharp ones say a lot but disagree. log Σ P'P'' peaks in between.
   */
  const H = Array.from({ length: 81 }, (_, i) => -3 + i * 0.075);
  let beta = $state(0.6);
  let seed = $state(2);

  // small, noisy samples: the two datasets disagree about the best threshold, so sharp posteriors stop overlapping
  const d1 = $derived(twoClassSample(16, 100 + 2 * seed, 0.5, 1));
  const d2 = $derived(twoClassSample(16, 101 + 2 * seed, 0.5, 1));
  const r1 = $derived(H.map((h) => thresholdErrors(d1.x, d1.y, h)));
  const r2 = $derived(H.map((h) => thresholdErrors(d2.x, d2.y, h)));
  const p1 = $derived(gibbs(r1, beta).p);
  const p2 = $derived(gibbs(r2, beta).p);
  const overlap = $derived(p1.map((v, i) => Math.min(v, p2[i]!)));
  const betas = Array.from({ length: 70 }, (_, k) => 10 ** (-2 + (k / 69) * 3.3));
  const curve = $derived(betas.map((b) => [Math.log10(b), logAgreement(gibbs(r1, b).p, gibbs(r2, b).p)] as [number, number]));
  const best = $derived(curve.reduce((a, c) => (c[1] > a[1] ? c : a)));
  const score = $derived(logAgreement(p1, p2));
  const ymax = $derived(Math.max(0.05, ...p1, ...p2) * 1.1);
  const cmin = $derived(Math.max(-12, Math.min(...curve.map((c) => c[1]))));
</script>

<Widget
  title="Informative and robust: posterior agreement"
  onreset={() => {
    beta = 0.6;
    seed = 2;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <Plot x={[-3, 3]} y={[0, ymax]} height={280} xLabel="hypothesis h" label="Posteriors from two datasets of the same experiment, and their overlap">
      <Area xs={H} lower={H.map(() => 0)} upper={overlap} concept="post" opacity={0.22} />
      <Line points={H.map((h, i) => [h, p1[i]!] as [number, number])} concept="post" width={2.2} label="P(h | X′)" labelDy={-10} />
      <Line points={H.map((h, i) => [h, p2[i]!] as [number, number])} concept="post" width={2.2} dash="6 4" label="P(h | X″)" labelDy={10} />
    </Plot>
    <Plot x={[-2, 1.3]} y={[cmin, 0]} height={280} xLabel="log₁₀ β" yLabel="log Σ P′P″" label="Posterior agreement as a function of the inverse temperature">
      <Line points={curve} concept="muted" width={2} />
      <Line points={[[Math.log10(beta), cmin], [Math.log10(beta), 0]]} concept="post" width={1.5} dash="4 3" />
      <Line points={[[best[0], cmin], [best[0], 0]]} concept="muted" width={1} dash="2 3" label="best" labelDy={12} labelDx={4} />
    </Plot>
  </div>
  {#snippet controls()}
    <Slider label="sharpness β" bind:value={beta} min={0.01} max={20} log concept="post" />
    <button type="button" onclick={() => seed++} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">New pair of datasets</button>
  {/snippet}
  {#snippet caption()}
    log Σ<sub>h</sub> P(h | X′) P(h | X″) = <span class="font-mono">{score.toFixed(2)}</span>; the best sharpness here is β ≈ {(10 ** best[0]).toPrecision(2)}.
    The shaded area is where the two posteriors overlap. Turn β down: both become flat, they agree perfectly but say nothing (underfitting). Turn it up: each
    piles onto the thresholds that fit its own sample, and the two piles stop overlapping (overfitting).
  {/snippet}
</Widget>
