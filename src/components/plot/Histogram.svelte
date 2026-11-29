<script lang="ts">
  import { conceptColor, usePlot, type Concept } from './context';

  /** Bars over bins (non-interactive). `heights` are already counts or densities. */
  interface Props {
    edges: number[];
    heights: number[];
    concept?: Concept;
    opacity?: number;
    outline?: boolean;
    dash?: string;
  }
  let { edges, heights, concept = 'est', opacity = 0.6, outline = false, dash }: Props = $props();
  const plot = usePlot();
  const ctx = $derived(plot());
</script>

<g data-concept={concept === 'muted' ? undefined : concept} clip-path={`url(#${ctx.clipId})`}>
  {#each heights as h, i (i)}
    {#if h > 0}
      <rect
        x={ctx.x(edges[i]!)}
        y={ctx.y(h)}
        width={Math.max(0, ctx.x(edges[i + 1]!) - ctx.x(edges[i]!) - 1)}
        height={Math.max(0, ctx.y(0) - ctx.y(h))}
        fill={outline ? 'none' : conceptColor(concept)}
        fill-opacity={outline ? 0 : opacity}
        stroke={outline ? conceptColor(concept) : 'none'}
        stroke-width={outline ? 2 : 0}
        stroke-dasharray={dash}
      />
    {/if}
  {/each}
</g>
