<script lang="ts">
  import { rdbu, viridis } from './colormap';

  /**
   * A large matrix drawn on a canvas (one pixel block per entry), for heat maps too big for SVG cells.
   * RdBu centred at 0 for signed matrices, viridis otherwise (design rule 1). Rows run downwards.
   */
  interface Props {
    matrix: number[][];
    label: string;
    signed?: boolean;
    /** fixed colour range; default: data range (symmetric when signed) */
    range?: [number, number];
    /** rendered width and height in CSS pixels */
    width?: number;
    height?: number;
    xLabel?: string;
    yLabel?: string;
  }
  let { matrix, label, signed = false, range, width = 360, height = 300, xLabel, yLabel }: Props = $props();
  let canvas = $state<HTMLCanvasElement>();
  const lim = $derived.by((): [number, number] => {
    if (range) return range;
    let lo = Infinity;
    let hi = -Infinity;
    for (const row of matrix)
      for (const v of row) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    if (signed) {
      const m = Math.max(Math.abs(lo), Math.abs(hi), 1e-12);
      return [-m, m];
    }
    return [lo, hi > lo ? hi : lo + 1];
  });
  $effect(() => {
    const c = canvas;
    if (!c) return;
    const rows = matrix.length;
    const cols = matrix[0]?.length ?? 0;
    c.width = cols;
    c.height = rows;
    const ctx = c.getContext('2d');
    if (!ctx || !rows || !cols) return;
    const img = ctx.createImageData(cols, rows);
    const [a, b] = lim;
    matrix.forEach((row, i) =>
      row.forEach((v, j) => {
        const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
        const m = (signed ? rdbu(t) : viridis(t)).match(/\d+/g)!.map(Number);
        const k = 4 * (i * cols + j);
        img.data[k] = m[0]!;
        img.data[k + 1] = m[1]!;
        img.data[k + 2] = m[2]!;
        img.data[k + 3] = 255;
      }),
    );
    ctx.putImageData(img, 0, 0);
  });
</script>

<figure class="m-0 font-sans">
  <div class="flex items-stretch gap-1">
    {#if yLabel}<span class="self-center text-xs text-muted [writing-mode:vertical-rl] rotate-180">{yLabel}</span>{/if}
    <canvas bind:this={canvas} role="img" aria-label={label} class="block [image-rendering:pixelated]" style={`width:100%;max-width:${width}px;aspect-ratio:${width}/${height}`}></canvas>
  </div>
  {#if xLabel}<figcaption class="mt-1 text-center text-xs text-muted">{xLabel}</figcaption>{/if}
</figure>
