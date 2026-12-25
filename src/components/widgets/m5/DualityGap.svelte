<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Area from '../../plot/Area.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Segmented from '../../plot/Segmented.svelte';

  /**
   * M5.3–M5.4: primal value p* (dashed) against the dual function θ(α). Every θ(α) is a lower bound;
   * with Slater the best one reaches p*. Presets: two worked examples, Slater failing (the gap closes only
   * as α → ∞) and a convex problem without Slater that keeps a real gap.
   */
  type Key = 'sq' | 'kkt' | 'limit' | 'gap';
  interface Preset {
    label: string;
    problem: string;
    f?: (x: number) => number;
    feasible?: (x: number) => boolean;
    xd?: [number, number];
    yd?: [number, number];
    theta: (a: number) => number;
    ad: [number, number];
    td: [number, number];
    p: number;
    xstar?: number;
    astar: number | null;
    note: string;
  }
  const P: Record<Key, Preset> = {
    sq: {
      label: 'min x² s.t. x ≥ 1',
      problem: 'f(x) = x², constraint 1 − x ≤ 0',
      f: (x) => x * x,
      feasible: (x) => x >= 1,
      xd: [-2, 3],
      yd: [0, 6],
      theta: (a) => a - (a * a) / 4,
      ad: [0, 6],
      td: [-3, 2],
      p: 1,
      xstar: 1,
      astar: 2,
      note: 'θ(α) = α − α²/4 peaks at α* = 2 with θ(2) = 1 = p*: no gap. Slater holds (x = 2 is strictly feasible).',
    },
    kkt: {
      label: 'min (x − 3)² s.t. x ≤ 1',
      problem: 'f(x) = (x − 3)², constraint x − 1 ≤ 0',
      f: (x) => (x - 3) ** 2,
      feasible: (x) => x <= 1,
      xd: [-1, 5],
      yd: [0, 10],
      theta: (a) => 2 * a - (a * a) / 4,
      ad: [0, 10],
      td: [-6, 6],
      p: 4,
      xstar: 1,
      astar: 4,
      note: 'θ(α) = 2α − α²/4 peaks at α* = 4 with θ(4) = 4 = p*; α* = 4 is the force of the wall x = 1.',
    },
    limit: {
      label: 'Slater fails: min x s.t. x² ≤ 0',
      problem: 'f(x) = x, constraint x² ≤ 0: only x = 0 is feasible',
      f: (x) => x,
      feasible: (x) => Math.abs(x) < 0.02,
      xd: [-2, 2],
      yd: [-2, 2],
      theta: (a) => -1 / (4 * Math.max(a, 1e-9)),
      ad: [0, 20],
      td: [-1, 0.3],
      p: 0,
      xstar: 0,
      astar: null,
      note: 'θ(α) = −1/(4α) creeps up to p* = 0 but never reaches it: sup θ = p*, yet no α attains it, and KKT has no solution at x* = 0.',
    },
    gap: {
      label: 'a real gap: min e^(−x) s.t. x²/y ≤ 0',
      problem: 'f(x, y) = e^(−x) on y > 0, constraint x²/y ≤ 0: only x = 0 is feasible, so p* = 1',
      theta: () => 0,
      ad: [0, 10],
      td: [-0.5, 1.5],
      p: 1,
      astar: null,
      note: 'θ(α) = 0 for every α ≥ 0 (let x → ∞ with y = x³): d* = 0 < 1 = p*. Convex, but no strictly feasible point – and a duality gap of 1.',
    },
  };
  let key = $state<Key>('sq');
  const cur = $derived(P[key]);
  let a = $state(0.8);
  $effect(() => {
    void key;
    a = cur.ad[0] + 0.12 * (cur.ad[1] - cur.ad[0]) + 0.01;
  });
  const AS = $derived(Array.from({ length: 201 }, (_, i) => cur.ad[0] + ((cur.ad[1] - cur.ad[0]) * i) / 200).filter((v) => key !== 'limit' || v > 0.02));
  const XS = $derived(cur.xd ? Array.from({ length: 201 }, (_, i) => cur.xd![0] + ((cur.xd![1] - cur.xd![0]) * i) / 200) : []);
  const th = $derived(cur.theta(a));
</script>

<Widget name="duality-gap" state={{ key, a }} title="Weak and strong duality: the dual function bounds the primal value from below" onreset={() => (key = 'sq')}>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">primal: {cur.problem}</p>
      {#if cur.f && cur.xd && cur.yd}
        <Plot x={cur.xd} y={cur.yd} width={460} height={300} xLabel="x" label="Primal objective with the feasible set shaded">
          <Area xs={XS} lower={XS.map(() => cur.yd![0])} upper={XS.map((x) => (cur.feasible!(x) ? cur.yd![1] : cur.yd![0]))} concept="constraint" opacity={0.14} />
          <Line points={XS.map((x) => [x, cur.f!(x)] as [number, number])} concept="est" width={2.4} />
          <Line points={[[cur.xd[0], cur.p], [cur.xd[1], cur.p]]} concept="muted" width={1.2} dash="5 4" label="p*" labelDx={-24} labelDy={-8} />
          <Dots points={[[cur.xstar ?? 0, cur.p]]} concept="est" r={5} />
        </Plot>
      {:else}
        <p class="flex h-[260px] items-center justify-center rounded border border-dashed border-border p-4 text-center text-sm text-muted">
          Two variables: f(x, y) = e^(−x) on y &gt; 0 with x²/y ≤ 0. The constraint forces x = 0, so every feasible point has f = 1: p* = 1.
        </p>
      {/if}
    </div>
    <div>
      <p class="mb-1 text-center text-sm">dual function θ(α) = inf L(α, ·); drag α</p>
      <Plot x={cur.ad} y={cur.td} width={460} height={300} xLabel="multiplier α ≥ 0" label="Dual function and the primal optimum value">
        <Area xs={AS} lower={AS.map(() => cur.td[0])} upper={AS.map((v) => cur.theta(v))} concept="lik" opacity={0.1} />
        <Line points={AS.map((v) => [v, cur.theta(v)] as [number, number])} concept="lik" width={2.4} />
        <Line points={[[cur.ad[0], cur.p], [cur.ad[1], cur.p]]} concept="muted" width={1.2} dash="5 4" label="p*" labelDx={-24} labelDy={-8} />
        {#if cur.astar !== null}
          <Dots points={[[cur.astar, cur.theta(cur.astar)]]} concept="lik" r={4} hollow />
        {/if}
        <Line points={[[a, th], [a, cur.p]]} concept="post" width={3} opacity={0.6} />
        <Handle bind:x={a} y={th} axis="x" concept="lik" label="multiplier α" valuetext={`α = ${a.toFixed(2)}, θ(α) = ${th.toFixed(3)}`} bounds={{ x: [cur.ad[0] + 0.02, cur.ad[1]] }} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Problem" bind:value={key} options={(Object.keys(P) as Key[]).map((k) => ({ value: k, label: P[k].label }))} />
  {/snippet}
  {#snippet caption()}
    At α = {a.toFixed(2)}: θ(α) = <span class="font-mono">{th.toFixed(3)}</span> ≤ p* = {cur.p}, a gap of {(cur.p - th).toFixed(3)} (vermilion bar). {cur.note}
  {/snippet}
</Widget>
