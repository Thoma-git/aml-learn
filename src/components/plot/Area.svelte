<script lang="ts">
  import { area as d3area } from 'd3-shape';
  import { conceptColor, usePlot, type Concept } from './context';

  interface Props {
    xs: number[];
    lower: number[];
    upper: number[];
    concept?: Concept;
    opacity?: number;
  }
  let { xs, lower, upper, concept = 'est', opacity = 0.18 }: Props = $props();
  const plot = usePlot();
  const ctx = $derived(plot());
  const d = $derived(
    d3area<number>()
      .x((_, i) => ctx.x(xs[i]!))
      .y0((_, i) => ctx.y(lower[i]!))
      .y1((_, i) => ctx.y(upper[i]!))(xs) ?? '',
  );
</script>

<path {d} fill={conceptColor(concept)} fill-opacity={opacity} clip-path={`url(#${ctx.clipId})`} data-concept={concept === 'muted' ? undefined : concept} />
