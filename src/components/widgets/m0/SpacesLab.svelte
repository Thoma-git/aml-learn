<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Region from '../../plot/Region.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { LEAVES, MERGES } from '../../../lib/data/m0';
  import { treeDistance, triangleFromSides } from '../../../lib/math/foundations';

  /**
   * M0.1: (1) the nested classes topological ⊃ metrizable ⊃ metric ⊃ Euclidean; choosing a level shows what it adds and
   * an example. (2) An ultrametric from a hierarchy: the distance of two leaves is the height at which they first
   * meet; any three leaves form an isosceles triangle whose two longest sides are equal.
   */
  type Level = 'top' | 'metrizable' | 'metric' | 'euclid';
  const LEVELS: { id: Level; name: string; adds: string; axioms: string[]; example: string }[] = [
    {
      id: 'top',
      name: 'topological space (X, J)',
      adds: 'neighbourhoods: which points are close, without saying how close',
      axioms: ['X and ∅ belong to J', 'finite intersections of members of J belong to J', 'arbitrary unions of members of J belong to J'],
      example: 'X = {0, 1} with J = {∅, {1}, {0, 1}}: a topology that no distance produces, since 1 has a neighbourhood that misses 0 but not the other way round.',
    },
    {
      id: 'metrizable',
      name: 'metrizable space',
      adds: 'the neighbourhoods are the open balls of some distance – but no distance is fixed',
      axioms: ['a topological space', 'some metric d generates J: the open sets are the unions of balls {y : d(x, y) < r}'],
      example: 'the open intervals of the real line: |a − b| generates them, and so does min(1, |a − b|) – same neighbourhoods, different distances.',
    },
    {
      id: 'metric',
      name: 'metric space (X, d)',
      adds: 'a distance: how far apart two points are',
      axioms: ['d(x, y) ≥ 0', 'd(x, y) = 0 exactly when x = y', 'd(x, y) = d(y, x)', 'd(x, z) ≤ d(x, y) + d(y, z) (triangle inequality)'],
      example: 'the Manhattan distance |x₁ − y₁| + |x₂ − y₂| in the plane, which no scalar product produces (it breaks the parallelogram law), or an ultrametric from a hierarchy (second tab).',
    },
    {
      id: 'euclid',
      name: 'Euclidean vector space',
      adds: 'a scalar product: angles and lengths, and the distance ‖x − y‖',
      axioms: ['vector space: adding and scaling', 'φ(x₁ + x₂, y) = φ(x₁, y) + φ(x₂, y), φ(αx, y) = αφ(x, y)', 'φ(x, y) = φ(y, x)', 'φ(x, x) > 0 for x ≠ 0; norm ‖x‖ = √φ(x, x)'],
      example: 'ℝᵈ with the dot product xᵀy – and, implicitly, the feature spaces of kernels.',
    },
  ];
  let tab = $state<'levels' | 'ultra'>('levels');
  let level = $state<Level>('metric');
  const idx = $derived(LEVELS.findIndex((l) => l.id === level));

  // ultrametric tab
  let picked = $state<string[]>(['cat', 'dog', 'trout']);
  const toggle = (w: string) => {
    if (picked.includes(w)) picked = picked.filter((p) => p !== w);
    else picked = [...picked.slice(-2), w];
  };
  const LX = Object.fromEntries(LEAVES.map((w, i) => [w, i]));
  // dendrogram layout: x of a cluster = mean x of its leaves
  const cx = (leaves: string[]) => leaves.reduce((s, w) => s + LX[w]!, 0) / leaves.length;
  const sides = $derived.by(() => {
    if (picked.length < 3) return null;
    const [a, b, c] = picked as [string, string, string];
    return { ab: treeDistance(MERGES, a, b), bc: treeDistance(MERGES, b, c), ca: treeDistance(MERGES, c, a) };
  });
  const tri = $derived(sides ? triangleFromSides(sides.bc, sides.ca, sides.ab) : null);
  const MAXH = 5.4;
</script>

<Widget
  title={tab === 'levels' ? 'From neighbourhoods to scalar products' : 'An ultrametric: every triangle is isosceles'}
  onreset={() => {
    tab = 'levels';
    level = 'metric';
    picked = ['cat', 'dog', 'trout'];
  }}
