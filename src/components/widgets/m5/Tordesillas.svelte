<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicInOut } from 'svelte/easing';
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { ISLANDS, LINE_1493, LINE_1494 } from '../../../lib/data/m5';
  import { levelLine, linearKernel, smo, type P2 } from '../../../lib/math/svm';

  /**
   * M5.0: the island groups on a plain longitude–latitude grid (no coastlines), the papal line of 1493,
   * the Tordesillas line of 1494, and – read as a dataset – the maximum-margin separator with its street.
   */
  type Stage = '1493' | '1494' | 'svm';
  let stage = $state<Stage>('1493');
  const XS = ISLANDS.map((i) => i.p);
  const YS = ISLANDS.map((i) => i.side);
  const fit = smo(XS, YS, linearKernel, 1e6, 1e-10);
  const XD: [number, number] = [-85, -10];
  const YD: [number, number] = [5, 45];
  const motion = { duration: () => (prefersReducedMotion.current ? 0 : 700), easing: cubicInOut };
  const lon = Tween.of(() => (stage === '1493' ? LINE_1493 : LINE_1494), motion);
  const street = (level: number): P2[] => levelLine(fit.w, fit.b, level, XD, YD) ?? [];
  const width = 2 / Math.hypot(...fit.w);
  const sv = ISLANDS.filter((_, i) => fit.alpha[i]! > 1e-6).map((i) => i.name);
</script>

<Widget title="The line of Tordesillas: a maximum-margin separator" onreset={() => (stage = '1493')}>
  <Plot x={XD} y={YD} width={760} height={420} xLabel="longitude (°, west negative)" yLabel="latitude (°)" label="Portuguese and Castilian island groups with the dividing lines of 1493 and 1494">
    {#if stage === 'svm'}
      <Line points={street(1)} concept="est" width={1.5} dash="6 4" />
      <Line points={street(-1)} concept="est" width={1.5} dash="6 4" />
      <Line points={street(0)} concept="est" width={2.6} />
      <Line points={[[-79, 9]]} concept="est" label="maximum-margin separator of the islands" />
    {/if}
    <Line points={[[lon.current, YD[0]], [lon.current, YD[1]]]} concept="constraint" width={2.4} dash={stage === 'svm' ? '3 4' : undefined} />
    <Line points={[[lon.current + 0.8, 43.5]]} concept="constraint" label={stage === '1493' ? '1493: about 38° W' : 'Tordesillas 1494: about 46.6° W'} />
    <Dots points={ISLANDS.filter((i) => i.side === 1).map((i) => i.p)} concept="data" r={5} />
    <Dots points={ISLANDS.filter((i) => i.side === -1).map((i) => i.p)} concept="data" r={5} hollow />
    <Line points={[[-30, 26]]} concept="muted" label="Portuguese islands (filled)" />
    <Line points={[[-82, 26]]} concept="muted" label="Columbus's islands (hollow)" />
  </Plot>
  {#snippet controls()}
    <Segmented
      label="Line"
      bind:value={stage}
      options={[
        { value: '1493', label: '1493: papal line' },
        { value: '1494', label: '1494: Tordesillas' },
        { value: 'svm', label: 'as a dataset: SVM street' },
      ]}
    />
  {/snippet}
  {#snippet caption()}
    {#if stage === '1493'}
      The papal line of 4 May 1493 ran pole to pole 100 leagues west of the Azores and Cape Verde – too close to Portugal's sea routes for King John II.
    {:else if stage === '1494'}
      At Tordesillas, on 7 June 1494, the line moved to 370 leagues west of Cape Verde: about halfway between Portugal's westernmost islands and the nearest islands
      Columbus had reached.
    {:else}
      Treat the islands as a two-class dataset (longitude, latitude) and fit a hard-margin SVM: the separator runs through the middle of the widest empty street, here
      {width.toFixed(1)}° wide, and depends only on the islands on its edges – {sv.join(', ')}. On a flat map it tilts a little; the treaty used a meridian.
    {/if}
    Island positions are rounded; the map is a plain longitude–latitude grid, not a nautical chart.
  {/snippet}
</Widget>
