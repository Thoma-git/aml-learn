<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { labellings, realise, type Realiser, type ShatterClass } from '../../../lib/math/pac';
  import { DIAMOND } from '../../../lib/data/m8-figures';
  import type { P2 } from '../../../lib/math/svm';

  /**
   * M8.10 key widget: place k points and see all 2^k labellings – each realised by a concept of the class (drawn)
   * or impossible. Presets give a shattered set of size VC and a set of VC + 1 points that fails.
   */
  const VC: Record<ShatterClass, number> = { threshold: 1, interval: 2, rectangle: 4, halfplane: 3 };
  const NAMES: Record<ShatterClass, string> = { threshold: 'thresholds 1{x ≥ t}', interval: 'intervals', rectangle: 'axis-aligned rectangles', halfplane: 'half-planes' };
  const PRESETS: Record<ShatterClass, { good: P2[]; bad: P2[]; why: string }> = {
    threshold: { good: [[0.5, 0.5]], bad: [[0.3, 0.5], [0.7, 0.5]], why: 'a threshold labels everything right of t positive, so "left +, right −" is impossible.' },
    interval: { good: [[0.35, 0.5], [0.65, 0.5]], bad: [[0.25, 0.5], [0.5, 0.5], [0.75, 0.5]], why: 'an interval has no gaps, so "outer two +, middle −" is impossible.' },
    rectangle: {
      good: DIAMOND,
      bad: [[0.2, 0.5], [0.8, 0.5], [0.5, 0.82], [0.5, 0.18], [0.55, 0.45]],
      why: 'take a leftmost, rightmost, topmost and bottommost point; any fifth point lies in their bounding box, so "extremes +, that point −" is impossible.',
    },
    halfplane: {
      good: [[0.2, 0.25], [0.8, 0.25], [0.5, 0.8]],
      bad: [[0.25, 0.25], [0.75, 0.75], [0.25, 0.75], [0.75, 0.25]],
      why: 'four points in convex position cannot have one diagonal +, the other − (XOR); with one point inside the triangle of the others, the inner point cannot be − while the others are +.',
    },
  };
  let cls = $state<ShatterClass>('rectangle');
  let pts = $state<P2[]>(PRESETS.rectangle.good.map((p) => [...p] as P2));
  const oneD = $derived(cls === 'threshold' || cls === 'interval');
  // switching the class loads its shattered preset
  let lastCls: ShatterClass = 'rectangle';
  $effect(() => {
    if (cls !== lastCls) {
      lastCls = cls;
      pts = PRESETS[cls].good.map((p) => [...p] as P2);
    }
  });
  function setClass(c: ShatterClass) {
    cls = c;
    lastCls = c;
    pts = PRESETS[c].good.map((p) => [...p] as P2);
  }
  const used = $derived(pts.map((p) => (oneD ? ([p[0], 0.5] as P2) : p)));
  const labs = $derived(labellings(used.length));
  const real = $derived(labs.map((l) => realise(cls, used, l)));
  const count = $derived(real.filter((r) => r !== null).length);
  const isShattered = $derived(count === labs.length);

  // thumbnail geometry
  const TW = 96;
  const TH = $derived(oneD ? 34 : 72);
  const sx = (x: number) => 4 + x * (TW - 8);
  const sy = (y: number) => 4 + (1 - y) * (TH - 8);
  function halfplanePoly(w: P2, b: number): string {
    const corners: P2[] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    const val = (p: P2) => w[0] * p[0] + w[1] * p[1] + b;
    const out: P2[] = [];
    for (let i = 0; i < 4; i++) {
      const a = corners[i]!;
      const c = corners[(i + 1) % 4]!;
      const va = val(a);
      const vc = val(c);
      if (va >= 0) out.push(a);
      if (va >= 0 !== vc >= 0) {
        const t = va / (va - vc);
        out.push([a[0] + t * (c[0] - a[0]), a[1] + t * (c[1] - a[1])]);
      }
    }
    return out.map((p) => `${sx(p[0])},${sy(p[1])}`).join(' ');
  }
  const PAD = 0.025;
  function drawRealiser(r: Realiser): { kind: 'poly' | 'rect'; d: string } | null {
    if (r.kind === 'empty') return null;
    if (r.kind === 'threshold') return { kind: 'rect', d: `${sx(r.t)},${2},${sx(1) - sx(r.t) + 4},${TH - 4}` };
    if (r.kind === 'interval') return { kind: 'rect', d: `${sx(r.a - PAD)},${2},${sx(r.b + PAD) - sx(r.a - PAD)},${TH - 4}` };
    if (r.kind === 'rectangle') return { kind: 'rect', d: `${sx(r.r.x0 - PAD)},${sy(r.r.y1 + PAD)},${sx(r.r.x1 + PAD) - sx(r.r.x0 - PAD)},${sy(r.r.y0 - PAD) - sy(r.r.y1 + PAD)}` };
    return { kind: 'poly', d: halfplanePoly(r.w, r.b) };
  }
  const add = () => {
    if (pts.length < 5) pts = [...pts, [0.15 + 0.7 * ((pts.length * 0.37) % 1), oneD ? 0.5 : 0.15 + 0.7 * ((pts.length * 0.61) % 1)]];
  };
