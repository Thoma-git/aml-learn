<script lang="ts">
  import { usePlot } from './context';

  /** Filled polygons in data coordinates with explicit fill colours (heat maps on non-rectangular domains). */
  interface Props {
    polys: { points: [number, number][]; fill: string }[];
    opacity?: number;
  }
  let { polys, opacity = 1 }: Props = $props();
  const plot = usePlot();
  const ctx = $derived(plot());
</script>

<g aria-hidden="true" opacity={opacity}>
  {#each polys as p, i (i)}
    <polygon points={p.points.map((q) => `${ctx.x(q[0])},${ctx.y(q[1])}`).join(' ')} fill={p.fill} stroke={p.fill} stroke-width="0.6" />
  {/each}
</g>
