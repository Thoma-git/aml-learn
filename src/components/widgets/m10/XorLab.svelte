<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Arrow from '../../plot/Arrow.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Region from '../../plot/Region.svelte';
  import DensityShade from '../../plot/DensityShade.svelte';
  import Heatmap from '../../plot/Heatmap.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { XOR } from '../../../lib/data/m10';
  import { collapse, forward, numRank, randomNet, singularValues, type Act } from '../../../lib/math/nn';
  import { contour, type P2 } from '../../../lib/math/svm';

  /**
   * M10.1 (EN.10): (1) XOR lab – two hidden step units, each a draggable line (its arrow points to the side where the
   * unit outputs 1), the points' images in the feature space (z₁, z₂) and a draggable output line there; with the
   * hidden layer switched off a single line in the input plane has to do the job. (2) Collapse – a stack of linear
   * layers ℝ⁶ → … → ℝ⁶ multiplies out to one matrix W̃ whose rank is at most the narrowest width; the first output over
   * the plane of the first two inputs stays a plane (straight, evenly spaced contours) until ReLU is switched on.
   */
  let tab = $state<'xor' | 'collapse'>('xor');
  let hidden = $state(true);
  // unit lines through two handles each (defaults: the exam's weights)
  const DEF = {
    p1: [1.6, 0.6] as P2,
    q1: [-0.6, -1.6] as P2,
    p2: [-1.6, -0.6] as P2,
    q2: [0.6, 1.6] as P2,
    po: [-0.3, 0.8] as P2,
    qo: [0.8, -0.3] as P2,
    pi: [-1.7, -0.3] as P2,
    qi: [0.3, 1.7] as P2,
  };
  let p1 = $state<P2>([...DEF.p1]);
  let q1 = $state<P2>([...DEF.q1]);
  let p2 = $state<P2>([...DEF.p2]);
  let q2 = $state<P2>([...DEF.q2]);
  let po = $state<P2>([...DEF.po]);
  let qo = $state<P2>([...DEF.qo]);
  let pi = $state<P2>([...DEF.pi]);
  let qi = $state<P2>([...DEF.qi]);

  /** w = (q − p) turned by +90°, b = −wᵀp, scaled so that the larger weight has size 1 */
  const unit = (p: P2, q: P2) => {
    const w: P2 = [-(q[1] - p[1]), q[0] - p[0]];
    const s = Math.max(Math.abs(w[0]), Math.abs(w[1]), 1e-9);
    return { w: [w[0] / s, w[1] / s] as P2, b: -(w[0] * p[0] + w[1] * p[1]) / s };
  };
  const step = (a: number) => (a < 0 ? 0 : 1);
  const u1 = $derived(unit(p1, q1));
  const u2 = $derived(unit(p2, q2));
  const uo = $derived(unit(po, qo));
  const ui = $derived(unit(pi, qi));
  const feat = (x: P2): P2 => [step(u1.w[0] * x[0] + u1.w[1] * x[1] + u1.b), step(u2.w[0] * x[0] + u2.w[1] * x[1] + u2.b)];
  const out = (x: P2) => {
    if (!hidden) return ui.w[0] * x[0] + ui.w[1] * x[1] + ui.b;
    const z = feat(x);
    return uo.w[0] * z[0] + uo.w[1] * z[1] + uo.b;
  };
  const pts = $derived(XOR.map((p) => ({ ...p, z: feat(p.x), ok: (out(p.x) >= 0 ? 'B' : 'A') === p.cls })));
  const correct = $derived(pts.filter((p) => p.ok).length);
  // feature-space images: spread points that land on the same corner
  const featPts = $derived(
    pts.map((p, i) => {
      const same = pts.filter((q) => q.z[0] === p.z[0] && q.z[1] === p.z[1]);
      const k = same.indexOf(pts[i]!);
      const off = same.length > 1 ? (k - (same.length - 1) / 2) * 0.13 : 0;
      return { ...p, at: [p.z[0] + off, p.z[1] - off] as P2, shared: same.length };
    }),
  );
  /** long segment along the line through p and q (clipped by the plot) */
  const longLine = (p: P2, q: P2): P2[] => {
    const d: P2 = [q[0] - p[0], q[1] - p[1]];
    return [
      [p[0] - 20 * d[0], p[1] - 20 * d[1]],
      [q[0] + 20 * d[0], q[1] + 20 * d[1]],
    ];
  };
  const normalArrow = (p: P2, q: P2, len: number): [P2, P2] => {
    const m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const w: P2 = [-(q[1] - p[1]), q[0] - p[0]];
    const n = Math.hypot(w[0], w[1]) || 1;
    return [m, [m[0] + (len * w[0]) / n, m[1] + (len * w[1]) / n]];
  };
  /** the part of the box [lo, hi]² where wᵀx + b ≥ 0 (Sutherland–Hodgman against one half-plane) */
  const halfPlane = (w: P2, b: number, lo: number, hi: number): P2[] => {
    const box: P2[] = [
      [lo, lo],
      [hi, lo],
      [hi, hi],
      [lo, hi],
    ];
    const f = (p: P2) => w[0] * p[0] + w[1] * p[1] + b;
    const res: P2[] = [];
    box.forEach((p, i) => {
      const q = box[(i + 1) % 4]!;
      const fp = f(p);
      const fq = f(q);
      if (fp >= 0) res.push(p);
      if (fp >= 0 !== fq >= 0) {
        const t = fp / (fp - fq);
        res.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    });
    return res;
  };
  const f2 = (v: number) => (Math.abs(v) < 0.005 ? '0' : v.toFixed(2).replace('-', '−'));
  const term = (v: number, s: string) => `${v < 0 ? ' − ' : ' + '}${Math.abs(v).toFixed(2)}${s}`;
  const eq = (u: { w: P2; b: number }, a: string, b: string) => `${f2(u.w[0])}·${a}${term(u.w[1], `·${b}`)}${term(u.b, '')}`;
  const pt = (x: P2) => `(${x.map((v) => String(v).replace('-', '−')).join(', ')})`;

  // collapse tab
  let layers = $state(2);
  let widths = $state([5, 3, 4, 4]);
  let relu = $state(false);
  let seed = $state(3);
  const dims = $derived([6, ...widths.slice(0, layers).map((w) => Math.round(w)), 6]);
  const net = $derived(randomNet(dims, dims.slice(1).map((_, i) => (relu && i < dims.length - 2 ? 'relu' : 'id') as Act), seed));
  const lin = $derived(collapse({ ...net, acts: net.acts.map(() => 'id' as Act) }));
  const sv = $derived(singularValues(lin.W));
  const rank = $derived(numRank(sv));
  const G = Array.from({ length: 61 }, (_, i) => -2 + i * (4 / 60));
  const surface = $derived(G.map((t) => G.map((s) => forward(net, [s, t, 0, 0, 0, 0]).z.at(-1)![0]!)));
  const sMin = $derived(Math.min(...surface.flat()));
  const sMax = $derived(Math.max(...surface.flat()));
  const LEVELS = $derived(Array.from({ length: 9 }, (_, k) => sMin + ((k + 1) * (sMax - sMin)) / 10));
  const contours = $derived(LEVELS.map((l) => contour(surface, G, G, l)));
</script>

<Widget
  title={tab === 'xor' ? 'XOR: one line fails, a hidden layer succeeds' : 'Without activations, depth collapses to one matrix'}
  onreset={() => {
    tab = 'xor';
    hidden = true;
    p1 = [...DEF.p1];
    q1 = [...DEF.q1];
    p2 = [...DEF.p2];
    q2 = [...DEF.q2];
    po = [...DEF.po];
    qo = [...DEF.qo];
    pi = [...DEF.pi];
    qi = [...DEF.qi];
    layers = 2;
    widths = [5, 3, 4, 4];
    relu = false;
    seed = 3;
  }}
>
  {#if tab === 'xor'}
    <div class="grid gap-4 md:grid-cols-2">
      <div>
        <p class="mb-1 text-center text-sm">input plane (x₁, x₂) · shaded: output says B</p>
        <Plot x={[-2, 2]} y={[-2, 2]} width={420} height={420} xLabel="x₁" yLabel="x₂" label="The four XOR points in the input plane with the hidden units' lines and the decision region">
          {#if hidden}
            <DensityShade f={(a, b) => (out([a, b]) >= 0 ? 1 : 0)} n={80} levels={1} fill="var(--c-est)" maxOpacity={0.16} />
            <Line points={longLine(p1, q1)} concept="muted" width={1.8} />
            <Line points={longLine(p2, q2)} concept="muted" width={1.8} dash="7 4" />
            <Arrow from={normalArrow(p1, q1, 0.45)[0]} to={normalArrow(p1, q1, 0.45)[1]} concept="muted" width={1.6} label="z₁ = 1" />
            <Arrow from={normalArrow(p2, q2, 0.45)[0]} to={normalArrow(p2, q2, 0.45)[1]} concept="muted" width={1.6} dash="4 3" label="z₂ = 1" />
            <Handle bind:x={p1[0]} bind:y={p1[1]} concept="muted" label="unit 1, first point" bounds={{ x: [-2, 2], y: [-2, 2] }} step={[0.05, 0.05]} r={6} />
            <Handle bind:x={q1[0]} bind:y={q1[1]} concept="muted" label="unit 1, second point" bounds={{ x: [-2, 2], y: [-2, 2] }} step={[0.05, 0.05]} r={6} />
            <Handle bind:x={p2[0]} bind:y={p2[1]} concept="muted" label="unit 2, first point" shape="square" bounds={{ x: [-2, 2], y: [-2, 2] }} step={[0.05, 0.05]} r={6} />
            <Handle bind:x={q2[0]} bind:y={q2[1]} concept="muted" label="unit 2, second point" shape="square" bounds={{ x: [-2, 2], y: [-2, 2] }} step={[0.05, 0.05]} r={6} />
          {:else}
            <Region points={halfPlane(ui.w, ui.b, -2, 2)} concept="est" fillOpacity={0.16} strokeWidth={0} />
            <Line points={longLine(pi, qi)} concept="est" width={2.2} />
            <Arrow from={normalArrow(pi, qi, 0.45)[0]} to={normalArrow(pi, qi, 0.45)[1]} concept="est" width={1.6} label="B side" />
            <Handle bind:x={pi[0]} bind:y={pi[1]} concept="est" label="output line, first point" bounds={{ x: [-2, 2], y: [-2, 2] }} step={[0.05, 0.05]} r={6} />
            <Handle bind:x={qi[0]} bind:y={qi[1]} concept="est" label="output line, second point" bounds={{ x: [-2, 2], y: [-2, 2] }} step={[0.05, 0.05]} r={6} />
          {/if}
          {#each pts as p (p.x.join())}
            {#if !p.ok}<Dots points={[p.x]} concept="lik" r={11} hollow />{/if}
            <Dots points={[p.x]} concept="data" r={5.5} hollow={p.cls === 'B'} />
            <Line points={[p.x]} concept="muted" label={p.cls} labelDx={9} labelDy={-8} />
          {/each}
        </Plot>
      </div>
      {#if hidden}
        <div>
          <p class="mb-1 text-center text-sm">feature space (z₁, z₂) · shaded: output says B</p>
          <Plot x={[-0.4, 1.4]} y={[-0.4, 1.4]} width={420} height={420} xLabel="z₁" yLabel="z₂" xTickValues={[0, 1]} yTickValues={[0, 1]} label="The points' images in the feature space of the two hidden units, with the output line">
            <Region points={halfPlane(uo.w, uo.b, -0.4, 1.4)} concept="est" fillOpacity={0.16} strokeWidth={0} />
            <Line points={longLine(po, qo)} concept="est" width={2.2} />
            <Arrow from={normalArrow(po, qo, 0.2)[0]} to={normalArrow(po, qo, 0.2)[1]} concept="est" width={1.6} label="B side" />
            <Handle bind:x={po[0]} bind:y={po[1]} concept="est" label="output line, first point" bounds={{ x: [-0.4, 1.4], y: [-0.4, 1.4] }} step={[0.02, 0.02]} r={6} />
            <Handle bind:x={qo[0]} bind:y={qo[1]} concept="est" label="output line, second point" bounds={{ x: [-0.4, 1.4], y: [-0.4, 1.4] }} step={[0.02, 0.02]} r={6} />
            {#each featPts as p (p.x.join())}
              {#if !p.ok}<Dots points={[p.at]} concept="lik" r={11} hollow />{/if}
              <Dots points={[p.at]} concept="data" r={5.5} hollow={p.cls === 'B'} />
              <Line points={[p.at]} concept="muted" label={`${p.cls} ${pt(p.x)}`} labelDx={9} labelDy={-8} />
            {/each}
          </Plot>
        </div>
      {:else}
        <div class="flex items-center">
          <div class="space-y-2 text-sm">
            <p><strong>No hidden layer:</strong> the output is one line in the input plane.</p>
            <p>Both A points need w₁x₁ + w₂x₂ + b &lt; 0; adding the two conditions for (1, 1) and (−1, −1) gives 2b &lt; 0.</p>
            <p>Both B points need ≥ 0; adding the conditions for (1, −1) and (−1, 1) gives 2b ≥ 0. No line satisfies both, so at most 3 of the 4 points can be right.</p>
          </div>
        </div>
      {/if}
    </div>
  {:else}
    <div class="grid gap-4 md:grid-cols-[2fr_3fr]">
      <div class="space-y-2">
        <p class="min-h-[2.8em] text-center text-sm">
          {#if relu}With ReLU between the layers no single matrix describes the map; the product of the weights alone still has rank {rank}.{:else}All layers
            linear: the whole network is this one matrix (plus b̃).{/if}
        </p>
        <Heatmap matrix={lin.W} signed size={200} title={`W̃ = W${dims.length - 1}⋯W1 (6 × 6), rank ${rank}`} label={`The product of the weight matrices, a six by six matrix of rank ${rank}`} />
        <Plot x={[0.4, 6.6]} y={[0, Math.max(...sv) * 1.1]} width={300} height={160} xLabel="singular value no." yLabel="value" xTickValues={[1, 2, 3, 4, 5, 6]} yTicks={3} label="The six singular values of the product; the number of non-zero ones is its rank">
          {#each sv as s, k (k)}
            {#if s > 1e-9 * sv[0]!}
              <Region points={[[k + 0.7, 0], [k + 1.3, 0], [k + 1.3, s], [k + 0.7, s]]} concept="est" fillOpacity={0.7} strokeWidth={1.2} />
            {:else}
              <Line points={[[k + 1, 0]]} concept="muted" label="0" labelDx={-3} labelDy={-6} />
            {/if}
          {/each}
        </Plot>
      </div>
      <div>
        <p class="mb-1 text-center text-sm">first output over the plane of the first two inputs · contours at equal steps</p>
        <Plot x={[-2, 2]} y={[-2, 2]} width={420} height={400} xLabel="x₁" yLabel="x₂" label="Contour lines of the network's first output over two inputs; straight and evenly spaced for a linear network">
          {#each contours as segs, k (k)}
            {#each segs as s, m (m)}
              <Line points={s} concept="est" width={1.4} />
            {/each}
          {/each}
        </Plot>
      </div>
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={tab} options={[{ value: 'xor', label: 'XOR lab' }, { value: 'collapse', label: 'collapse of linear layers' }]} />
    {#if tab === 'xor'}
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={hidden} /> hidden layer of two step units</label>
    {:else}
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-3">
        <Slider label="hidden layers" bind:value={layers} min={1} max={4} step={1} format={(v) => String(Math.round(v))} />
        {#each widths.slice(0, layers) as _, i (i)}
          <Slider label={`width of layer ${i + 1}`} bind:value={() => widths[i]!, (v) => (widths[i] = v)} min={1} max={6} step={1} format={(v) => String(Math.round(v))} />
        {/each}
      </div>
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={relu} /> ReLU between the layers</label>
      <button type="button" onclick={() => (seed += 1)} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">New random weights</button>
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if tab === 'xor'}
      {#if hidden}
        Hidden units: z₁ = step({eq(u1, 'x₁', 'x₂')}), z₂ = step({eq(u2, 'x₁', 'x₂')}). Output: {eq(uo, 'z₁', 'z₂')} – class B if ≥ 0.
        <strong>{correct} of 4</strong> correct. The hidden layer sends the two A points to the same corner (0, 0) and the B points to
        (1, 0) and (0, 1), where one line separates them. Drag the round or square handles to move a unit's line; the arrow points to the
        side where the unit outputs 1.
      {:else}
        Output line {eq(ui, 'x₁', 'x₂')}: <strong>{correct} of 4</strong> correct. Drag the handles: no position gets all four right.
      {/if}
    {:else}
      Widths 6 → {dims.slice(1, -1).join(' → ')} → 6. {#if relu}With ReLU the contours bend and their spacing changes: the function is
        piecewise linear, no longer one plane.{:else}All layers linear: the network is the single affine map W̃x + b̃. Its contours are
        straight, parallel and evenly spaced – a plane – and rank W̃ = {rank} ≤ the narrowest width, {Math.min(...dims)}.{/if}
    {/if}
  {/snippet}
</Widget>