</script>

<Widget name="shattering" state={{ cls, pts: pts.map((p) => [...p]) }} title="Shattering: can the class realise every labelling of these points?" onreset={() => setClass('rectangle')}>
  <div class="grid gap-4 lg:grid-cols-[2fr_3fr]">
    <div>
      <Plot x={[0, 1]} y={oneD ? [0.3, 0.7] : [0, 1]} width={400} height={oneD ? 140 : 380} xLabel={oneD ? 'x' : 'x₁'} yLabel={oneD ? undefined : 'x₂'} yTickValues={oneD ? [] : undefined} label="Draggable points to be shattered">
        {#each pts as p, i (i)}
          <Handle bind:x={p[0]} bind:y={p[1]} axis={oneD ? 'x' : 'both'} concept="data" label={`point ${i + 1}`} valuetext={`point ${i + 1} at ${oneD ? p[0].toFixed(2) : `(${p[0].toFixed(2)}, ${p[1].toFixed(2)})`}`} step={[0.02, 0.02]} bounds={{ x: [0.02, 0.98], y: oneD ? [0.5, 0.5] : [0.02, 0.98] }} />
          <Line points={[[p[0], (oneD ? 0.5 : p[1]) + (oneD ? 0.06 : 0.045)]]} concept="muted" label={String(i + 1)} labelDx={-3} labelDy={0} />
        {/each}
      </Plot>
      <p class="mt-2 text-sm" aria-live="polite">
        {count} of {labs.length} labellings realised: <b class={isShattered ? 'text-c-truth' : 'text-c-post'}>{isShattered ? 'shattered' : 'not shattered'}</b>. The VC dimension of
        {NAMES[cls]} is <b>{VC[cls]}</b>.
      </p>
      <p class="mt-1 text-xs text-muted">Why {VC[cls] + 1} points always fail: {PRESETS[cls].why}</p>
    </div>
    <div>
      <p class="mb-1 text-sm">All 2<sup>{used.length}</sup> labellings (filled = +, hollow = −):</p>
      <ul class="flex list-none flex-wrap gap-1.5 p-0" aria-label="Labellings">
        {#each labs as l, i (i)}
          {@const r = real[i]}
          {@const g = r ? drawRealiser(r) : null}
          <li class={`rounded border p-0.5 ${r ? 'border-[var(--c-truth)]' : 'border-dashed border-[var(--c-post)]'}`} aria-label={`labelling ${l.map((v) => (v ? '+' : '−')).join(' ')}: ${r ? 'realised' : 'impossible'}`}>
            <svg width={TW} height={TH} viewBox={`0 0 ${TW} ${TH}`} aria-hidden="true">
              {#if g?.kind === 'rect'}
                {@const [x, y, w, h] = g.d.split(',').map(Number)}
                <rect {x} {y} width={Math.max(0, w!)} height={Math.max(0, h!)} fill="var(--c-est)" fill-opacity="0.22" stroke="var(--c-est)" stroke-width="1.2" />
              {:else if g?.kind === 'poly'}
                <polygon points={g.d} fill="var(--c-est)" fill-opacity="0.22" stroke="var(--c-est)" stroke-width="1" />
              {/if}
              {#each used as p, j (j)}
                <circle cx={sx(p[0])} cy={oneD ? TH / 2 : sy(p[1])} r="3.6" fill={l[j] ? 'var(--text)' : 'var(--surface)'} stroke="var(--text)" stroke-width="1.3" />
              {/each}
              {#if !r}
                <text x={TW / 2} y={TH - 4} text-anchor="middle" class="fill-[var(--c-post-ink)] text-[10px] font-semibold">impossible</text>
              {/if}
            </svg>
          </li>
        {/each}
      </ul>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Class" bind:value={cls} options={(Object.keys(NAMES) as ShatterClass[]).map((c) => ({ value: c, label: NAMES[c] }))} />
    <button type="button" onclick={() => (pts = PRESETS[cls].good.map((p) => [...p] as P2))} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">{VC[cls]} points, shattered</button>
    <button type="button" onclick={() => (pts = PRESETS[cls].bad.map((p) => [...p] as P2))} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">{VC[cls] + 1} points: fails</button>
    <button type="button" onclick={add} disabled={pts.length >= 5} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Add a point</button>
    <button type="button" onclick={() => (pts = pts.slice(0, -1))} disabled={pts.length <= 1} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Remove a point</button>
  {/snippet}
  {#snippet caption()}
    Drag the points (or focus one and use the arrow keys). To show VC ≥ d it is enough to find one set of d points that is shattered; to show VC &lt; d + 1 you must show
    that no set of d + 1 points is. A shaded concept in a thumbnail is one member of the class that produces that labelling.
  {/snippet}
</Widget>
