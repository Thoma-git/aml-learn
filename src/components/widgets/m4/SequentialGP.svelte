<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Area from '../../plot/Area.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { gaussSamples, gpPosterior, gpPosteriorCov, gram, infoGain, normals, rbf } from '../../../lib/math/gp';
  import { rng } from '../../../lib/math/rng';

  /**
   * M4.12 sequential GP lab. A candidate input x_t (handle) and its observed value y_t (second handle, by
   * default the hidden f(x_t) plus noise) give a preview: before (dashed mean, grey band) and after (solid
   * mean, vermilion band). The σ strip shows that the new band does not depend on y_t. Lower panels: posterior
   * vs prior covariance with x_t, information gain per candidate, and three evaluation strategies.
   */
  const ELL = 0.8;
  const SN2 = 0.2;
  const k = rbf(ELL, 1);
  const GRID = Array.from({ length: 161 }, (_, i) => -4 + i / 20);
  const HIDDEN = gaussSamples(GRID.map(() => 0), gram(k, GRID), normals(1, GRID.length, 25))![0]!;
  const hidden = (x: number) => {
    const u = Math.min(Math.max((x + 4) * 20, 0), GRID.length - 1.001);
    const i = Math.floor(u);
    return HIDDEN[i]! * (1 - (u - i)) + HIDDEN[i + 1]! * (u - i);
  };
  const noiseSrc = rng(41);
  const START: [number, number][] = [
    [-3, hidden(-3) + 0.2],
    [-2, hidden(-2) - 0.3],
    [0.5, hidden(0.5) + 0.1],
  ];

  let obs = $state<[number, number][]>([...START]);
  let xt = $state(2.2);
  let yt = $state(hidden(2.2));
  let follow = $state(true);
  let panel = $state<'cov' | 'info' | 'strat'>('cov');
  $effect(() => {
    if (follow) yt = hidden(xt);
  });

  const xs = $derived(obs.map((o) => o[0]));
  const ys = $derived(obs.map((o) => o[1]));
  const before = $derived(gpPosterior(k, xs, ys, SN2, GRID));
  const after = $derived(gpPosterior(k, [...xs, xt], [...ys, yt], SN2, GRID));
  const band = (p: { mean: number[]; varF: number[] }, s: 1 | -1) => p.mean.map((m, i) => m + s * 2 * Math.sqrt(p.varF[i]!));
  const postCov = $derived(gpPosteriorCov(k, xs, SN2, [...GRID, xt]).map((r) => r[GRID.length]!).slice(0, GRID.length));
  const gains = $derived(before.varF.map((v) => 0.5 * Math.log(1 + v / SN2)));
  const bestI = $derived(gains.indexOf(Math.max(...gains)));
  const pAt = $derived(gpPosterior(k, xs, ys, SN2, [xt]));
  const repeats = $derived(xs.filter((x) => Math.abs(x - xt) < 1e-9).length);
  const total = $derived(infoGain(k, xs, SN2));

  function commit() {
    obs = [...obs, [xt, yt]];
    if (follow) yt = hidden(xt) + Math.sqrt(SN2) * noiseSrc.normal();
  }
  // cumulative information, κ = σ_n² = 1, for three strategies (ℓ = 1)
  const k1 = rbf(1, 1);
  const T = Array.from({ length: 10 }, (_, i) => i + 1);
  const STRATS = [
    { name: 'uncorrelated inputs', pts: T.map((t) => [t, infoGain(k1, Array.from({ length: t }, (_, i) => i * 100), 1)] as [number, number]) },
    { name: 'grid, spacing ℓ/2', pts: T.map((t) => [t, infoGain(k1, Array.from({ length: t }, (_, i) => i * 0.5), 1)] as [number, number]) },
    { name: 'same input T times', pts: T.map((t) => [t, infoGain(k1, Array.from({ length: t }, () => 0), 1)] as [number, number]) },
  ];
  const sdAfter = $derived(after.varF.map(Math.sqrt));
  const sdBefore = $derived(before.varF.map(Math.sqrt));
</script>

<Widget
  title="Sequential GP lab: one evaluation at a time"
  onreset={() => {
    obs = [...START];
    xt = 2.2;
    follow = true;
    yt = hidden(2.2);
    panel = 'cov';
  }}
