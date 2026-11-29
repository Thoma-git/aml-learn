<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicInOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import ResidualMarks from './ResidualMarks.svelte';
  import { houseSample } from '../../../lib/data/m3';
  import { leastSquares } from '../../../lib/math/regression';

  /** M3.2: maximising a Gaussian likelihood and minimising squared residuals pick the same line. */
  const { xs, ys } = houseSample();
  const XA = 5;
  const XB = 17;
  const SIGMA = 0.6;
  const START: [number, number] = [4.6, 4.2];
  let ya = $state(START[0]);
  let yb = $state(START[1]);
  let hxa = $state(XA);
  let hxb = $state(XB);

  const slope = $derived((yb - ya) / (XB - XA));
  const line = (x: number) => ya + slope * (x - XA);
  const yhat = $derived(xs.map(line));
  const rss = $derived(ys.reduce((s, y, i) => s + (y - yhat[i]!) ** 2, 0));
  const n = xs.length;
  const loglik = $derived(-(n / 2) * Math.log(2 * Math.PI * SIGMA * SIGMA) - rss / (2 * SIGMA * SIGMA));

  const w = leastSquares(
    xs.map((x) => [1, x]),
    ys,
  );
  const best: [number, number] = [w[0]! + w[1]! * XA, w[0]! + w[1]! * XB];
  const bestRss = ys.reduce((s, y, i) => s + (y - (w[0]! + w[1]! * xs[i]!)) ** 2, 0);

  const anim = new Tween<[number, number]>(START, { duration: 1200, easing: cubicInOut });
  let animating = $state(false);
  $effect(() => {
    if (animating) {
      ya = anim.current[0];
      yb = anim.current[1];
    }
  });
  async function optimise() {
    await anim.set([ya, yb], { duration: 0 });
    animating = true;
    await anim.set(best, { duration: prefersReducedMotion.current ? 0 : 1200 });
    animating = false;
  }
  const atBest = $derived(Math.abs(rss - bestRss) < 1e-3);
</script>

<Widget
  title="Two roads, one destination"
  onreset={() => {
    ya = START[0];
    yb = START[1];
  }}
>
  <div class="grid gap-4 md:grid-cols-2">
    {#each ['bells', 'squares'] as mode (mode)}
      <div>
        <p class="mb-1 text-sm font-medium">
          {#if mode === 'bells'}<span class="text-c-lik">Maximise the likelihood</span> of the data under y ~ N(w₀ + w₁x, σ²)
          {:else}Minimise the sum of squared residuals{/if}
        </p>
        <Plot x={[4, 18]} y={[0, 8]} height={320} xLabel="size (10 m²)" yLabel="price" label={mode === 'bells' ? 'Gaussian likelihood of each point around the line' : 'Squared residuals drawn as squares'}>
          <ResidualMarks {xs} {ys} {yhat} mode={mode as 'bells' | 'squares'} sigma={SIGMA} />
          <Line fn={line} concept="est" width={2.5} label="ŷ" labelDy={-10} />
          <Dots points={xs.map((x, i) => [x, ys[i]!])} concept="data" r={3.5} />
          <Handle bind:x={hxa} bind:y={ya} axis="y" concept="est" label="left end of the line" valuetext={`left end at ${ya.toFixed(2)}`} bounds={{ y: [0.2, 7.8] }} />
          <Handle bind:x={hxb} bind:y={yb} axis="y" concept="est" label="right end of the line" valuetext={`right end at ${yb.toFixed(2)}`} bounds={{ y: [0.2, 7.8] }} />
        </Plot>
        <p class="mt-1 text-center font-mono text-xs">
          {#if mode === 'bells'}
            log-likelihood ℓ = <span class="text-c-lik">{loglik.toFixed(2)}</span>
          {:else}
            RSS = {rss.toFixed(2)}
          {/if}
        </p>
      </div>
    {/each}
  </div>
  {#snippet controls()}
    <button type="button" onclick={optimise} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Find the best line</button>
    {#if atBest}<span class="text-sm text-c-est">Both reached the same line: the OLSE.</span>{/if}
  {/snippet}
  {#snippet caption()}
    Drag the ends of the line in either panel – both panels show the same line. Left, each point sits under a bell centred on the line; the bar at the point
    is its likelihood. Right, each residual is drawn as a square. Because ℓ = −(n/2) log(2πσ²) − RSS/(2σ²), every move that shrinks the squares raises the
    likelihood by exactly RSS/(2σ²): the best line for one is the best line for the other.
  {/snippet}
</Widget>
