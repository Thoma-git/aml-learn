<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { PHOTOS } from '../../../lib/data/m7';

  /**
   * M7.7 (training penalty): twenty selected classroom photos. Four classifiers, the 0–1 loss, the MMD² penalty
   * with the linear kernel (squared difference of means, enough for outputs in {0, 1}) split by Y or not, and the
   * objective loss + λ·penalty as a function of λ.
   */
  type C = 'yawn' | 'phone' | 'one' | 'zero';
  const NAMES: Record<C, string> = { yawn: 'yawn counter', phone: 'phone counter', one: 'always “boring”', zero: 'always “not boring”' };
  const out = (c: C, day: 'wed' | 'fri', y: number) => (c === 'yawn' ? y : c === 'phone' ? (day === 'wed' ? y : 1) : c === 'one' ? 1 : 0);
  const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
  function stats(c: C) {
    const fw = PHOTOS.wed.map((y) => out(c, 'wed', y));
    const ff = PHOTOS.fri.map((y) => out(c, 'fri', y));
    const loss = (fw.filter((f, i) => f !== PHOTOS.wed[i]).length + ff.filter((f, i) => f !== PHOTOS.fri[i]).length) / 20;
    const by = (y: number) => (mean(fw.filter((_, i) => PHOTOS.wed[i] === y)) - mean(ff.filter((_, i) => PHOTOS.fri[i] === y))) ** 2;
    return { fw, ff, loss, split: by(0) + by(1), naive: (mean(fw) - mean(ff)) ** 2 };
  }
  const ALL = (Object.keys(NAMES) as C[]).map((c) => ({ c, ...stats(c) }));
  let cls = $state<C>('yawn');
  let kind = $state<'split' | 'naive'>('split');
  let lambda = $state(1);
  const S = $derived(ALL.find((s) => s.c === cls)!);
  const obj = (s: (typeof ALL)[number], l: number) => s.loss + l * (kind === 'split' ? s.split : s.naive);
  const best = $derived(ALL.reduce((b, s) => (obj(s, lambda) < obj(b, lambda) ? s : b)));
  const LS = [0, 3];
  const DASH: Record<C, string | undefined> = { yawn: undefined, phone: '7 4', one: '2 3', zero: '2 3' };
</script>

<Widget
  title="The MMD penalty in training: compare like with like"
  onreset={() => {
    cls = 'yawn';
    kind = 'split';
    lambda = 1;
  }}
>
  <div class="grid gap-4 lg:grid-cols-2">
    <div class="text-sm">
      <p class="mb-1">Photos (B = boring session); the number is the classifier's output.</p>
      {#each [['Wednesday', 'wed'], ['Friday', 'fri']] as const as [day, key] (key)}
        <div class="mb-2 flex flex-wrap items-center gap-1 sm:flex-nowrap">
          <span class="w-full shrink-0 text-xs sm:w-20">{day}</span>
          {#each PHOTOS[key] as y, i (i)}
            {@const f = key === 'wed' ? S.fw[i]! : S.ff[i]!}
            <span
              class={`flex h-9 min-w-0 flex-1 flex-col sm:w-7 sm:flex-none items-center justify-center rounded border text-[11px] leading-tight ${y ? 'border-[var(--text)] bg-surface-2' : 'border-border'} ${f !== y ? 'outline-2 outline-[var(--c-post)]' : ''}`}
              title={`${day} photo ${i + 1}: ${y ? 'boring' : 'not boring'}, output ${f}`}
            >
              <span class="font-semibold">{y ? 'B' : '·'}</span><span class="font-mono">{f}</span>
            </span>
          {/each}
        </div>
      {/each}
      <p class="text-xs text-muted">Wednesday photos are taken at a fixed time (2 of 10 boring); Friday photos only when the room looks bored (8 of 10). Vermilion outline: a wrong output.</p>
      <table class="mt-3 w-full text-left font-mono text-xs">
        <thead><tr class="border-b border-border font-sans"><th class="py-1">classifier</th><th>0–1 loss</th><th>split</th><th>naive</th></tr></thead>
        <tbody>
          {#each ALL as s (s.c)}
            <tr class={`border-b border-border/60 ${s.c === cls ? 'font-semibold' : ''}`}>
              <td class="py-1 font-sans">{NAMES[s.c]}</td><td>{s.loss.toFixed(2)}</td><td>{s.split.toFixed(2)}</td><td>{s.naive.toFixed(2)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">objective = loss + λ · {kind === 'split' ? 'penalty split by Y' : 'naive penalty'}</p>
      <Plot x={LS as [number, number]} y={[0, 2.2]} width={460} height={300} xLabel="penalty weight λ" yLabel="objective" label="Objective of each classifier as a function of the penalty weight">
        {#each ALL as s (s.c)}
          <Line points={LS.map((l) => [l, obj(s, l)] as [number, number])} concept={s.c === 'yawn' ? 'est' : s.c === 'phone' ? 'post' : 'muted'} width={s.c === cls ? 3 : 1.6} dash={DASH[s.c]} />
        {/each}
        <Line points={[[2.95, obj(ALL[0]!, 2.95)]]} concept="est" label="yawn" labelDx={-34} labelDy={-8} />
        <Line points={[[2.95, Math.min(obj(ALL[1]!, 2.95), 2.15)]]} concept="post" label="phone" labelDx={-40} labelDy={kind === 'split' ? -8 : 14} />
        <Line points={[[2.95, 0.5]]} concept="muted" label="constant" labelDx={-58} labelDy={-8} />
        <Line points={[[lambda, 0], [lambda, 2.2]]} concept="muted" width={1} dash="3 3" />
        <Dots points={[[lambda, obj(S, lambda)]]} concept={cls === 'phone' ? 'post' : cls === 'yawn' ? 'est' : 'data'} r={5} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Classifier" bind:value={cls} options={(Object.keys(NAMES) as C[]).map((c) => ({ value: c, label: NAMES[c] }))} />
    <Segmented label="Penalty" bind:value={kind} options={[{ value: 'split', label: 'split by Y' }, { value: 'naive', label: 'naive (all photos)' }]} />
    <Slider label="λ" bind:value={lambda} min={0} max={3} step={0.01} format={(v) => v.toFixed(2)} />
  {/snippet}
  {#snippet caption()}
    At λ = {lambda.toFixed(2)} the best classifier is <b>{NAMES[best.c]}</b> (objective {obj(best, lambda).toFixed(2)}).
    {#if kind === 'split'}
      Split by Y, the correct yawn counter pays nothing and wins for every λ; only the phone counter's shortcut is charged.
    {:else}
      The naive penalty charges the yawn counter 0.36 for a legitimate difference – Friday photos really are boring more often – and for λ &gt; 0.5/0.36 ≈ 1.39 a useless
      constant classifier wins.
    {/if}
    Constant classifiers always have penalty 0: the loss term is what keeps the classifier informative.
  {/snippet}
</Widget>
