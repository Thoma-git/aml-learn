<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import ClickLayer from '../../plot/ClickLayer.svelte';
  import { bobColleagues, BOB_SIGMA } from '../../../lib/data/m2';
  import { blrPosterior, gauss2 } from '../../../lib/math/estimation';
  import { covarianceEllipse } from '../../../lib/math/geometry2d';
  import { rng } from '../../../lib/math/rng';

  /**
   * M2.3: Bob's grade y = w₀ + w₁x + ε with prior w ~ N(0, τ²I). Lines drawn from the prior, then
   * from the posterior as colleagues are added; the posterior mean is the ridge fit with λ = σ²/τ².
   */
  const POOL = bobColleagues(20);
  const K = 14;
  const g = rng(9);
  const Z = Array.from({ length: K }, () => [g.normal(), g.normal()] as [number, number]);
  const sigma2 = BOB_SIGMA ** 2;

  let pts = $state<[number, number][]>([]);
  let tau = $state(1);
  let next = $state(0);

  const xs = $derived(pts.map((p) => p[0]));
  const ys = $derived(pts.map((p) => p[1]));
  const post = $derived(blrPosterior(xs, ys, 1 / tau ** 2, sigma2));
  const lambda = $derived(sigma2 / tau ** 2);
  /** ridge on the features (1, x): (XᵀX + λI) w = Xᵀy, solved directly */
  const ridge = $derived.by((): [number, number] => {
    const a = pts.length + lambda;
    const b = xs.reduce((s, x) => s + x, 0);
    const d = xs.reduce((s, x) => s + x * x, 0) + lambda;
    const r0 = ys.reduce((s, y) => s + y, 0);
    const r1 = xs.reduce((s, x, i) => s + x * ys[i]!, 0);
    const det = a * d - b * b;
    return [(d * r0 - b * r1) / det, (a * r1 - b * r0) / det];
  });

  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 350), easing: cubicOut };
  const ws = Tween.of(() => Z.map((z) => gauss2(post.m, post.S, z)), motion);
  const mT = Tween.of(() => post.m, motion);
  const ellPost = $derived(covarianceEllipse(post.S, post.m, 2));
  const ellPrior = $derived(covarianceEllipse([[tau ** 2, 0], [0, tau ** 2]], [0, 0], 2));
  const concept = $derived(pts.length ? 'post' : 'prior');
  const line = (w: [number, number]): [number, number][] => [
    [-2, w[0] - 2 * w[1]],
    [2, w[0] + 2 * w[1]],
  ];

  function addNext() {
    pts = [...pts, [POOL.x[next % POOL.x.length]!, POOL.y[next % POOL.y.length]!]];
    next++;
  }
</script>

<Widget name="bayes-lines" state={{ pts: [...pts], tau }}
  title="Bob's lines: from the prior to the posterior"
  onreset={() => {
    pts = [];
    next = 0;
    tau = 1;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">data space: click to add a colleague</p>
      <Plot x={[-2, 2]} y={[-3, 3]} width={560} height={330} xLabel="study time x (standardised)" yLabel="grade y" label="Lines sampled from the prior or posterior, the posterior mean and the ridge fit, with Bob's colleagues as points">
        <ClickLayer onadd={(x, y) => (pts = [...pts, [x, y]])} />
        {#each ws.current as w, k (k)}
          <Line points={line(w)} {concept} width={1.2} opacity={0.4} />
        {/each}
        <Line points={line(mT.current)} {concept} width={3.2} label={pts.length ? 'posterior mean' : 'prior mean'} labelDx={-112} labelDy={-14} />
        {#if pts.length}
          <Line points={line(ridge)} concept="est" width={2} dash="6 5" label="ridge" labelDx={-46} labelDy={14} />
        {/if}
        <Dots points={pts} concept="data" r={4.5} />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">weight space (w₀, w₁)</p>
      <Plot x={[-3, 3]} y={[-3, 3]} width={360} height={340} xLabel="intercept w₀" yLabel="slope w₁" label="Prior and posterior over the two weights, with the sampled weight pairs">
        <Line points={ellPrior} concept="prior" width={1.8} dash="7 4" />
        <Line points={[[0, tau * 2]]} concept="prior" label="prior" labelDx={4} labelDy={-8} />
        {#if pts.length}
          <Line points={ellPost} concept="post" width={2.2} />
        {/if}
        <Dots points={ws.current} {concept} r={3} opacity={0.7} />
        {#if pts.length}
          <Dots points={[ridge]} concept="est" r={5} hollow />
        {/if}
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <button type="button" onclick={addNext} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Add a colleague</button>
    <button type="button" onclick={() => (pts = pts.slice(0, -1))} disabled={!pts.length} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Remove last</button>
    <Slider label="prior std τ" bind:value={tau} min={0.1} max={10} log concept="prior" />
  {/snippet}
  {#snippet caption()}
    {pts.length} colleague{pts.length === 1 ? '' : 's'}; noise σ = {BOB_SIGMA}, so λ = σ²/τ² = <span class="font-mono">{lambda.toPrecision(3)}</span>. Posterior mean
    (<span class="font-mono">{post.m[0].toFixed(3)}, {post.m[1].toFixed(3)}</span>), ridge (<span class="font-mono">{ridge[0].toFixed(3)}, {ridge[1].toFixed(3)}</span>):
    the same line. Thin lines are {pts.length ? 'posterior' : 'prior'} samples – the dots on the right, inside the 2σ ellipse. Each new point narrows the ellipse;
    a small τ keeps it near the origin (strong shrinkage), a large τ lets it move to the least-squares fit.
  {/snippet}
</Widget>
