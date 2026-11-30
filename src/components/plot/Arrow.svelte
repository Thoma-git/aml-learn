<script lang="ts">
  import { conceptColor, conceptInk, usePlot, type Concept } from './context';

  /** An arrow from `from` to `to` in data coordinates, with a direct label at its head. */
  interface Props {
    from: [number, number];
    to: [number, number];
    concept?: Concept;
    width?: number;
    dash?: string;
    label?: string;
    labelDx?: number;
    labelDy?: number;
  }
  let { from, to, concept = 'muted', width = 2.2, dash, label, labelDx = 6, labelDy = -6 }: Props = $props();
  const plot = usePlot();
  const ctx = $derived(plot());
  const geo = $derived.by(() => {
    const x0 = ctx.x(from[0]);
    const y0 = ctx.y(from[1]);
    const x1 = ctx.x(to[0]);
    const y1 = ctx.y(to[1]);
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 1) return null;
    const ux = (x1 - x0) / len;
    const uy = (y1 - y0) / len;
    const h = Math.min(10, len / 2);
    const head = `M${x1},${y1}L${x1 - h * ux + 0.5 * h * uy},${y1 - h * uy - 0.5 * h * ux}L${x1 - h * ux - 0.5 * h * uy},${y1 - h * uy + 0.5 * h * ux}Z`;
    return { x0, y0, x1, y1, head };
  });
</script>

{#if geo}
  <g data-concept={concept === 'muted' ? undefined : concept}>
    <line x1={geo.x0} y1={geo.y0} x2={geo.x1} y2={geo.y1} stroke={conceptColor(concept)} stroke-width={width} stroke-dasharray={dash} />
    <path d={geo.head} fill={conceptColor(concept)} />
    {#if label}
      <text x={geo.x1 + labelDx} y={geo.y1 + labelDy} fill={conceptInk(concept)} class="arrow-label">{label}</text>
    {/if}
  </g>
{/if}

<style>
  .arrow-label {
    font-size: 13px;
    font-weight: 600;
    paint-order: stroke;
    stroke: var(--surface);
    stroke-width: 3px;
  }
</style>
