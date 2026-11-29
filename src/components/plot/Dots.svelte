<script lang="ts">
  import { conceptColor, usePlot, type Concept } from './context';

  interface Props {
    points: [number, number][];
    concept?: Concept;
    r?: number;
    hollow?: boolean;
    opacity?: number;
  }
  let { points, concept = 'data', r = 3.5, hollow = false, opacity = 1 }: Props = $props();
  const plot = usePlot();
  const ctx = $derived(plot());
</script>

<g data-concept={concept === 'muted' ? undefined : concept} clip-path={`url(#${ctx.clipId})`} {opacity}>
  {#each points as p, i (i)}
    <circle
      cx={ctx.x(p[0])}
      cy={ctx.y(p[1])}
      {r}
      fill={hollow ? 'var(--surface)' : conceptColor(concept)}
      stroke={conceptColor(concept)}
      stroke-width={hollow ? 1.5 : 0.8}
    />
  {/each}
</g>
