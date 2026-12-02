<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { deadReluSetup } from '../../../lib/data/m10';
  import { inactiveUnits, LEAK, shallowOut, trainShallow, type Shallow } from '../../../lib/math/nn';

  /**
   * M10.5: one hidden layer of 24 units fitted to 40 points by full-batch gradient descent. A large learning rate
   * pushes many ReLU units to negative pre-activations on every training point; they then get zero gradient and never
   * change again (dead ReLUs). With leaky ReLU the same units keep a slope β = 0.05 and the network keeps learning.
   */
  const D = deadReluSetup();
  const H = D.net.w.length;
  const STEPS = 200;
  let eta = $state(0.4);
  let k = $state(STEPS);
  let f = $state<'relu' | 'leaky'>('relu');
  const runs = $derived({ relu: trainShallow(D.net, 'relu', D.xs, D.ys, eta, STEPS), leaky: trainShallow(D.net, 'leaky', D.xs, D.ys, eta, STEPS) });
  const lossOf = (n: Shallow, a: 'relu' | 'leaky') => D.xs.reduce((s, x, i) => s + (shallowOut(n, a, x) - D.ys[i]!) ** 2, 0) / (2 * D.xs.length);
  const losses = $derived({ relu: runs.relu.map((n) => lossOf(n, 'relu')), leaky: runs.leaky.map((n) => lossOf(n, 'leaky')) });
  const counts = $derived({
    relu: runs.relu.map((n) => inactiveUnits(n, D.xs).filter(Boolean).length),
    leaky: runs.leaky.map((n) => inactiveUnits(n, D.xs).filter(Boolean).length),
  });
  const ki = $derived(Math.round(k));
  const cur = $derived(runs[f][ki]!);
  const off = $derived(inactiveUnits(cur, D.xs));
  const XS = Array.from({ length: 161 }, (_, i) => -1.2 + i * 0.015);
  const strip = (j: number): [number, number] => [-1.1 + (2.2 * j) / (H - 1), -2.25];
  const clampL = (v: number) => Math.min(10, Math.max(1e-3, v));
</script>

<Widget
  title="Dead ReLUs after large learning-rate steps"
  onreset={() => {
    eta = 0.4;
    k = STEPS;
    f = 'relu';
  }}
>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">fit after {ki} steps ({f === 'relu' ? 'ReLU' : 'leaky ReLU'}) · circles: the 24 hidden units</p>
      <Plot x={[-1.2, 1.2]} y={[-2.6, 1.8]} width={460} height={360} xLabel="x" yLabel="y" yTickValues={[-1, 0, 1]} label="Training points, the network's fit and which hidden units are inactive on every training point">
        <Dots points={D.xs.map((x, i) => [x, D.ys[i]!] as [number, number])} concept="data" r={3} />
        <Line points={XS.map((x) => [x, Math.max(-2.6, Math.min(1.8, shallowOut(cur, f, x)))] as [number, number])} concept="est" width={2.4} />
        {#each off as dead, j (j)}
          <Dots points={[strip(j)]} concept={dead ? 'muted' : 'est'} r={4.5} hollow={dead} />
        {/each}
        <Line points={[strip(0)]} concept="muted" label="filled: active somewhere · hollow: inactive on every point" labelDx={-4} labelDy={-12} />
      </Plot>
    </div>
    <div class="space-y-2">
      <Plot x={[0, STEPS]} y={[1e-3, 10]} yLog yTickValues={[1e-3, 1e-2, 1e-1, 1, 10]} width={420} height={190} xLabel="gradient step" yLabel="loss" label="Training loss per step for ReLU and leaky ReLU">
        <Line points={losses.relu.map((v, i) => [i, clampL(v)] as [number, number])} concept="lik" width={2.4} />
        <Line points={losses.leaky.map((v, i) => [i, clampL(v)] as [number, number])} concept="lik" width={1.8} dash="6 4" />
        <Line points={[[STEPS, clampL(losses.relu[STEPS]!)]]} concept="lik" label="ReLU" labelDx={-38} labelDy={-8} />
        <Line points={[[STEPS, clampL(losses.leaky[STEPS]!)]]} concept="lik" label="leaky" labelDx={-38} labelDy={14} />
        <Line points={[[ki, 1e-3], [ki, 10]]} concept="muted" width={0.8} dash="2 3" />
      </Plot>
      <Plot x={[0, STEPS]} y={[0, H]} width={420} height={170} xLabel="gradient step" yLabel="dead ReLU units" yTickValues={[0, 8, 16, 24]} label="Number of ReLU units inactive on every training point, per step">
        <Line points={counts.relu.map((v, i) => [i, v] as [number, number])} concept="est" width={2.4} />
        <Line points={[[ki, 0], [ki, H]]} concept="muted" width={0.8} dash="2 3" />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2">
      <Slider label="learning rate η" bind:value={eta} min={0.02} max={0.5} step={0.01} log format={(v) => v.toFixed(2)} />
      <Slider label="after step" bind:value={k} min={0} max={STEPS} step={1} format={(v) => String(Math.round(v))} />
    </div>
    <Segmented label="Activation in the fit" bind:value={f} options={[{ value: 'relu', label: 'ReLU' }, { value: 'leaky', label: 'leaky ReLU' }]} />
  {/snippet}
  {#snippet caption()}
    η = {eta.toFixed(2)}, after {ki} steps. ReLU: {counts.relu[ki]} of {H} units inactive on every training point (3 start that way), loss
    {losses.relu[ki]!.toFixed(3)}. An inactive ReLU unit outputs 0 and has φ′ = 0 everywhere, so neither its incoming nor its outgoing
    weights get any gradient: it is dead for good, and the count can only grow. Leaky ReLU (slope β = {LEAK} below 0): {counts.leaky[ki]} units sit on
    their negative side everywhere, but none is dead – each still passes β times the error signal, and the loss keeps falling to
    {losses.leaky[ki]!.toFixed(3)}.
  {/snippet}
</Widget>
