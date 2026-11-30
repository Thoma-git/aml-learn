<script lang="ts">
  import { line as d3line } from 'd3-shape';
  import { conceptColor, conceptInk, usePlot, type Concept } from './context';

  type P = [number, number];
  interface Props {
    /** points in data coordinates, or a function sampled over the x-domain */
    points?: P[];
    fn?: (x: number) => number;
    samples?: number;
    concept?: Concept;
    width?: number;
    dash?: string;
    opacity?: number;
    /** direct label at the last point (no legends) */
    label?: string;
    labelDx?: number;
    labelDy?: number;
    clip?: boolean;
  }
  let { points, fn, samples = 160, concept = 'muted', width = 2, dash, opacity = 1, label, labelDx = 6, labelDy = 0, clip = true }: Props = $props();

  const plot = usePlot();
  const ctx = $derived(plot());
  const pts = $derived.by((): P[] => {
    if (points) return points;
    if (!fn) return [];
    const [a, b] = ctx.x.domain() as [number, number];
    return Array.from({ length: samples + 1 }, (_, i) => {
      const xv = a + ((b - a) * i) / samples;
      return [xv, fn(xv)];
    });
  });
  const d = $derived(
    d3line<P>()
      .defined((p) => Number.isFinite(p[1]))
      .x((p) => ctx.x(p[0]))
      .y((p) => ctx.y(p[1]))(pts) ?? '',
  );
  const last = $derived(pts.at(-1));
</script>

<!-- a single point draws only its label (a direct label placed next to a curve) -->
{#if pts.length > 1}
  <g data-concept={concept === 'muted' ? undefined : concept} clip-path={clip ? `url(#${ctx.clipId})` : undefined}>
    <path {d} fill="none" stroke={conceptColor(concept)} stroke-width={width} stroke-dasharray={dash} stroke-linejoin="round" stroke-linecap="round" {opacity} />
  </g>
{/if}
{#if label && last}
  <text
    x={ctx.x(last[0]) + labelDx}
    y={ctx.y(last[1]) + labelDy}
    dy="0.32em"
    fill={conceptInk(concept)}
    class="plot-direct-label"
    data-concept={concept === 'muted' ? undefined : concept}>{label}</text
  >
{/if}

<style>
  .plot-direct-label {
    font-size: 13px;
    font-weight: 600;
    paint-order: stroke;
    stroke: var(--surface);
    stroke-width: 3px;
  }
</style>
