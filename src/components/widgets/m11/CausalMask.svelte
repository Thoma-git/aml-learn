<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { DE, EN, translationEmbeddings, wordRows } from '../../../lib/data/m11';
  import { addRows, attention, blockForward, posEncoding, randomBlock, stackForward } from '../../../lib/math/attention';
  import { viridis } from '../../plot/colormap';

  /**
   * M11.5 (E8.3 parts 1, 3c): (1) the weights of a masked head on an 8-word sentence (upper triangle: score −∞, weight 0);
   * changing word j changes rows j, …, 8 in every block of a 3-block stack and no row before it; without the mask
   * every row changes and row i can read word i + 1. (2) Sequential steps: n for a recurrent network, L for a
   * transformer. (3) The decoder: masked self-attention among the German words, unmasked cross-attention to English.
   */
  let tab = $state<'mask' | 'parallel' | 'decoder'>('mask');
  let masked = $state(true);
  let changeAt = $state(5);
  let sel = $state(6);
  const WORDS = ['the', 'cat', 'sat', 'on', 'the', 'mat', 'and', 'slept'];
  const D = 8;
  const L = 3;
  const BLOCKS = [randomBlock(D, 2, 31), randomBlock(D, 2, 32), randomBlock(D, 2, 33)];
  const PE = posEncoding(WORDS.length, D);
  const E = addRows(wordRows(WORDS, D), PE);
  const S = $derived(blockForward(E, BLOCKS[0]!, masked).S[0]!);
  const changed = $derived.by(() => {
    const words2 = WORDS.map((w, i) => (i === changeAt - 1 ? 'dog' : w));
    const E2 = addRows(wordRows(words2, D), PE);
    const a = stackForward(E, BLOCKS, masked);
    const b = stackForward(E2, BLOCKS, masked);
    return Array.from({ length: L }, (_, l) => a[l + 1]!.map((row, i) => Math.max(...row.map((v, c) => Math.abs(v - b[l + 1]![i]![c]!))) > 1e-12));
  });
  const C = 44;
  const X0 = 70;
  const Y0 = 50;

  let blocksL = $state(6);
  const NS = Array.from({ length: 64 }, (_, i) => 2 ** (i / 6));

  const EMB = translationEmbeddings();
  const PD = posEncoding(6, 12);
  const deRows = addRows(EMB.de, PD.map((r) => r.map((v) => 0.3 * v)));
  const self = attention(deRows.map((r) => r.map((v) => 3 * v)), deRows.map((r) => r.map((v) => 3 * v)), deRows, true).S;
  const cross = attention(EMB.de.map((r) => r.map((v) => 3 * v)), EMB.en.map((r) => r.map((v) => 3 * v)), EMB.en).S;
</script>

<Widget
  title={tab === 'mask' ? 'The causal mask: no row reads the future' : tab === 'parallel' ? 'One pass trains every position' : 'The translation decoder: masked self-attention, unmasked cross-attention'}
  onreset={() => {
    tab = 'mask';
    masked = true;
    changeAt = 5;
    sel = 6;
    blocksL = 6;
  }}
