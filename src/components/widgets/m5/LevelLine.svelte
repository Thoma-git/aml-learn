<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Arrow from '../../plot/Arrow.svelte';
  import Slider from '../../plot/Slider.svelte';

  /** M5.2: sweep the level line 3x + 4y = c across the circle (x − 7)² + (y − 3)² = 64; it touches at c = −7 and 73. */
  let c = $state(40);
  const circle = Array.from({ length: 121 }, (_, i) => [7 + 8 * Math.cos((2 * Math.PI * i) / 120), 3 + 8 * Math.sin((2 * Math.PI * i) / 120)] as [number, number]);
  const line = $derived<[number, number][]>([
    [-6, (c + 18) / 4],
    [20, (c - 60) / 4],
  ]);
  // distance of the centre from the line: |3·7 + 4·3 − c| / 5
  const dist = $derived(Math.abs(33 - c) / 5);
  const touching = $derived(Math.abs(dist - 8) < 0.1);
  const tangent = $derived<[number, number]>(c > 33 ? [59 / 5, 47 / 5] : [11 / 5, -17 / 5]);
  const crossings = $derived(dist > 8 ? 0 : touching ? 1 : 2);
</script>

<Widget title="Where a level line just touches the constraint" onreset={() => (c = 40)}>
  <div class="mx-auto max-w-xl">
    <Plot x={[-6, 20]} y={[-8, 14]} width={520} height={440} xLabel="x" yLabel="y" label="A circle and the level line 3x + 4y = c">
      <Line points={circle} concept="constraint" width={2.4} />
      <Line points={[[13.5, -6.5]]} concept="constraint" label="g = 0: the circle" />
      <Line points={line} concept="est" width={2} dash={touching ? undefined : '6 4'} />
      <Line points={[[-5.5, (c + 16.5) / 4 + 1]]} concept="est" label={`3x + 4y = ${c.toFixed(0)}`} />
      {#if touching}
        <Arrow from={tangent} to={[tangent[0] + 0.9, tangent[1] + 1.2]} concept="est" label="∇f" />
        <Arrow from={tangent} to={[tangent[0] + (tangent[0] - 7) * 0.3, tangent[1] + (tangent[1] - 3) * 0.3]} concept="constraint" dash="5 3" label="∇g" labelDx={-30} labelDy={16} />
        <Dots points={[tangent]} concept="est" r={6} />
      {/if}
    </Plot>
  </div>
  {#snippet controls()}
    <Slider label="level c" bind:value={c} min={-20} max={90} step={1} format={(v) => v.toFixed(0)} concept="est" />
  {/snippet}
  {#snippet caption()}
    The line meets the circle in {crossings} point{crossings === 1 ? '' : 's'}.
    {touching
      ? `It just touches at (${tangent[0].toFixed(1)}, ${tangent[1].toFixed(1)}): ∇f = (3, 4) and ∇g are parallel (at the minimum they point in opposite directions) – the ${c > 33 ? 'maximum, 73' : 'minimum, −7'}.`
      : 'While a level line still crosses the circle, we can move along the circle to a larger (or smaller) value. Slide c to −7 or 73.'}
  {/snippet}
</Widget>
