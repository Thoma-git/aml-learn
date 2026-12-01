<script lang="ts">
  import { usePlot } from './context';

  /**
   * A density on the plane as grey shading in a few levels (one path per level, so it stays cheap to redraw).
   * `f` is evaluated at the centres of an n × n grid over the plot's domain.
   */
  let {
    f,
    n = 48,
    levels = 6,
    maxOpacity = 0.32,
    fill = 'var(--text-muted)',
  }: { f: (x: number, y: number) => number; n?: number; levels?: number; maxOpacity?: number; fill?: string } = $props();
  const plot = usePlot();
  const ctx = $derived(plot());
  const paths = $derived.by(() => {
    const [x0, x1] = ctx.x.domain() as [number, number];
    const [y0, y1] = ctx.y.domain() as [number, number];
    const dx = (x1 - x0) / n;
    const dy = (y1 - y0) / n;
    const vals: number[][] = [];
    let max = 0;
    for (let j = 0; j < n; j++) {
      const row: number[] = [];
      for (let i = 0; i < n; i++) {
        const v = f(x0 + (i + 0.5) * dx, y0 + (j + 0.5) * dy);
        row.push(v);
        if (v > max) max = v;
      }
      vals.push(row);
    }
    const out = Array.from({ length: levels }, () => '');
    if (max <= 0) return out;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const l = Math.min(levels - 1, Math.floor((vals[j]![i]! / max) * levels));
        if (vals[j]![i]! / max < 0.04) continue;
        const X = ctx.x(x0 + i * dx);
        const Y = ctx.y(y0 + (j + 1) * dy);
        out[l] += `M${X},${Y}h${ctx.x(x0 + (i + 1) * dx) - X + 0.5}v${ctx.y(y0 + j * dy) - Y + 0.5}h${-(ctx.x(x0 + (i + 1) * dx) - X + 0.5)}Z`;
      }
    return out;
  });
</script>

<g clip-path={`url(#${ctx.clipId})`} aria-hidden="true">
  {#each paths as d, l (l)}
    {#if d}<path {d} {fill} fill-opacity={(maxOpacity * (l + 1)) / levels} />{/if}
  {/each}
</g>
