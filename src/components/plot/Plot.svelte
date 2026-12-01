<script lang="ts">
  import type { Snippet } from 'svelte';
  import { scaleLinear, scaleLog } from 'd3-scale';
  import { providePlot, uid } from './context';

  interface Props {
    x: [number, number];
    y: [number, number];
    width?: number;
    height?: number;
    margin?: { top: number; right: number; bottom: number; left: number };
    xLabel?: string;
    yLabel?: string;
    xTicks?: number;
    yTicks?: number;
    /** logarithmic axes (domains must be positive) */
    xLog?: boolean;
    yLog?: boolean;
    /** explicit tick values, e.g. powers of ten on a log axis */
    xTickValues?: number[];
    yTickValues?: number[];
    /** draw no axes (e.g. parameter planes that draw their own) */
    bare?: boolean;
    /** accessible description of what the figure shows */
    label: string;
    children: Snippet;
  }
  let {
    x,
    y,
    width = 640,
    height = 380,
    margin = { top: 14, right: 18, bottom: 40, left: 48 },
    xLabel,
    yLabel,
    xTicks = 6,
    yTicks = 5,
    xLog = false,
    yLog = false,
    xTickValues,
    yTickValues,
    bare = false,
    label,
    children,
  }: Props = $props();

  const clipId = uid('clip');
  let svgEl = $state<SVGSVGElement>();
  const innerWidth = $derived(width - margin.left - margin.right);
  const innerHeight = $derived(height - margin.top - margin.bottom);
  const xs = $derived((xLog ? scaleLog() : scaleLinear()).domain(x).range([0, innerWidth]));
  const ys = $derived((yLog ? scaleLog() : scaleLinear()).domain(y).range([innerHeight, 0]));
  const xt = $derived(xTickValues ?? xs.ticks(xTicks));
  const yt = $derived(yTickValues ?? ys.ticks(yTicks));

  providePlot(() => ({ x: xs, y: ys, innerWidth, innerHeight, clipId, svg: () => svgEl }));
  const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  /** tick labels: plain numbers, powers of ten as 10ⁿ when very large or small */
  const fmt = (v: number) => {
    const a = Math.abs(v);
    if (a >= 1e4 || (a > 0 && a < 1e-3)) {
      const e = Math.round(Math.log10(a));
      if (Math.abs(a - 10 ** e) < 1e-9 * 10 ** e) return `${v < 0 ? '−' : ''}10${String(e).split('').map((c) => SUP[c]).join('')}`;
      return v.toExponential(0);
    }
    // integers (years, counts) keep every digit; other values get three significant digits
    return Number.isInteger(v) ? String(v) : Number(v.toPrecision(3)).toString();
  };
</script>

<svg bind:this={svgEl} viewBox={`0 0 ${width} ${height}`} class="block h-auto w-full select-none overflow-visible" role="group" aria-label={label}>
  <defs>
    <clipPath id={clipId}><rect width={innerWidth} height={innerHeight} /></clipPath>
  </defs>
  <g transform={`translate(${margin.left},${margin.top})`}>
    {#if !bare}
      <g class="plot-axes" aria-hidden="true">
        {#each yt as t (t)}
          <line x1="0" x2={innerWidth} y1={ys(t)} y2={ys(t)} class="plot-grid" />
          <text x="-8" y={ys(t)} dy="0.32em" text-anchor="end" class="plot-tick">{fmt(t)}</text>
        {/each}
        {#each xt as t (t)}
          <text x={xs(t)} y={innerHeight + 18} text-anchor="middle" class="plot-tick">{fmt(t)}</text>
        {/each}
        <line x1="0" x2={innerWidth} y1={innerHeight} y2={innerHeight} class="plot-axis" />
        <line x1="0" x2="0" y1="0" y2={innerHeight} class="plot-axis" />
        {#if xLabel}<text x={innerWidth} y={innerHeight + 34} text-anchor="end" class="plot-label">{xLabel}</text>{/if}
        {#if yLabel}<text x="-40" y="-2" class="plot-label">{yLabel}</text>{/if}
      </g>
    {/if}
    {@render children()}
  </g>
</svg>

<style>
  :global(.plot-grid) {
    stroke: var(--border);
    stroke-width: 0.6;
    stroke-dasharray: 2 3;
  }
  :global(.plot-axis) {
    stroke: var(--text-muted);
    stroke-width: 1;
  }
  :global(.plot-tick) {
    fill: var(--text-muted);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  :global(.plot-label) {
    fill: var(--text-muted);
    font-size: 12px;
    font-style: italic;
  }
</style>
