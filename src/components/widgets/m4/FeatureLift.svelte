<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicInOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';

  /**
   * M4.2 key animation: points on the parabola y = 0.5 + x − x² seen in (x, y), then lifted to the feature
   * space (x, x², y), where they lie on the plane y = 0.5 + x₁ − x₂. Orthographic SVG projection; the view
   * angles are sliders (and a button animates the lift), so no 3-D library is needed.
   */
  const f = (x: number) => 0.5 + x - x * x;
  const XS = Array.from({ length: 13 }, (_, i) => -1.5 + (4 * i) / 12);
  // normalise each axis to [−1, 1] for display
  const nx = (x: number) => (x - 0.5) / 2;
  const nz = (z: number) => (z - 3.125) / 3.125;
  const ny = (y: number) => (y + 1.25) / 2;

  let yaw = $state(0);
  let pitch = $state(0);
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 900), easing: cubicInOut };
  const view = Tween.of(() => ({ yaw, pitch }), motion);

  /** world (x, x², y) → screen; yaw turns about the vertical y-axis, pitch tilts towards the viewer */
  function project(x: number, z: number, y: number): [number, number] {
    const a = (view.current.yaw * Math.PI) / 180;
    const b = (view.current.pitch * Math.PI) / 180;
    const X = nx(x);
    const Z = nz(z);
    const Y = ny(y);
    const u = X * Math.cos(a) + Z * Math.sin(a);
    const depth = -X * Math.sin(a) + Z * Math.cos(a);
    const v = Y * Math.cos(b) + depth * Math.sin(b);
    return [u, v];
  }
  const pts = $derived(XS.map((x) => project(x, x * x, f(x))));
  const curve = $derived(Array.from({ length: 81 }, (_, i) => -1.5 + (4 * i) / 80).map((x) => project(x, x * x, f(x))));
  const plane = $derived.by(() => {
    const lines: [number, number][][] = [];
    for (let i = 0; i <= 4; i++) {
      const x = -1.5 + i;
      lines.push([0, 6.25].map((z) => project(x, z, 0.5 + x - z)));
    }
    for (let j = 0; j <= 4; j++) {
      const z = (6.25 * j) / 4;
      lines.push([-1.5, 2.5].map((x) => project(x, z, 0.5 + x - z)));
    }
    return lines;
  });
  const axes = $derived([
    { label: 'x', a: project(-1.5, 0, -3.25), b: project(2.9, 0, -3.25) },
    { label: 'x²', a: project(-1.5, 0, -3.25), b: project(-1.5, 7, -3.25) },
    { label: 'y', a: project(-1.5, 0, -3.25), b: project(-1.5, 0, 1.4) },
  ]);
  const lifted = $derived(yaw > 30);
</script>

<Widget
  title="Lifting a parabola: a curve in x is a plane in (x, x²)"
  onreset={() => {
    yaw = 0;
    pitch = 0;
  }}
>
  <div class="mx-auto max-w-xl">
  <Plot x={[-1.6, 1.6]} y={[-1.5, 1.5]} width={560} height={420} bare label="Points of a parabola shown in the coordinates x, x squared and y, from an adjustable viewing angle">
    {#each plane as l, i (i)}
      <Line points={l} concept="est" width={1} opacity={Math.min(1, view.current.yaw / 40) * 0.7} />
    {/each}
    {#each axes as ax (ax.label)}
      <Line points={[ax.a, ax.b]} concept="muted" width={1.2} label={ax.label} labelDx={4} labelDy={-4} />
    {/each}
    <Line points={curve} concept="truth" width={1.5} dash="4 4" />
    <Dots points={pts} concept="data" r={5} />
  </Plot>
  </div>
  {#snippet controls()}
    <button type="button" onclick={() => {
        const up = !lifted;
        yaw = up ? 62 : 0;
        pitch = up ? 25 : 0;
      }} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">
      {lifted ? 'Back to (x, y)' : 'Lift to (x, x², y)'}
    </button>
    <Slider label="turn" bind:value={yaw} min={0} max={90} step={1} format={(v) => `${v.toFixed(0)}°`} />
    <Slider label="tilt" bind:value={pitch} min={0} max={45} step={1} format={(v) => `${v.toFixed(0)}°`} />
  {/snippet}
  {#snippet caption()}
    {lifted
      ? 'Seen from the side, the same points lie on the plane y = 0.5 + 1·x − 1·x² (blue grid): in the coordinates (x, x²) the model is linear, and least squares finds the plane.'
      : 'From the front we see the coordinates (x, y): the points lie on a parabola, which no straight line fits.'}
    The depth axis is the new feature x². Turn and tilt the view, or use the button.
  {/snippet}
</Widget>
