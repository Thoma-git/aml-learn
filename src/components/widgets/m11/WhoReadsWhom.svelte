<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Region from '../../plot/Region.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { DE, EN, translationEmbeddings } from '../../../lib/data/m11';
  import { attention } from '../../../lib/math/attention';
  import { viridis } from '../../plot/colormap';
  import type { P2 } from '../../../lib/math/svm';

  /**
   * M11.2 (E8.3 parts 3, 4a): (1) the weight block S of cross-attention from a German sentence (queries) to an English
   * one (keys and values), with embeddings built so that a word and its translation point the same way; click a row;
   * a toggle turns it into self-attention on the English sentence. (2) Block sizes: Q, K, V, A, S, O change with n and
   * m, the weights 2dd_k + d·d_v do not. (3) An image reading a prompt: n·m scores against n² for self-attention.
   */
  let tab = $state<'heat' | 'sizes' | 'image'>('heat');
  let same = $state(false);
  let row = $state(1);
  const EMB = translationEmbeddings();
  const SC = 3; // W_Q = W_K = 3I, W_V = I
  const res = $derived.by(() => {
    const Q = (same ? EMB.en : EMB.de).map((r) => r.map((v) => SC * v));
    const K = EMB.en.map((r) => r.map((v) => SC * v));
    return attention(Q, K, EMB.en);
  });
  const rows = $derived(same ? EN : DE);
  const CELL = 52;
  const X0 = 96;
  const Y0 = 70;

  let n = $state(6);
  let m = $state(9);
  let d = $state(8);
  const dk = 4;
  const dv = 4;
  const U = 9; // pixels per unit in the block diagram

  let side = $state(64);
  const N_IMG = $derived(Math.round(side) ** 2);
  const fmtInt = (v: number) => v.toLocaleString('en-GB');
</script>

<Widget
  title={tab === 'heat' ? (same ? 'Self-attention: the sentence reads itself' : 'Cross-attention: each German word reads the English sentence') : tab === 'sizes' ? 'Which blocks grow with the sentences, and which do not' : 'An image reads a prompt'}
  onreset={() => {
    tab = 'heat';
    same = false;
    row = 1;
    n = 6;
    m = 9;
    d = 8;
    side = 64;
  }}