>
  {#if tab === 'mask'}
    <div class="grid gap-4 lg:grid-cols-2">
      <svg viewBox="0 0 440 420" class="block h-auto w-full max-w-[480px] font-sans" role="group" aria-label="Weights of one masked head: row i reads words 1 to i">
        {#each WORDS as wd, c (c)}
          <text x={X0 + c * C + C / 2} y={Y0 - 10} text-anchor="middle" class="fill-[var(--text)] text-[12px]">{wd}</text>
        {/each}
        {#each S as row, i (i)}
          <g
            role="button"
            tabindex="0"
            aria-pressed={i + 1 === sel}
            class="cursor-pointer outline-none [&:focus-visible>rect.frame]:stroke-[var(--focus)]"
            onclick={() => (sel = i + 1)}
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                sel = i + 1;
              }
            }}
          >
            <text x={X0 - 8} y={Y0 + i * C + C / 2} dy="0.35em" text-anchor="end" class="text-[12px] {i + 1 === sel ? 'fill-[var(--c-est-ink)] font-semibold' : 'fill-[var(--text)]'}">{i + 1} {WORDS[i]}</text>
            {#each row as s, c (c)}
              {#if masked && c > i}
                <rect x={X0 + c * C} y={Y0 + i * C} width={C - 2} height={C - 2} fill="color-mix(in srgb, var(--text-muted) 22%, var(--surface))" />
              {:else}
                <rect x={X0 + c * C} y={Y0 + i * C} width={C - 2} height={C - 2} fill={viridis(s)} opacity={i + 1 === sel ? 1 : 0.8} />
                <text x={X0 + c * C + C / 2 - 1} y={Y0 + i * C + C / 2} dy="0.35em" text-anchor="middle" class="text-[10px]" fill={s > 0.55 ? '#111' : '#f5f5f5'}>{s.toFixed(2)}</text>
              {/if}
            {/each}
            <rect class="frame" x={X0 - 3} y={Y0 + i * C - 2} width={(masked ? i + 1 : WORDS.length) * C + 3} height={C + 2} fill="none" stroke={i + 1 === sel ? 'var(--c-est)' : 'transparent'} stroke-width="2.5" rx="4" />
          </g>
        {/each}
        {#if !masked && sel < WORDS.length}
          <rect x={X0 + sel * C - 1} y={Y0 + (sel - 1) * C - 1} width={C} height={C} fill="none" stroke="var(--c-lik)" stroke-width="3" />
        {/if}
      </svg>
      <div class="space-y-3">
        <p class="text-sm">Word {changeAt} (“{WORDS[changeAt - 1]}”) replaced by “dog”: which rows change in each block?</p>
        <svg viewBox="0 0 440 190" class="block h-auto w-full max-w-[480px] font-sans" role="img" aria-label={`Rows that change in each of three blocks when word ${changeAt} is replaced`}>
          {#each WORDS as wd, c (c)}
            <text x={90 + c * 42 + 20} y={18} text-anchor="middle" class="fill-[var(--text-muted)] text-[11px]">{c + 1}</text>
          {/each}
          {#each changed as rowFlags, l (l)}
            <text x={80} y={40 + l * 48 + 20} dy="0.35em" text-anchor="end" class="fill-[var(--text)] text-[12px]">block {l + 1}</text>
            {#each rowFlags as ch, c (c)}
              <rect x={90 + c * 42} y={40 + l * 48} width="38" height="40" rx="5" fill={ch ? 'color-mix(in srgb, var(--c-lik) 55%, var(--surface))' : 'var(--surface)'} stroke={ch ? 'var(--c-lik)' : 'var(--text-muted)'} stroke-width={ch ? 2 : 1} stroke-dasharray={ch ? undefined : '3 3'} />
              <text x={90 + c * 42 + 19} y={40 + l * 48 + 20} dy="0.35em" text-anchor="middle" class="text-[11px] {ch ? 'fill-[var(--text)] font-semibold' : 'fill-[var(--text-muted)]'}">{ch ? 'new' : 'same'}</text>
            {/each}
          {/each}
        </svg>
        <p class="text-sm text-muted">
          {#if masked}{changeAt > 1 ? `Rows 1–${changeAt - 1} stay exactly the same in all three blocks; every row from ${changeAt} on changes.` : 'Every row reads word 1, so every row changes.'} W<sub>O</sub>, the residual connections and the
            feed-forward network act row by row, so only attention could move information backwards – and the mask forbids it.{:else}Without the mask
            {changeAt > 1 ? `rows 1–${changeAt - 1} change too` : 'every row changes'}: every row reads every word, including the next one (pink frame) – during training
            it could simply copy its answer.{/if}
        </p>
      </div>
    </div>
  {:else if tab === 'parallel'}
    <div class="mx-auto max-w-2xl">
      <Plot x={[1, 1024]} y={[1, 1024]} xLog yLog xTickValues={[1, 8, 64, 512]} yTickValues={[1, 8, 64, 512]} width={620} height={300} xLabel="sentence length n" yLabel="steps that wait for each other" label="Sequential steps of a recurrent network and of a transformer against the sentence length">
        <Line points={NS.map((v) => [v, v] as [number, number])} concept="muted" width={2.2} dash="6 4" />
        <Line points={[[200, 200]]} concept="muted" label="recurrent network: n" labelDx={-150} labelDy={-6} />
        <Line points={[[1, blocksL], [1024, blocksL]]} concept="est" width={2.6} />
        <Line points={[[300, blocksL]]} concept="est" label={`transformer: L = ${blocksL} blocks`} labelDx={0} labelDy={-8} />
      </Plot>
    </div>
  {:else}
    <div class="grid gap-6 md:grid-cols-2">
      {#each [{ title: 'masked self-attention: German reads German', M: self, cols: DE, causal: true }, { title: 'cross-attention: German reads English (no mask)', M: cross, cols: EN, causal: false }] as panel (panel.title)}
        <div>
          <p class="mb-1 text-center text-sm">{panel.title}</p>
          <svg viewBox="0 0 330 300" class="block h-auto w-full max-w-[380px] font-sans" role="img" aria-label={panel.title}>
            {#each panel.cols as wd, c (c)}
              <text x={70 + c * 42 + 21} y={22} text-anchor="middle" class="fill-[var(--text)] text-[11px]">{wd}</text>
            {/each}
            {#each panel.M as row, i (i)}
              <text x={64} y={36 + i * 42 + 21} dy="0.35em" text-anchor="end" class="fill-[var(--text)] text-[11px]">{DE[i]}</text>
              {#each row as s, c (c)}
                <rect x={70 + c * 42} y={36 + i * 42} width="40" height="40" fill={panel.causal && c > i ? 'color-mix(in srgb, var(--text-muted) 22%, var(--surface))' : viridis(s)} />
              {/each}
            {/each}
          </svg>
        </div>
      {/each}
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={tab} options={[{ value: 'mask', label: 'mask and stack' }, { value: 'parallel', label: 'parallel training' }, { value: 'decoder', label: 'translation decoder' }]} />
    {#if tab === 'mask'}
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2">
        <Slider label="change word number" bind:value={changeAt} min={1} max={8} step={1} format={(v) => String(Math.round(v))} />
        <label class="flex items-center gap-2 self-end text-sm"><input type="checkbox" bind:checked={masked} /> causal mask</label>
      </div>
    {:else if tab === 'parallel'}
      <Slider label="blocks L" bind:value={blocksL} min={1} max={48} step={1} format={(v) => String(Math.round(v))} />
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if tab === 'mask'}
      One head of the first block, on toy embeddings with sinusoidal positions. Grey cells have score −∞ and weight e<sup>−∞</sup> = 0, so row i
      ({WORDS[sel - 1]}, word {sel}) reads words 1–{masked ? sel : WORDS.length} only. Click or focus a row to highlight it.
    {:else if tab === 'parallel'}
      With the mask, all n next-word predictions of a sentence come from one pass, and only the L blocks have to wait for each other. A
      recurrent network computes h<sub>t</sub> = f(h<sub>t−1</sub>, x<sub>t</sub>) and needs n steps in a row.
    {:else}
      Left: German word i reads German words 1–i (grey: masked). Right: every German word may read the whole English sentence, which is
      complete before writing starts – no grey cells. The German words not yet written are already hidden by the masked layer.
    {/if}
  {/snippet}
</Widget>