>
  <Plot x={[-4, 4]} y={[-3, 3]} width={760} height={330} xLabel="x" yLabel="f(x)" label="GP before and after one new observation, with draggable input and value">
    <Area xs={GRID} lower={band(before, -1)} upper={band(before, 1)} concept="muted" opacity={0.14} />
    <Area xs={GRID} lower={band(after, -1)} upper={band(after, 1)} concept="post" opacity={0.18} />
    <Line points={GRID.map((x, i) => [x, before.mean[i]!] as [number, number])} concept="muted" width={2} dash="6 4" />
    <Line points={GRID.map((x, i) => [x, after.mean[i]!] as [number, number])} concept="post" width={2.6} />
    <Line points={[[-3.95, 2.75]]} concept="post" label="after (solid, vermilion band)" />
    <Line points={[[-3.95, 2.35]]} concept="muted" label="before (dashed, grey band)" />
    <Dots points={obs} concept="data" r={4.5} />
    <Line points={[[xt, -3], [xt, 3]]} concept="est" width={1} dash="2 3" />
    <Handle bind:x={xt} y={-2.7} axis="x" concept="est" label="next input x_t" valuetext={`x_t = ${xt.toFixed(2)}`} step={[0.05, 1]} />
    <Handle bind:x={xt} bind:y={yt} axis="y" concept="data" label="observed value y_t" valuetext={`y_t = ${yt.toFixed(2)}`} step={[0.05, 0.05]} onchange={() => (follow = false)} />
  </Plot>
  <Plot x={[-4, 4]} y={[0, 1.05]} width={760} height={110} margin={{ top: 6, right: 18, bottom: 26, left: 48 }} yTicks={2} label="Posterior standard deviation before and after the new observation">
    <Line points={GRID.map((x, i) => [x, sdBefore[i]!] as [number, number])} concept="muted" width={1.8} dash="6 4" />
    <Line points={GRID.map((x, i) => [x, sdAfter[i]!] as [number, number])} concept="post" width={2.2} />
    <Line points={[[-3.95, 0.92]]} concept="post" label="σ_t(x) – drag y_t: this line does not move" />
  </Plot>

  <div class="mt-3">
    {#if panel === 'cov'}
      <Plot x={[-4, 4]} y={[-0.15, 1.05]} width={760} height={200} xLabel="x" label="Prior kernel and posterior covariance with the new input">
        <Area xs={GRID} lower={postCov.map((c) => Math.min(c, 0))} upper={GRID.map(() => 0)} concept="post" opacity={0.35} />
        <Line points={GRID.map((x) => [x, k(x, xt)] as [number, number])} concept="prior" width={1.8} dash="6 4" />
        <Line points={GRID.map((x, i) => [x, postCov[i]!] as [number, number])} concept="post" width={2.2} />
        <Line points={[[-3.95, 0.92]]} concept="prior" label="prior kernel k(x, x_t)" />
        <Line points={[[-3.95, 0.72]]} concept="post" label="posterior covariance k_t−1(x, x_t) – the mean moves by this × surprise" />
      </Plot>
    {:else if panel === 'info'}
      <Plot x={[-4, 4]} y={[0, 1.4]} width={760} height={200} xLabel="candidate x" label="Information gain of one more evaluation at each candidate input">
        <Area xs={GRID} lower={GRID.map(() => 0)} upper={gains} concept="lik" opacity={0.3} />
        <Line points={GRID.map((x, i) => [x, gains[i]!] as [number, number])} concept="lik" width={2} />
        <Dots points={[[GRID[bestI]!, gains[bestI]!]]} concept="lik" r={5} />
        <Line points={[[-3.95, 1.3]]} concept="lik" label="½ log(1 + σ²_t−1(x)/σ_n²) in nats" />
      </Plot>
    {:else}
      <Plot x={[1, 10]} y={[0, 3.8]} width={760} height={200} xLabel="number of evaluations T" yLabel="I(y₁:T; f)" label="Cumulative information of three evaluation strategies">
        {#each STRATS as s, i (s.name)}
          <Line points={s.pts} concept="lik" width={2} dash={i === 1 ? '6 4' : i === 2 ? '2 3' : undefined} label={`${s.name}: ${s.pts.at(-1)![1].toFixed(2)}`} labelDx={-160} labelDy={i === 2 ? 14 : -10} />
          <Dots points={s.pts} concept="lik" r={2.5} />
        {/each}
      </Plot>
    {/if}
  </div>

  {#snippet controls()}
    <button type="button" onclick={commit} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Evaluate here</button>
    <button type="button" onclick={() => ((xt = GRID[bestI]!), (follow = true))} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Greedy: most uncertain input</button>
    <button type="button" onclick={() => (obs = [...START])} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Start again</button>
    <Segmented label="Lower panel" bind:value={panel} options={[{ value: 'cov', label: 'covariance' }, { value: 'info', label: 'information gain' }, { value: 'strat', label: 'strategies' }]} />
  {/snippet}
  {#snippet caption()}
    RBF kernel, ℓ = {ELL}, σ_f = 1, σ_n² = {SN2}. At x_t the GP predicts {pAt.mean[0]!.toFixed(2)} with variance p = {pAt.varF[0]!.toFixed(3)}; the measurement y_t = {yt.toFixed(2)}
    {follow ? '(drawn from the hidden function plus noise)' : '(dragged by hand)'}. Precisions add: the new variance at x_t is (1/p + 1/σ_n²)⁻¹ =
    {(1 / (1 / Math.max(pAt.varF[0]!, 1e-12) + 1 / SN2)).toFixed(3)}{repeats ? `; x_t has already been evaluated ${repeats} time${repeats > 1 ? 's' : ''}` : ''}. Information
    collected so far: {total.toFixed(2)} nats. Where the posterior covariance is negative (shaded), a surprise above the prediction lowers the mean.
  {/snippet}
</Widget>