>
  {#if tab === 'heat'}
    <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <svg viewBox="0 0 440 410" class="block h-auto w-full max-w-[520px] font-sans" role="group" aria-label="Weight block S: one row per reading word, one column per English word">
        {#each EN as w, j (j)}
          <text x={X0 + j * CELL + CELL / 2} y={Y0 - 10} text-anchor="middle" class="fill-[var(--text)] text-[13px]">{w}</text>
        {/each}
        <text x={X0 + 3 * CELL} y={Y0 - 34} text-anchor="middle" class="fill-[var(--text-muted)] text-[12px]">keys and values: English</text>
        {#each res.S as srow, i (i)}
          <g
            role="button"
            tabindex="0"
            aria-pressed={i === row}
            class="cursor-pointer outline-none [&:focus-visible>rect.frame]:stroke-[var(--focus)]"
            onclick={() => (row = i)}
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                row = i;
              }
            }}
          >
            <text x={X0 - 10} y={Y0 + i * CELL + CELL / 2} dy="0.35em" text-anchor="end" class="text-[13px] {i === row ? 'fill-[var(--c-est-ink)] font-semibold' : 'fill-[var(--text)]'}">{rows[i]}</text>
            {#each srow as s, j (j)}
              <rect x={X0 + j * CELL} y={Y0 + i * CELL} width={CELL - 2} height={CELL - 2} fill={viridis(s)} />
              <text x={X0 + j * CELL + CELL / 2 - 1} y={Y0 + i * CELL + CELL / 2} dy="0.35em" text-anchor="middle" class="text-[11px]" fill={s > 0.55 ? '#111' : '#f5f5f5'}>{s.toFixed(2)}</text>
            {/each}
            <rect class="frame" x={X0 - 3} y={Y0 + i * CELL - 2} width={EN.length * CELL + 3} height={CELL + 2} fill="none" stroke={i === row ? 'var(--c-est)' : 'transparent'} stroke-width="2.5" rx="4" />
          </g>
        {/each}
        <text x={18} y={Y0 + 3 * CELL} text-anchor="middle" transform={`rotate(-90 18 ${Y0 + 3 * CELL})`} class="fill-[var(--text-muted)] text-[12px]">queries: {same ? 'English' : 'German'}</text>
      </svg>
      <div class="space-y-2 self-center text-sm">
        <p>Row <strong>{rows[row]}</strong> of S: its weights on the six English words, positive and summing to 1.</p>
        <p>
          New row o = {res.S[row]!
            .map((s, j) => ({ s, j }))
            .filter((x) => x.s >= 0.05)
            .sort((a, b) => b.s - a.s)
            .map((x) => `${x.s.toFixed(2)} · v(${EN[x.j]})`)
            .join(' + ')}{res.S[row]!.some((s) => s < 0.05) ? ' + small rest' : ''}.
        </p>
        <p class="text-muted">
          The two English “the” rows are identical (no positions yet), so any word that reads one reads the other equally: {same ? 'the first “the” splits its weight between both.' : '“die” and “der” each split their weight between them.'}
        </p>
      </div>
    </div>
  {:else if tab === 'sizes'}
    {@const blocks = [
      { name: 'E (queries)', r: n, c: d, x: 0, y: 0, grows: true },
      { name: 'Q', r: n, c: dk, x: 0, y: 1, grows: true },
      { name: 'A, S', r: n, c: m, x: 1, y: 1, grows: true },
      { name: 'O', r: n, c: dv, x: 2, y: 1, grows: true },
      { name: 'E (keys/values)', r: m, c: d, x: 1, y: 0, grows: true },
      { name: 'K', r: m, c: dk, x: 2, y: 0, grows: true },
      { name: 'V', r: m, c: dv, x: 3, y: 0, grows: true },
    ]}
    <div class="grid gap-4 lg:grid-cols-[3fr_1fr]">
      <svg viewBox="0 0 640 470" class="block h-auto w-full font-sans" role="img" aria-label="Block diagram of the blocks of a cross-attention layer, drawn to scale">
        {#each blocks as b (b.name)}
          {@const bx = 20 + b.x * 155}
          {@const by = 30 + b.y * 230}
          <rect x={bx} y={by} width={b.c * U} height={b.r * U} fill="color-mix(in srgb, var(--c-est) 22%, var(--surface))" stroke="var(--c-est)" stroke-width="1.4" />
          <text x={bx} y={by - 8} class="fill-[var(--text)] text-[13px] font-semibold">{b.name}</text>
          <text x={bx + b.c * U + 6} y={by + 12} class="fill-[var(--text-muted)] text-[12px]">{b.r} × {b.c}</text>
        {/each}
        <g transform="translate(470 290)">
          {#each [{ name: 'Q', c: dk }, { name: 'K', c: dk }, { name: 'V', c: dv }] as wb, k (wb.name)}
            <rect x={k * 55} y={0} width={wb.c * U} height={d * U} fill="color-mix(in srgb, var(--c-prior) 25%, var(--surface))" stroke="var(--c-prior)" stroke-width="1.4" />
            <text x={k * 55} y={-8} class="fill-[var(--text)] text-[13px] font-semibold">W<tspan baseline-shift="sub" font-size="10">{wb.name}</tspan></text>
          {/each}
          <text x={0} y={d * U + 18} class="fill-[var(--text-muted)] text-[12px]">weights: {d} × {dk}, {d} × {dk}, {d} × {dv}</text>
        </g>
      </svg>
      <div class="space-y-2 self-center text-sm">
        <p><strong>Weights</strong> 2dd<sub>k</sub> + dd<sub>v</sub> = <span class="font-mono">{2 * d * dk + d * dv}</span> – the same for every n and m.</p>
        <p><strong>Scores</strong> n · m = <span class="font-mono">{n * m}</span>; one row of S per German word.</p>
        <p class="text-muted">Orange blocks are learned; blue ones are computed for each sentence pair and change size with it.</p>
      </div>
    </div>
  {:else}
    <div class="mx-auto max-w-2xl">
      <Plot x={[0.4, 2.6]} y={[1, 1e9]} yLog yTickValues={[1, 1e3, 1e6]} xTickValues={[]} width={600} height={300} yLabel="number of scores" label="Number of scores for cross-attention to a 77-row prompt and for self-attention among the image positions">
        <Region points={[[0.75, 1], [1.25, 1], [1.25, N_IMG * 77], [0.75, N_IMG * 77]]} concept="est" fillOpacity={0.6} strokeWidth={1.2} />
        <Region points={[[1.75, 1], [2.25, 1], [2.25, N_IMG * N_IMG], [1.75, N_IMG * N_IMG]]} concept="lik" fillOpacity={0.5} strokeWidth={1.2} />
        <Line points={[[1, N_IMG * 77]]} concept="est" label={fmtInt(N_IMG * 77)} labelDx={-30} labelDy={-8} />
        <Line points={[[2, N_IMG * N_IMG]]} concept="lik" label={fmtInt(N_IMG * N_IMG)} labelDx={-40} labelDy={-8} />
        <Line points={[[1, 2]]} concept="muted" label="cross: n · 77" labelDx={-40} labelDy={-8} />
        <Line points={[[2, 2]]} concept="muted" label="self: n²" labelDx={-24} labelDy={-8} />
      </Plot>
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={tab} options={[{ value: 'heat', label: 'who reads whom' }, { value: 'sizes', label: 'block sizes' }, { value: 'image', label: 'image and prompt' }]} />
    {#if tab === 'heat'}
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={same} /> same sentence (self-attention)</label>
    {:else if tab === 'sizes'}
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-3">
        <Slider label="German words n" bind:value={n} min={1} max={14} step={1} format={(v) => String(Math.round(v))} />
        <Slider label="English words m" bind:value={m} min={1} max={14} step={1} format={(v) => String(Math.round(v))} />
        <Slider label="row width d" bind:value={d} min={4} max={14} step={1} format={(v) => String(Math.round(v))} />
      </div>
    {:else}
      <Slider label="image side (positions per side)" bind:value={side} min={8} max={128} step={8} format={(v) => `${Math.round(v)} × ${Math.round(v)}`} />
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if tab === 'heat'}
      W<sub>Q</sub> = W<sub>K</sub> = 3I and W<sub>V</sub> = I on toy embeddings in which a word and its translation point the same way. Click or focus a row to read it. S is
      {same ? '6 × 6' : `${DE.length} × ${EN.length} (n × m)`}; every row sums to 1, but a column need not – a word can be read by many words or by none.
    {:else if tab === 'sizes'}
      Q, A, S and O have one row per query word; K and V one row per key word; A and S are n × m. The weight blocks depend only on d, d<sub>k</sub> = {dk} and d<sub>v</sub> = {dv}.
    {:else}
      {Math.round(side)} × {Math.round(side)} = {fmtInt(N_IMG)} image positions reading a 77-row prompt: {fmtInt(N_IMG * 77)} scores. Self-attention among the
      positions would need {fmtInt(N_IMG * N_IMG)}, {(N_IMG / 77).toFixed(1)} times as many – it grows like n², cross-attention like n.
    {/if}
  {/snippet}
</Widget>
