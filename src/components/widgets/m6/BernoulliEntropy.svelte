<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Handle from '../../plot/Handle.svelte';
  import { bernoulliEntropy, surprise } from '../../../lib/math/maxent';

  /**
   * M6.1: the surprise function s(p) = −log p and the Bernoulli entropy H(p) = −p log p − (1 − p) log(1 − p),
   * which is the sum of the two dashed contributions. One p drives both panels.
   */
  let p = $state(0.2);
  const PS = Array.from({ length: 199 }, (_, i) => (i + 1) / 200);
  const LOG2 = Math.log(2);
  const part = (q: number) => (q > 0 ? -q * Math.log(q) : 0);
  const clampP = (v: number) => Math.min(0.995, Math.max(0.005, v));
</script>

<Widget title="Surprise and the entropy of a coin" onreset={() => (p = 0.2)}>
  <div class="grid gap-4 lg:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">surprise s(p) = −log p</p>
      <Plot x={[0, 1]} y={[0, 4]} width={460} height={290} xLabel="probability p of the outcome" yLabel="surprise (nats)" yTickValues={[0, 1, 2, 3]} label="Surprise as a function of probability">
        <Line points={PS.map((q) => [q, surprise(q)] as [number, number])} concept="muted" width={2.2} />
        <Line points={[[0.05, surprise(0.05)]]} concept="muted" label="−log p" labelDx={10} labelDy={0} />
        <Line points={[[p, 0], [p, surprise(p)]]} concept="est" width={1} dash="3 3" />
        <Line points={[[1 - p, 0], [1 - p, surprise(1 - p)]]} concept="est" width={1} dash="3 3" />
        <Handle x={p} y={surprise(p)} axis="x" concept="est" label="probability of heads" valuetext={`p = ${p.toFixed(2)}, surprise of heads ${surprise(p).toFixed(2)} nats`} step={[0.01, 0]} bounds={{ x: [0.005, 0.995] }} onchange={(x) => (p = clampP(x))} />
        <Line points={[[p, surprise(p)]]} concept="est" label="heads" labelDx={10} labelDy={4} />
        <Line points={[[1 - p, surprise(1 - p)]]} concept="est" label="tails" labelDx={6} labelDy={-8} />
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">entropy H(p) = p·s(p) + (1 − p)·s(1 − p)</p>
      <Plot x={[0, 1]} y={[0, 0.8]} width={460} height={290} xLabel="probability p of heads" yLabel="entropy (nats)" yTickValues={[0, 0.2, 0.4, 0.6]} label="Entropy of a coin as a function of the probability of heads">
        <Line points={[[0, LOG2], [1, LOG2]]} concept="muted" width={1} dash="4 4" label="log 2" labelDx={-44} labelDy={-8} />
        <Line points={PS.map((q) => [q, part(q)] as [number, number])} concept="muted" width={1.2} dash="2 3" />
        <Line points={PS.map((q) => [q, part(1 - q)] as [number, number])} concept="muted" width={1.2} dash="6 3" />
        <Line points={[[0.06, part(0.06) + 0.03]]} concept="muted" label="−p log p" labelDx={0} labelDy={-4} />
        <Line points={[[1 - 1 / Math.E, 1 / Math.E]]} concept="muted" label="−(1−p) log(1−p)" labelDx={-20} labelDy={-8} />
        <Line points={[0, ...PS, 1].map((q) => [q, bernoulliEntropy(q)] as [number, number])} concept="est" width={2.6} />
        <Handle x={p} y={bernoulliEntropy(p)} axis="x" concept="est" label="probability of heads" valuetext={`p = ${p.toFixed(2)}, entropy ${bernoulliEntropy(p).toFixed(3)} nats`} step={[0.01, 0]} bounds={{ x: [0.005, 0.995] }} onchange={(x) => (p = clampP(x))} />
      </Plot>
    </div>
  </div>
  {#snippet caption()}
    p = {p.toFixed(2)}: heads surprises by {surprise(p).toFixed(2)}, tails by {surprise(1 - p).toFixed(2)} nats; on average H = <span class="font-mono">{bernoulliEntropy(p).toFixed(3)}</span>
    nats. The fair coin (p = ½) is the most unpredictable, H = log 2 = {LOG2.toFixed(3)}; at p = 0 or 1 the outcome is certain and H = 0. Drag either handle or use the arrow keys.
  {/snippet}
</Widget>
