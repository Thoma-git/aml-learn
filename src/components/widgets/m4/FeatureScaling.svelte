<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';

  /**
   * M4.3: entries of the monomial feature vector for one input x – raw xᵏ, divided by √k!, and with the
   * Gaussian bump e^{−x²/2}. Right: the normalised features lie on the unit sphere; the angle between φ(x)
   * and φ(x′) has cosine e^{−(x − x′)²/2}.
   */
  const K = 15;
  let x = $state(2);
  let xp = $state(0.5);
  let mode = $state<'raw' | 'fact' | 'bump'>('raw');
  const fact = (k: number): number => (k < 2 ? 1 : k * fact(k - 1));
  const entry = (k: number) => {
    const raw = x ** k;
    if (mode === 'raw') return raw;
    const s = raw / Math.sqrt(fact(k));
    return mode === 'fact' ? s : Math.exp(-(x * x) / 2) * s;
  };
  const Y0 = 1e-4;
  const entries = $derived(Array.from({ length: K }, (_, k) => Math.max(entry(k), Y0)));
  const norm2 = $derived(mode === 'raw' ? (x >= 1 ? Infinity : 1 / (1 - x * x)) : mode === 'fact' ? Math.exp(x * x) : 1);
  const cos = $derived(Math.exp(-((x - xp) ** 2) / 2));
  const theta = $derived(Math.acos(cos));
  const circle = Array.from({ length: 121 }, (_, i) => [Math.cos((2 * Math.PI * i) / 120), Math.sin((2 * Math.PI * i) / 120)] as [number, number]);
  // φ(x) drawn at a fixed direction, φ(x′) at angle θ from it
  const a0 = Math.PI / 2 + 0.3;
  const vx = $derived<[number, number]>([Math.cos(a0), Math.sin(a0)]);
  const vxp = $derived<[number, number]>([Math.cos(a0 - theta), Math.sin(a0 - theta)]);
  const arc = $derived(Array.from({ length: 21 }, (_, i) => [0.3 * Math.cos(a0 - (theta * i) / 20), 0.3 * Math.sin(a0 - (theta * i) / 20)] as [number, number]));
</script>

<Widget
  name="feature-scaling"
  state={{ x, xp }}
  title="Taming the feature vector: factorials, a Gaussian bump, unit length"
  onreset={() => {
    x = 2;
    xp = 0.5;
    mode = 'raw';
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <p class="mb-1 text-center text-sm">entries k = 0 … {K - 1} of the feature vector of x = {x.toFixed(2)}</p>
      <Plot x={[-0.7, K - 0.3]} y={[Y0, 1e8]} yLog yTickValues={[1e-4, 1e-2, 1, 1e2, 1e4, 1e6, 1e8]} width={560} height={300} xLabel="index k" label="Feature entries on a logarithmic scale">
        {#each entries as v, k (k)}
          <Line points={[[k, Y0], [k, v]]} concept="est" width={9} />
        {/each}
        <Line points={[[-0.5, 1], [K - 0.5, 1]]} concept="muted" width={1} dash="3 3" />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">φ(x) and φ(x′) on the unit sphere</p>
      <Plot x={[-1.3, 1.3]} y={[-1.3, 1.3]} width={340} height={340} bare label="Two unit feature vectors and the angle between them">
        <Line points={circle} concept="muted" width={1} />
        <Line points={[[0, 0], vx]} concept="est" width={2.5} label="φ(x)" labelDx={-34} labelDy={-8} />
        <Line points={[[0, 0], vxp]} concept="est" width={2.5} dash="6 3" label="φ(x′)" labelDx={6} />
        <Line points={arc} concept="muted" width={1.5} />
        <Dots points={[vx, vxp]} concept="est" r={3.5} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Segmented
      label="Feature scaling"
      bind:value={mode}
      options={[
        { value: 'raw', label: 'xᵏ' },
        { value: 'fact', label: 'xᵏ/√k!' },
        { value: 'bump', label: 'e^(−x²/2) xᵏ/√k!' },
      ]}
    />
    <Slider label="x" bind:value={x} min={0} max={3} step={0.01} format={(v) => v.toFixed(2)} concept="data" />
    <Slider label="x′" bind:value={xp} min={-3} max={3} step={0.01} format={(v) => v.toFixed(2)} concept="data" />
  {/snippet}
  {#snippet caption()}
    Squared length of the whole infinite vector: <span class="font-mono">{norm2 === Infinity ? '∞' : norm2.toPrecision(4)}</span>.
    {mode === 'raw'
      ? 'Raw powers grow without bound for x > 1 – the inner products of linear regression blow up.'
      : mode === 'fact'
        ? 'Factorials beat powers: the entries eventually fall, but the length e^(x²) still depends on x.'
        : 'With the bump every feature vector has length exactly 1.'}
    On the right: cos θ = ⟨φ(x), φ(x′)⟩ = e^(−(x − x′)²/2) = <span class="font-mono">{cos.toFixed(3)}</span>, θ = {((theta * 180) / Math.PI).toFixed(0)}°. Equal inputs point
    the same way; distant inputs are almost orthogonal. (Bars are absolute values on a log scale; entries below 10⁻⁴ are cut off.)
  {/snippet}
</Widget>
