<script lang="ts">
  import { conceptColor, usePlot, type Concept } from './context';

  /** A closed polygon in data coordinates (constraint sets, ellipses). */
  interface Props {
    points: [number, number][];
    concept?: Concept;
    fillOpacity?: number;
    strokeWidth?: number;
    dash?: string;
    fill?: boolean;
  }
  let { points, concept = 'constraint', fillOpacity = 0.22, strokeWidth = 1.8, dash, fill = true }: Props = $props();
  const plot = usePlot();
  const ctx = $derived(plot());
  const d = $derived(points.length ? `M${points.map((p) => `${ctx.x(p[0]).toFixed(2)},${ctx.y(p[1]).toFixed(2)}`).join('L')}Z` : '');
</script>

<path
  {d}
  fill={fill ? conceptColor(concept) : 'none'}
  fill-opacity={fillOpacity}
  stroke={conceptColor(concept)}
  stroke-width={strokeWidth}
  stroke-dasharray={dash}
  stroke-linejoin="round"
  clip-path={`url(#${ctx.clipId})`}
  data-concept={concept === 'muted' ? undefined : concept}
/>
