<script lang="ts">
  import { conceptColor, usePlot, type Concept } from './context';

  /**
   * A draggable point in data coordinates. Pointer drag, and keyboard: arrows move it
   * (Shift ×10), so it never needs a mouse (WCAG 2.1.1 / 2.5.7).
   */
  interface Props {
    x: number;
    y: number;
    /** which coordinates may change */
    axis?: 'x' | 'y' | 'both';
    concept?: Concept;
    /** accessible name, e.g. "least-squares solution" */
    label: string;
    /** what the value means, for screen readers */
    valuetext?: string;
    step?: [number, number];
    bounds?: { x?: [number, number]; y?: [number, number] };
    r?: number;
    /** square handles tell a second class apart without relying on colour */
    shape?: 'circle' | 'square';
    onchange?: (x: number, y: number) => void;
  }
  let { x = $bindable(), y = $bindable(), axis = 'both', concept = 'est', label, valuetext, step, bounds, r = 7, shape = 'circle', onchange }: Props = $props();

  const plot = usePlot();
  const ctx = $derived(plot());
  let dragging = $state(false);

  const clamp = (v: number, b?: [number, number]) => (b ? Math.min(Math.max(v, Math.min(...b)), Math.max(...b)) : v);
  function set(nx: number, ny: number) {
    const xd = ctx.x.domain() as [number, number];
    const yd = ctx.y.domain() as [number, number];
    if (axis !== 'y') x = clamp(nx, bounds?.x ?? xd);
    if (axis !== 'x') y = clamp(ny, bounds?.y ?? yd);
    onchange?.(x, y);
  }
  function toData(e: PointerEvent): [number, number] {
    const svg = ctx.svg();
    const g = (e.currentTarget as SVGGraphicsElement).parentNode as SVGGraphicsElement;
    if (!svg) return [x, y];
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const local = pt.matrixTransform(g.getScreenCTM()!.inverse());
    return [ctx.x.invert(local.x), ctx.y.invert(local.y)];
  }
  function down(e: PointerEvent) {
    dragging = true;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function move(e: PointerEvent) {
    if (!dragging) return;
    const [nx, ny] = toData(e);
    set(nx, ny);
  }
  function up() {
    dragging = false;
  }
  function key(e: KeyboardEvent) {
    const xd = ctx.x.domain() as [number, number];
    const yd = ctx.y.domain() as [number, number];
    const [sx, sy] = step ?? [(xd[1] - xd[0]) / 100, (yd[1] - yd[0]) / 100];
    const k = e.shiftKey ? 10 : 1;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-sx, 0], ArrowRight: [sx, 0], ArrowUp: [0, sy], ArrowDown: [0, -sy] };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    set(x + m[0] * k, y + m[1] * k);
  }
</script>

<g
  class="plot-handle"
  class:is-dragging={dragging}
  role="slider"
  tabindex="0"
  aria-label={label}
  aria-valuenow={axis === 'y' ? y : x}
  aria-valuetext={valuetext ?? `${x.toFixed(2)}, ${y.toFixed(2)}`}
  data-concept={concept === 'muted' ? undefined : concept}
  transform={`translate(${ctx.x(x)},${ctx.y(y)})`}
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={up}
  onkeydown={key}
>
  <circle r={r + 9} fill="transparent" />
  {#if shape === 'square'}
    <rect x={-r} y={-r} width={2 * r} height={2 * r} fill="var(--surface)" stroke={conceptColor(concept)} stroke-width="2.5" />
    <rect x={-(r - 4)} y={-(r - 4)} width={2 * (r - 4)} height={2 * (r - 4)} fill={conceptColor(concept)} />
  {:else}
    <circle {r} fill="var(--surface)" stroke={conceptColor(concept)} stroke-width="2.5" />
    <circle r={r - 4} fill={conceptColor(concept)} />
  {/if}
</g>

<style>
  .plot-handle {
    cursor: grab;
    touch-action: none;
    outline: none;
  }
  .plot-handle.is-dragging {
    cursor: grabbing;
  }
  .plot-handle:focus-visible :nth-child(2) {
    stroke-width: 4;
    stroke: var(--focus);
  }
</style>
