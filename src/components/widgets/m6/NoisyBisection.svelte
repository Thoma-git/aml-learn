<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { GRAPH_K, GRAPH_POS, GRAPH_W } from '../../../lib/data/m6';
  import { bisectionCost, bisectionKey, exactBisection, noisyWeights, randomExchange, type Bisection } from '../../../lib/math/maxent';
  import { rng } from '../../../lib/math/rng';

  /**
   * M6.2: sparse minimum bisection on a 12-vertex weighted graph. Each run sees a noisy copy X of the true weights
   * and returns c⊥ = argmin R(c, X) (exactly, or by random vertex exchange). The list counts how often each
   * solution comes back: c⊥ is a random variable, and its distribution is the posterior the algorithm induces.
   */
  const RUNS = 150;
  const N = GRAPH_POS.length;
  let sigma = $state(0.02);
  let alg = $state<'exact' | 'exchange'>('exact');
  let seed = $state(1);
  let selected = $state(0);

  const best = exactBisection(GRAPH_W, GRAPH_K);
  const bestKey = bisectionKey(best);
  const parse = (key: string): Bisection => {
    const [a, b] = key.split('|');
    return { T: a!.split(',').map(Number), U: b!.split(',').map(Number) };
  };

  const tally = $derived.by(() => {
    const r = rng(1000 * seed + 17);
    const counts = new Map<string, number>();
    for (let i = 0; i < RUNS; i++) {
      const X = noisyWeights(GRAPH_W, sigma, r);
      const c = alg === 'exact' ? exactBisection(X, GRAPH_K) : randomExchange(X, GRAPH_K, r.uniform, 300);
      const k = bisectionKey(c);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const all = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    return { distinct: all.length, top: all.slice(0, 7).map(([key, n]) => ({ key, n, c: parse(key), cost: bisectionCost(GRAPH_W, parse(key)) })), hits: counts.get(bestKey) ?? 0 };
  });
  $effect(() => {
    if (selected >= tally.top.length) selected = 0;
  });
  const cur = $derived(tally.top[selected]?.c ?? best);
  const edges: [number, number][] = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) edges.push([i, j]);
  const maxW = Math.max(...GRAPH_W.flat());
  const pos = (i: number) => GRAPH_POS[i]!;
</script>

<Widget
  name="noisy-bisection"
  state={{ alg, hits: tally.hits }}
  title="An algorithm on noisy data returns a random solution"
  onreset={() => {
    sigma = 0.02;
    alg = 'exact';
    seed = 1;
    selected = 0;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[1fr_1fr]">
    <div>
      <p class="mb-1 text-center text-sm">graph G: edge weight falls with distance; cut edges of the selected solution drawn bold</p>
      <Plot x={[0, 6]} y={[0, 6]} width={440} height={420} bare margin={{ top: 10, right: 10, bottom: 10, left: 10 }} label="Weighted graph with the selected solution T and U">
        {#each edges as [i, j] (`${i}-${j}`)}
          <Line points={[pos(i), pos(j)]} concept="muted" width={0.5 + 2 * (GRAPH_W[i]![j]! / maxW)} opacity={0.12 + 0.3 * (GRAPH_W[i]![j]! / maxW)} />
        {/each}
        {#each cur.T as i (i)}
          {#each cur.U as j (j)}
            <Line points={[pos(i), pos(j)]} concept="post" width={2.2} dash="6 3" />
          {/each}
        {/each}
        <Dots points={GRAPH_POS.filter((_, i) => !cur.T.includes(i) && !cur.U.includes(i))} concept="data" r={4} hollow />
        <Dots points={cur.T.map(pos)} concept="est" r={8} />
        <Dots points={cur.U.map(pos)} concept="est" r={8} hollow />
        {#each GRAPH_POS as q, i (i)}
          <Line points={[[q[0] + 0.18, q[1] + 0.18]]} concept="muted" label={String(i)} labelDx={0} labelDy={0} />
        {/each}
      </Plot>
    </div>
    <div class="text-sm">
      <p class="mb-2 text-center">how often each solution c⊥ came back in {RUNS} runs ({tally.distinct} different ones)</p>
      <ol class="space-y-1.5">
        {#each tally.top as row, i (row.key)}
          <li>
            <button
              type="button"
              aria-pressed={selected === i}
              onclick={() => (selected = i)}
              class={`w-full rounded border px-2 py-1 text-left ${selected === i ? 'border-link bg-surface-2' : 'border-border hover:border-link'}`}
            >
              <span class="flex justify-between gap-2 font-mono text-xs">
                <span>T = {'{'}{row.c.T.join(', ')}{'}'}, U = {'{'}{row.c.U.join(', ')}{'}'}{row.key === bestKey ? ' ★' : ''}</span>
                <span>{row.n}×</span>
              </span>
              <span class="mt-1 block h-2 rounded bg-[var(--c-est)]" style={`width: ${(100 * row.n) / tally.top[0]!.n}%`}></span>
              <span class="mt-0.5 block text-xs text-muted">true cost R(c, G) = {row.cost.toFixed(3)}</span>
            </button>
          </li>
        {/each}
      </ol>
    </div>
  </div>
  {#snippet controls()}
    <Slider label="noise σ on the weights" bind:value={sigma} min={0} max={0.1} step={0.005} format={(v) => v.toFixed(3)} />
    <Segmented label="Algorithm" bind:value={alg} options={[{ value: 'exact', label: 'exact minimum' }, { value: 'exchange', label: 'random exchange' }]} />
    <button type="button" onclick={() => seed++} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Draw {RUNS} new instances</button>
  {/snippet}
  {#snippet caption()}
    Filled dots: T; ringed dots: U; |T| = |U| = {GRAPH_K}. ★ marks the minimiser for the noise-free weights (true cost {best.cost.toFixed(3)}); it came back {tally.hits} of
    {RUNS} times. With σ = 0 the exact minimum never moves, but random exchange still stops in different local minima. With noise even the exact minimiser jumps
    between the two diagonals of the square and their mixtures: c⊥ fluctuates, so the useful output is a distribution over solutions, not one solution.
  {/snippet}
</Widget>
