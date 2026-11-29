<script lang="ts">
  import { usePlot } from '../../plot/context';

  /** Shades the cells of a grid where the classifier says 1; draws the boundary edges in the estimate colour. */
  let { f, cells = 70 }: { f: (x: [number, number]) => number; cells?: number } = $props();
  const plot = usePlot();
  const ctx = $derived(plot());
  const grid = $derived.by(() => {
    const [x0, x1] = ctx.x.domain() as [number, number];
    const [y0, y1] = ctx.y.domain() as [number, number];
    const dx = (x1 - x0) / cells;
    const dy = (y1 - y0) / cells;
    const lab: number[][] = Array.from({ length: cells }, (_, j) => Array.from({ length: cells }, (_, i) => f([x0 + (i + 0.5) * dx, y0 + (j + 0.5) * dy])));
    const rects: { x: number; y: number; w: number; h: number }[] = [];
    const edges: string[] = [];
    for (let j = 0; j < cells; j++)
      for (let i = 0; i < cells; i++) {
        const ax = ctx.x(x0 + i * dx), bx = ctx.x(x0 + (i + 1) * dx);
        const ay = ctx.y(y0 + (j + 1) * dy), by = ctx.y(y0 + j * dy);
        if (lab[j]![i]) rects.push({ x: ax, y: ay, w: bx - ax + 0.5, h: by - ay + 0.5 });
        if (i + 1 < cells && lab[j]![i] !== lab[j]![i + 1]) edges.push(`M${bx},${ay}V${by}`);
        if (j + 1 < cells && lab[j]![i] !== lab[j + 1]![i]) edges.push(`M${ax},${ay}H${bx}`);
      }
    return { rects, edges: edges.join('') };
  });
</script>

<g clip-path={`url(#${ctx.clipId})`}>
  {#each grid.rects as r, k (k)}
    <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="var(--text-muted)" fill-opacity="0.13" />
  {/each}
  <path d={grid.edges} fill="none" stroke="var(--c-est)" stroke-width="2" data-concept="est" />
</g>
