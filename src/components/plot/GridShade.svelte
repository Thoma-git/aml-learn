<script lang="ts">
  import { usePlot } from './context';

  /** Shades the grid cells where values[j][i] > 0 (cell from xs[i]..xs[i+1], ys[j]..ys[j+1]) as one path. */
  let { xs, ys, values, opacity = 0.12 }: { xs: number[]; ys: number[]; values: number[][]; opacity?: number } = $props();
  const plot = usePlot();
  const ctx = $derived(plot());
  const d = $derived.by(() => {
    let s = '';
    for (let j = 0; j + 1 < ys.length; j++)
      for (let i = 0; i + 1 < xs.length; i++) {
        const c = (values[j]![i]! + values[j]![i + 1]! + values[j + 1]![i]! + values[j + 1]![i + 1]!) / 4;
        if (c > 0) s += `M${ctx.x(xs[i]!)},${ctx.y(ys[j + 1]!)}H${ctx.x(xs[i + 1]!) + 0.5}V${ctx.y(ys[j]!) + 0.5}H${ctx.x(xs[i]!)}Z`;
      }
    return s;
  });
</script>

<path {d} fill="var(--text-muted)" fill-opacity={opacity} clip-path={`url(#${ctx.clipId})`} />
