<script lang="ts">
  import { usePlot } from './context';

  /**
   * Transparent layer over the plot area that reports clicks in data coordinates.
   * Pointer-only by design: every widget that uses it also offers a button that does the same.
   */
  let { onadd }: { onadd: (x: number, y: number) => void } = $props();
  const plot = usePlot();
  const ctx = $derived(plot());

  function click(e: MouseEvent) {
    const svg = ctx.svg();
    const rect = e.currentTarget as SVGGraphicsElement;
    if (!svg) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const local = pt.matrixTransform(rect.getScreenCTM()!.inverse());
    onadd(ctx.x.invert(local.x), ctx.y.invert(local.y));
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<rect width={ctx.innerWidth} height={ctx.innerHeight} fill="transparent" class="cursor-crosshair" onclick={click} />
