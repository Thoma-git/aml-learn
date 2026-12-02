<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { CACHE_TIMES } from '../../../lib/data/m11';
  import { cacheSize, generationCost } from '../../../lib/math/attention';

  /**
   * M11.6 (E8.3 parts 2, 4b; E8.6 C): (1) writing word by word in a 3-block model: without a cache every row of every
   * block is recomputed for each new word; with the cache only the new row, whose key and value join a store beside
   * each block. (2) Multiplications to write n words (log–log, slopes 3 and 2), the measured times, and a memory meter
   * for the cache, 2Lnd numbers.
   */
  let tab = $state<'write' | 'cost'>('write');
  let t = $state(4);
  let cache = $state(true);
  const LB = 3;
  const MAXT = 10;
  const counts = $derived(generationCost(t, LB, 64));

  let Lm = $state(32);
  let dm = $state(4096);
  let nm = $state(4096);
  let bytes = $state<2 | 4>(2);
  const cacheGB = $derived((cacheSize(Math.round(Lm), Math.round(nm), Math.round(dm)) * bytes) / 1e9);
  const weightsGB = $derived((12 * dm * dm * Lm * bytes) / 1e9);
  const NS = Array.from({ length: 49 }, (_, i) => 16 * 2 ** (i / 6));
  const sci = (v: number) => {
    const e = Math.floor(Math.log10(v));
    const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
    return v < 1e5 ? Math.round(v).toLocaleString('en-GB') : `${(v / 10 ** e).toFixed(2)} · 10${String(e).split('').map((c) => SUP[c] ?? c).join('')}`;
  };
</script>

<Widget
  title={tab === 'write' ? 'Writing word by word, with and without the key–value cache' : 'The cost of writing n words'}
  onreset={() => {
    tab = 'write';
    t = 4;
    cache = true;
    Lm = 32;
    dm = 4096;
    nm = 4096;
    bytes = 2;
  }}
