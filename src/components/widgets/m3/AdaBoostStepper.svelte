<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import DensityShade from '../../plot/DensityShade.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { discData } from '../../../lib/data/m3';
  import { adaRound, stumpPredict, type Round } from '../../../lib/math/ensembles';
  import type { P2 } from '../../../lib/math/svm';

  /**
   * M3.11 key widget: AdaBoost with decision stumps on a disc-shaped class. Each step fits one stump to the weighted
   * data (dot size ∝ weight), shows ε_b and α_b on the α–ε curve, the previous stump's error under the new weights
   * (exactly ½), the region sign(F_b) and the training error under the bound ∏Z_k. One label can be flipped to watch
   * its weight explode; shrinkage ν tames it.
   */
  const BASE = discData(50, 0, 4);
  const NOISY = BASE.x.reduce((b, p, i) => (Math.hypot(p[0] - 0.5, p[1] - 0.5) < Math.hypot(BASE.x[b]![0] - 0.5, BASE.x[b]![1] - 0.5) ? i : b), 0);
  let b = $state(1);
  let nu = $state(1);
  let flip = $state(false);
  const MAXR = 40;
  const y = $derived(BASE.y.map((v, i) => (flip && i === NOISY ? -v : v)));
  const rounds = $derived.by(() => {
    const out: Round[] = [];
    let w = BASE.x.map(() => 1 / BASE.x.length);
    for (let k = 0; k < MAXR; k++) {
      const r = adaRound(BASE.x, y, w, nu);
      out.push(r);
      w = r.w;
    }
    return out;
  });
  const cur = $derived(rounds[b - 1]!);
  const prevW = $derived(b >= 2 ? rounds[b - 2]!.w : BASE.x.map(() => 1 / BASE.x.length));
  const F = (p: P2, upto: number) => rounds.slice(0, upto).reduce((s, r) => s + r.alpha * stumpPredict(r.stump, p), 0);
  const trainErr = $derived(Array.from({ length: MAXR }, (_, k) => BASE.x.filter((p, i) => Math.sign(F(p, k + 1)) !== y[i]).length / BASE.x.length));
  const bound = $derived.by(() => {
    let z = 1;
    return rounds.map((r) => (z *= r.Z));
  });
  // weighted error of stump b under the weights after its own update (always ½ for ν = 1)
  const halfCheck = $derived(BASE.x.reduce((s, p, i) => s + (stumpPredict(cur.stump, p) !== y[i] ? cur.w[i]! : 0), 0));
  const sizeBin = (w: number) => {
    const rel = w * BASE.x.length;
    return rel < 0.5 ? 0 : rel < 1.5 ? 1 : rel < 3 ? 2 : rel < 6 ? 3 : 4;
  };
  const R = [2.6, 3.8, 5.4, 7.4, 10];
  const group = (cls: number, k: number) => BASE.x.filter((_, i) => y[i] === cls && sizeBin(prevW[i]!) === k);
  const stumpLine = $derived<P2[]>(cur.stump.f === 0 ? [[cur.stump.t, 0], [cur.stump.t, 1]] : [[0, cur.stump.t], [1, cur.stump.t]]);
  const ES = Array.from({ length: 97 }, (_, i) => 0.02 + i * 0.01);
  const noisyShare = $derived(rounds.slice(0, b).map((r, k) => [k + 1, r.w[NOISY]!] as [number, number]));
</script>

<Widget
  title="AdaBoost, one stump at a time"
  onreset={() => {
    b = 1;
    nu = 1;
    flip = false;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">round {b} · dot size = weight before this round · dashed = stump {b} · shaded: F<sub>{b}</sub> &gt; 0</p>
      <Plot x={[0, 1]} y={[0, 1]} width={520} height={480} xLabel="x₁" yLabel="x₂" label="Weighted training points, the current stump and the boosted decision region">
        <DensityShade f={(px, py) => (F([px, py], b) > 0 ? 1 : 0)} n={50} levels={1} fill="var(--c-est)" maxOpacity={0.2} />
        <Line points={stumpLine} concept="post" width={2.4} dash="7 4" />
        {#each [1, -1] as cls (cls)}
          {#each R as r, k (k)}
            <Dots points={group(cls, k)} concept="data" {r} hollow={cls < 0} />
          {/each}
        {/each}
        {#if flip}
          <Dots points={[BASE.x[NOISY]!]} concept="post" r={13} hollow />
        {/if}
      </Plot>
    </div>
    <div class="space-y-2">
      <Plot x={[0, 1]} y={[-1.6, 1.6]} width={360} height={180} xLabel="weighted error ε" yLabel="α" label="Learner weight alpha against weighted error, with the rounds so far">
        <Line points={[[0, 0], [1, 0]]} concept="muted" width={0.8} />
        <Line points={ES.map((e) => [e, 0.5 * Math.log((1 - e) / e)] as [number, number])} concept="muted" width={2} />
        <Dots points={rounds.slice(0, b).map((r) => [r.eps, r.alpha / nu] as [number, number])} concept="est" r={3.5} />
        <Dots points={[[cur.eps, cur.alpha / nu]]} concept="post" r={5.5} hollow />
      </Plot>
      <Plot x={[1, MAXR]} y={[0, 1]} width={360} height={180} xLabel="round" yLabel="training error" label="Training error by round under the bound product of Z">
        <Line points={bound.map((v, k) => [k + 1, v] as [number, number])} concept="muted" width={1.6} dash="5 4" />
        <Line points={[[MAXR * 0.6, bound[Math.round(MAXR * 0.6) - 1]!]]} concept="muted" label="bound ∏Z" labelDx={4} labelDy={-8} />
        <Line points={trainErr.slice(0, b).map((v, k) => [k + 1, v] as [number, number])} concept="est" width={2.4} />
        {#if flip}
          <Line points={noisyShare} concept="post" width={1.6} />
          <Line points={[noisyShare.at(-1)!]} concept="post" label="flipped point's weight share" labelDx={-150} labelDy={-8} />
        {/if}
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <button type="button" onclick={() => (b = Math.max(1, b - 1))} disabled={b <= 1} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Back</button>
    <button type="button" onclick={() => (b = Math.min(MAXR, b + 1))} disabled={b >= MAXR} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Fit the next stump</button>
    <button type="button" onclick={() => (b = MAXR)} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Run {MAXR} rounds</button>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={flip} /> flip one label (ringed point)</label>
    <Slider label="shrinkage ν" bind:value={nu} min={0.1} max={1} step={0.05} format={(v) => v.toFixed(2)} />
  {/snippet}
  {#snippet caption()}
    Round {b}: weighted error ε = <span class="font-mono">{cur.eps.toFixed(3)}</span>, α = ½ log((1 − ε)/ε) = {(cur.alpha / nu).toFixed(3)}{nu < 1 ? ` × ν = ${cur.alpha.toFixed(3)}` : ''}.
    Under the updated weights this stump's error is <span class="font-mono">{halfCheck.toFixed(3)}</span>{nu === 1 ? ' – exactly ½, a coin flip, so the next stump must differ' : ''}.
    Training error {(100 * trainErr[b - 1]!).toFixed(0)} %, bound ∏Z = {bound[b - 1]!.toFixed(3)}.
    {#if flip}The flipped point now carries {(cur.w[NOISY]! * 100).toFixed(1)} % of the total weight – {(cur.w[NOISY]! * BASE.x.length).toFixed(1)} times its fair share.{/if}
  {/snippet}
</Widget>
