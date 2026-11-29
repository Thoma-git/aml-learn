<script lang="ts">
  import { usePlot } from '../../plot/context';

  /**
   * Per-point marks for M3.2. mode "squares": residual squares (side |yᵢ − ŷᵢ| in the y scale);
   * mode "bells": the Gaussian density of yᵢ around the line, and the density value at the point.
   */
  interface Props {
    xs: number[];
    ys: number[];
    yhat: number[];
    mode: 'squares' | 'bells';
    sigma?: number;
  }
  let { xs, ys, yhat, mode, sigma = 0.6 }: Props = $props();
  const plot = usePlot();
  const ctx = $derived(plot());
  const pxPerY = $derived(Math.abs(ctx.y(1) - ctx.y(0)));
  const bellWidth = 0.55; // in x units at the peak
  const dens = (r: number) => Math.exp(-((r / sigma) ** 2) / 2);
</script>

<g clip-path={`url(#${ctx.clipId})`}>
  {#each xs as x, i (i)}
    {@const r = ys[i]! - yhat[i]!}
    {#if mode === 'squares'}
      {@const side = Math.abs(r) * pxPerY}
      <rect
        x={ctx.x(x)}
        y={Math.min(ctx.y(ys[i]!), ctx.y(yhat[i]!))}
        width={side}
        height={side}
        fill="var(--text-muted)"
        fill-opacity="0.16"
        stroke="var(--text-muted)"
        stroke-width="1"
      />
    {:else}
      {@const path = Array.from({ length: 41 }, (_, k) => {
        const yv = yhat[i]! + ((k - 20) / 20) * 3 * sigma;
        return `${k ? 'L' : 'M'}${ctx.x(x + bellWidth * dens(yv - yhat[i]!)).toFixed(1)},${ctx.y(yv).toFixed(1)}`;
      }).join('')}
      <path d={path} fill="none" stroke="var(--c-lik)" stroke-width="1.3" opacity="0.7" data-concept="lik" />
      <line x1={ctx.x(x)} x2={ctx.x(x + bellWidth * dens(r))} y1={ctx.y(ys[i]!)} y2={ctx.y(ys[i]!)} stroke="var(--c-lik)" stroke-width="3" data-concept="lik" />
    {/if}
    <line x1={ctx.x(x)} x2={ctx.x(x)} y1={ctx.y(ys[i]!)} y2={ctx.y(yhat[i]!)} stroke="var(--text-muted)" stroke-width="1" stroke-dasharray="2 2" />
  {/each}
</g>