>
  {#if tab === 'write'}
    <svg viewBox="0 0 760 330" class="block h-auto w-full font-sans" role="img" aria-label={`Writing word ${t}: ${cache ? 'only the new row is computed in each block, its key and value join the store' : 'every row of every block is computed again'}`}>
      {#each Array.from({ length: LB }, (_, l) => l) as l (l)}
        {@const bx = 40 + l * 240}
        <text x={bx} y={22} class="fill-[var(--text)] text-[13px] font-semibold">block {l + 1}</text>
        {#each Array.from({ length: MAXT }, (_, r) => r) as r (r)}
          {@const on = r < t}
          {@const computed = on && (!cache || r === t - 1)}
          <rect x={bx} y={34 + r * 28} width="92" height="24" rx="4" fill={computed ? 'color-mix(in srgb, var(--c-est) 45%, var(--surface))' : on ? 'color-mix(in srgb, var(--text-muted) 14%, var(--surface))' : 'none'} stroke={on ? (computed ? 'var(--c-est)' : 'var(--text-muted)') : 'var(--border)'} stroke-width={computed ? 2 : 1} stroke-dasharray={on ? undefined : '3 3'} />
          {#if on}<text x={bx + 46} y={34 + r * 28 + 12} dy="0.35em" text-anchor="middle" class="text-[11px] {computed ? 'fill-[var(--text)] font-semibold' : 'fill-[var(--text-muted)]'}">row {r + 1}{computed ? ' computed' : ''}</text>{/if}
          {#if cache && on}
            <rect x={bx + 104} y={34 + r * 28} width="38" height="24" rx="4" fill="color-mix(in srgb, var(--c-prior) 30%, var(--surface))" stroke="var(--c-prior)" stroke-width={r === t - 1 ? 2 : 1} />
            <text x={bx + 123} y={34 + r * 28 + 12} dy="0.35em" text-anchor="middle" class="fill-[var(--text)] text-[10px]">k, v</text>
          {/if}
        {/each}
        {#if cache}<text x={bx + 104} y={22} class="fill-[var(--c-prior-ink)] text-[12px]">store</text>{/if}
      {/each}
    </svg>
    <p class="text-sm" aria-live="polite">
      Word {t}: {cache ? `each block computes one new row (about 12d² + 2td multiplications) and appends its key and value to the store.` : `each block recomputes all ${t} rows.`}
      Multiplications so far for d = 64: without the cache <span class="font-mono">{sci(counts.recompute)}</span>, with it <span class="font-mono">{sci(counts.cached)}</span>.
    </p>
  {:else}
    <div class="grid gap-4 md:grid-cols-2">
      <div>
        <p class="mb-1 text-center text-sm">multiplications to write n words (2 blocks, d = 32)</p>
        <Plot x={[16, 4096]} y={[1e5, 1e13]} xLog yLog xTickValues={[16, 64, 256, 1024, 4096]} yTickValues={[1e5, 1e7, 1e9, 1e11]} width={420} height={290} xLabel="words n" yLabel="multiplications" label="Multiplications to write n words with and without the cache, log-log">
          <Line points={NS.map((v) => [v, generationCost(Math.round(v), 2, 32).recompute] as [number, number])} concept="lik" width={2.4} dash="6 4" />
          <Line points={[[600, generationCost(600, 2, 32).recompute]]} concept="lik" label="recompute: slope → 3" labelDx={-150} labelDy={-6} />
          <Line points={NS.map((v) => [v, generationCost(Math.round(v), 2, 32).cached] as [number, number])} concept="est" width={2.6} />
          <Line points={[[600, generationCost(600, 2, 32).cached]]} concept="est" label="with the cache: slope → 2" labelDx={-60} labelDy={22} />
        </Plot>
      </div>
      <div>
        <p class="mb-1 text-center text-sm">measured seconds (2 blocks, d = 32; depends on the machine)</p>
        <Plot x={[48, 1400]} y={[0.002, 20]} xLog yLog xTickValues={CACHE_TIMES.n} yTickValues={[0.01, 0.1, 1, 10]} width={420} height={290} xLabel="words n" yLabel="seconds" label="Measured time to write n words with and without the cache">
          <Line points={CACHE_TIMES.n.map((v, k) => [v, CACHE_TIMES.recompute[k]!] as [number, number])} concept="lik" width={2} dash="6 4" />
          <Dots points={CACHE_TIMES.n.map((v, k) => [v, CACHE_TIMES.recompute[k]!] as [number, number])} concept="lik" r={4} />
          <Line points={[[1024, 13.7]]} concept="lik" label="without: ×8 per doubling" labelDx={-170} labelDy={-6} />
          <Line points={CACHE_TIMES.n.map((v, k) => [v, CACHE_TIMES.cached[k]!] as [number, number])} concept="est" width={2.2} />
          <Dots points={CACHE_TIMES.n.map((v, k) => [v, CACHE_TIMES.cached[k]!] as [number, number])} concept="est" r={4} />
          <Line points={[[512, 0.03]]} concept="est" label="with the cache" labelDx={-40} labelDy={24} />
        </Plot>
      </div>
      <div class="rounded-md border border-border p-3 text-sm md:col-span-2">
        <p>
          <strong>Cache</strong> 2Lnd = {sci(cacheSize(Math.round(Lm), Math.round(nm), Math.round(dm)))} numbers ≈ <span class="font-mono font-semibold">{cacheGB.toFixed(1)} GB</span>
          at {bytes} bytes each, for one text. The weights (about 12d²L) take {weightsGB.toFixed(1)} GB, so one cache is {(cacheGB / weightsGB).toFixed(2)} of the weights.
        </p>
      </div>
    </div>
  {/if}
  {#snippet controls()}
    <Segmented label="View" bind:value={tab} options={[{ value: 'write', label: 'writing' }, { value: 'cost', label: 'cost and memory' }]} />
    {#if tab === 'write'}
      <button type="button" onclick={() => (t = 1)} disabled={t <= 1} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Start over</button>
      <button type="button" onclick={() => (t = Math.min(MAXT, t + 1))} disabled={t >= MAXT} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Write the next word</button>
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={cache} /> key–value cache</label>
    {:else}
      <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-3">
        <Slider label="blocks L" bind:value={Lm} min={1} max={96} step={1} format={(v) => String(Math.round(v))} />
        <Slider label="row width d" bind:value={dm} min={256} max={16384} log format={(v) => String(Math.round(v))} />
        <Slider label="words n" bind:value={nm} min={256} max={131072} log format={(v) => String(Math.round(v))} />
      </div>
      <Segmented label="Bytes per number" bind:value={bytes} options={[{ value: 2, label: '2 bytes' }, { value: 4, label: '4 bytes' }]} />
      <button type="button" onclick={() => { Lm = 32; dm = 4096; nm = 4096; bytes = 2; }} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">L = 32, d = n = 4096</button>
    {/if}
  {/snippet}
  {#snippet caption()}
    {#if tab === 'write'}
      The mask guarantees that earlier rows never change when a word is added, and they enter the new row only through their keys and values. Keeping
      those turns O(L(n³d + n²d²)) multiplications into O(L(n²d + nd²)).
    {:else}
      Without the cache, twice as many words cost about eight times as much once n ≫ d; with it about four times. In the measurement the cached
      time grows roughly like n: for rows this narrow the nd² part and the fixed cost per call outweigh the n²d part.
    {/if}
  {/snippet}
</Widget>