>
  {#if tab === 'levels'}
    <div class="grid gap-4 md:grid-cols-[1fr_1fr]">
      <svg viewBox="0 0 380 300" class="block h-auto w-full max-w-[460px] font-sans" role="group" aria-label="Nested classes of spaces">
        {#each LEVELS as l, k (l.id)}
          <g
            role="button"
            tabindex="0"
            aria-pressed={level === l.id}
            class="cursor-pointer outline-none [&:focus-visible>rect]:stroke-[var(--focus)]"
            onclick={() => (level = l.id)}
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                level = l.id;
              }
            }}
          >
            <rect x={10 + k * 32} y={10 + k * 40} width={360 - k * 64} height={280 - k * 70} rx="16" fill={k <= idx ? `color-mix(in srgb, var(--c-constraint) ${8 + k * 8}%, var(--surface))` : 'var(--surface)'} stroke={level === l.id ? 'var(--c-constraint)' : 'var(--text-muted)'} stroke-width={level === l.id ? 3 : 1.2} />
            <text x={24 + k * 32} y={32 + k * 40} class="text-[13px] {level === l.id ? 'fill-[var(--c-constraint-ink)] font-semibold' : 'fill-[var(--text)]'}">{l.name}</text>
          </g>
        {/each}
      </svg>
      <div class="space-y-2 self-center text-sm">
        <p><strong>{LEVELS[idx]!.name}</strong> adds {LEVELS[idx]!.adds}.</p>
        <ul class="list-disc space-y-0.5 pl-5">
          {#each LEVELS[idx]!.axioms as ax (ax)}<li>{ax}</li>{/each}
        </ul>
        <p class="text-muted">Example: {LEVELS[idx]!.example}</p>
      </div>
    </div>
  {:else}
    <div class="grid gap-4 md:grid-cols-2">
      <div>
        <p class="mb-1 text-center text-sm">a hierarchy; click three leaves</p>
        <Plot x={[-0.6, 5.6]} y={[-0.9, MAXH]} width={420} height={300} xTickValues={[]} yLabel="merge height" label="Dendrogram of six animals; the distance of two leaves is the height where they meet">
          {#each MERGES as m (m.height)}
            {@const xl = cx(m.left)}
            {@const xr = cx(m.right)}
            {@const hl = MERGES.find((o) => o.height < m.height && [...o.left, ...o.right].length === m.left.length && m.left.every((w) => [...o.left, ...o.right].includes(w)))?.height ?? 0}
            {@const hr = MERGES.find((o) => o.height < m.height && [...o.left, ...o.right].length === m.right.length && m.right.every((w) => [...o.left, ...o.right].includes(w)))?.height ?? 0}
            <Line points={[[xl, hl], [xl, m.height], [xr, m.height], [xr, hr]]} concept="muted" width={1.8} />
          {/each}
          {#each LEAVES as w, i (w)}
            <Dots points={[[i, 0]]} concept={picked.includes(w) ? 'est' : 'data'} r={picked.includes(w) ? 7 : 5} hollow={!picked.includes(w)} />
            <Line points={[[i, 0]]} concept={picked.includes(w) ? 'est' : 'muted'} label={w} labelDx={-10} labelDy={20} />
          {/each}
        </Plot>
        <div class="mt-1 flex flex-wrap justify-center gap-1.5">
          {#each LEAVES as w (w)}
            <button type="button" aria-pressed={picked.includes(w)} onclick={() => toggle(w)} class="rounded-md border px-2 py-0.5 text-sm {picked.includes(w) ? 'border-[var(--c-est)] font-semibold text-c-est' : 'border-border'}">{w}</button>
          {/each}
        </div>
      </div>
      <div>
        <p class="mb-1 text-center text-sm">the three distances, drawn as a triangle</p>
        {#if sides && tri}
          <Plot x={[-0.5, 5.5]} y={[-0.5, 5]} width={360} height={300} xTickValues={[]} yTickValues={[]} bare label="Triangle with the three ultrametric distances as side lengths">
            <Region points={tri} concept="constraint" fillOpacity={0.15} strokeWidth={2} />
            <Line points={[tri[0]!]} concept="muted" label={picked[0]} labelDx={-28} labelDy={14} />
            <Line points={[tri[1]!]} concept="muted" label={picked[1]} labelDx={6} labelDy={14} />
            <Line points={[tri[2]!]} concept="muted" label={picked[2]} labelDx={-10} labelDy={-8} />
            <Line points={[[(tri[0]![0] + tri[1]![0]) / 2, 0]]} concept="constraint" label={String(sides.ab)} labelDx={-6} labelDy={18} />
            <Line points={[[(tri[1]![0] + tri[2]![0]) / 2, (tri[1]![1] + tri[2]![1]) / 2]]} concept="constraint" label={String(sides.bc)} labelDx={8} labelDy={0} />
            <Line points={[[(tri[0]![0] + tri[2]![0]) / 2, (tri[0]![1] + tri[2]![1]) / 2]]} concept="constraint" label={String(sides.ca)} labelDx={-26} labelDy={0} />
          </Plot>
        {:else}
          <p class="mt-20 text-center text-sm text-muted">Pick three leaves.</p>
        {/if}
      </div>
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={tab} options={[{ value: 'levels', label: 'kinds of space' }, { value: 'ultra', label: 'ultrametric tree' }]} />
  {/snippet}
  {#snippet caption()}
    {#if tab === 'levels'}
      Click a box or focus it and press Enter. Each inner class is a special case of the outer one: a scalar product gives a norm and a
      distance, a distance gives neighbourhoods (open balls).
    {:else if sides}
      d({picked[0]}, {picked[1]}) = {sides.ab}, d({picked[1]}, {picked[2]}) = {sides.bc}, d({picked[2]}, {picked[0]}) = {sides.ca}. The two largest are
      equal, so d(x, z) ≤ max(d(x, y), d(y, z)) holds for every order of the three – the strong triangle inequality.
    {:else}
      The distance of two leaves is the height at which their branches first meet.
    {/if}
  {/snippet}
</Widget>
