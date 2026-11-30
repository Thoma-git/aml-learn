<script lang="ts">
  import { interpolateRgbBasis } from 'd3-interpolate';

  /**
   * Matrix as a grid of cells (Gram matrices, covariances). Viridis for non-negative matrices, RdBu centred
   * at 0 for signed ones (design rule 1). A colour bar with its end values replaces a legend.
   */
  interface Props {
    matrix: number[][];
    /** accessible description */
    label: string;
    signed?: boolean;
    /** fixed colour range; default: the data range (symmetric around 0 when signed) */
    range?: [number, number];
    size?: number;
    title?: string;
  }
  let { matrix, label, signed = false, range, size = 240, title }: Props = $props();

  const viridis = interpolateRgbBasis(['#440154', '#482777', '#3f4a8a', '#31678e', '#26838f', '#1f9d8a', '#6cce5a', '#b6de2b', '#fee825']);
  // RdBu: negative red, positive blue
  const rdbu = interpolateRgbBasis(['#b2182b', '#d6604d', '#f4a582', '#fddbc7', '#f7f7f7', '#d1e5f0', '#92c5de', '#4393c3', '#2166ac']);
  const n = $derived(matrix.length);
  const flat = $derived(matrix.flat());
  const lim = $derived.by((): [number, number] => {
    if (range) return range;
    const lo = Math.min(...flat);
    const hi = Math.max(...flat);
    if (signed) {
      const m = Math.max(Math.abs(lo), Math.abs(hi), 1e-12);
      return [-m, m];
    }
    return [lo, hi > lo ? hi : lo + 1];
  });
  const colour = (v: number) => {
    const t = Math.min(1, Math.max(0, (v - lim[0]) / (lim[1] - lim[0])));
    return signed ? rdbu(t) : viridis(t);
  };
  const cell = $derived(size / Math.max(n, 1));
  const bar = Array.from({ length: 40 }, (_, i) => i / 39);
  const fmt = (v: number) => (Math.abs(v) < 0.01 && v !== 0 ? v.toExponential(0) : Number(v.toPrecision(2)).toString());
</script>

<figure class="m-0 font-sans">
  {#if title}<figcaption class="mb-1 text-center text-sm">{title}</figcaption>{/if}
  <svg viewBox={`0 0 ${size + 46} ${size}`} class="block h-auto w-full" role="img" aria-label={label}>
    {#each matrix as row, i (i)}
      {#each row as v, j (j)}
        <rect x={j * cell} y={i * cell} width={cell + 0.4} height={cell + 0.4} fill={colour(v)} />
      {/each}
    {/each}
    <g transform={`translate(${size + 10},0)`} aria-hidden="true">
      {#each bar as t, k (k)}
        <rect x="0" y={size - (k + 1) * (size / bar.length)} width="10" height={size / bar.length + 0.5} fill={signed ? rdbu(t) : viridis(t)} />
      {/each}
      <text x="13" y="9" class="fill-[var(--text-muted)] text-[10px]">{fmt(lim[1])}</text>
      <text x="13" y={size - 2} class="fill-[var(--text-muted)] text-[10px]">{fmt(lim[0])}</text>
      {#if signed}<text x="13" y={size / 2 + 3} class="fill-[var(--text-muted)] text-[10px]">0</text>{/if}
    </g>
  </svg>
</figure>
