<script lang="ts">
  import Widget from '../../plot/Widget.svelte';

  /**
   * M7.3: label Y (cow, camel) × environment W (grass, desert). Only the diagonal is ever photographed; the
   * off-diagonal cells are counterfactuals. Pick a cell to see what a shape reader and a background reader answer.
   */
  type Animal = 'cow' | 'camel';
  type Ground = 'grass' | 'desert';
  const CELLS: { y: Animal; w: Ground }[] = [
    { y: 'cow', w: 'grass' },
    { y: 'cow', w: 'desert' },
    { y: 'camel', w: 'grass' },
    { y: 'camel', w: 'desert' },
  ];
  let sel = $state(1);
  const observed = (c: { y: Animal; w: Ground }) => (c.y === 'cow') === (c.w === 'grass');
  const cur = $derived(CELLS[sel]!);
  const shortcut = (w: Ground): Animal => (w === 'grass' ? 'cow' : 'camel');
</script>

{#snippet animal(y: Animal, ghost: boolean)}
  <g fill={ghost ? 'none' : 'var(--text-muted)'} stroke="var(--text)" stroke-width="1.6" stroke-dasharray={ghost ? '4 3' : undefined} opacity={ghost ? 0.85 : 1}>
    {#if y === 'cow'}
      <rect x="40" y="42" width="62" height="28" rx="8" />
      <rect x="98" y="34" width="20" height="16" rx="5" />
      {#each [46, 58, 84, 94] as lx (lx)}<rect x={lx} y="68" width="5" height="20" />{/each}
    {:else}
      <path d="M40 66 Q44 48 60 50 Q70 26 80 50 Q92 50 96 60 L100 66 Z" />
      <path d="M96 60 L110 30 L120 30 L118 38 L112 38 L102 66 Z" />
      {#each [46, 58, 84, 94] as lx (lx)}<rect x={lx} y="64" width="5" height="24" />{/each}
    {/if}
  </g>
{/snippet}

{#snippet ground(w: Ground)}
  <g stroke="var(--text-muted)" stroke-width="1.3" fill="none">
    {#if w === 'grass'}
      {#each Array.from({ length: 14 }, (_, i) => 8 + i * 10.5) as gx (gx)}<path d={`M${gx} 100 l3 -9 M${gx + 4} 100 l-2 -7`} />{/each}
    {:else}
      <path d="M0 98 Q25 86 50 96 T100 94 T150 96" />
      <path d="M0 104 Q30 96 60 102 T150 100" />
    {/if}
  </g>
{/snippet}

<Widget title="Counterfactuals: the cells we never photograph" onreset={() => (sel = 1)}>
  <div class="grid gap-4 md:grid-cols-[auto_1fr] md:items-start">
    <div class="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] gap-2 text-sm" role="group" aria-label="Label by environment grid">
      <span></span><span class="text-center font-medium">grass</span><span class="text-center font-medium">desert</span>
      {#each ['cow', 'camel'] as const as y (y)}
        <span class="self-center pr-1 font-medium">{y}</span>
        {#each CELLS.filter((c) => c.y === y) as c (c.w)}
          {@const i = CELLS.indexOf(c)}
          <button
            type="button"
            aria-pressed={sel === i}
            onclick={() => (sel = i)}
            class={`w-full sm:w-36 rounded-lg border-2 p-1 ${sel === i ? 'border-link' : 'border-border'} ${observed(c) ? 'bg-surface' : 'border-dashed bg-surface-2'}`}
          >
            <svg viewBox="0 0 150 108" class="block h-auto w-full" aria-hidden="true">
              {@render ground(c.w)}
              {@render animal(c.y, !observed(c))}
              {#if !observed(c)}<text x="132" y="22" text-anchor="middle" class="fill-[var(--text)] text-[22px] font-bold">?</text>{/if}
            </svg>
            <span class="block text-xs text-muted"><span class="sr-only">{c.y} on {c.w}: </span>{observed(c) ? 'in the data' : 'counterfactual'}</span>
          </button>
        {/each}
      {/each}
    </div>
    <div class="text-sm" aria-live="polite">
      <p class="mb-2 font-medium">The {cur.y} {cur.w === 'grass' ? 'on grass' : 'in the desert'}{observed(cur) ? ' – a photo we have.' : ' – had W been forced to ' + cur.w + '.'}</p>
      <dl class="space-y-2">
        <div class="rounded border border-border p-2">
          <dt class="font-medium">invariant model (reads the shape)</dt>
          <dd>answers <b>{cur.y}</b> – the same in both columns of this row: forcing W changes nothing it reads.</dd>
        </div>
        <div class="rounded border border-border p-2">
          <dt class="font-medium">shortcut model (reads the background)</dt>
          <dd>
            answers <b>{shortcut(cur.w)}</b> – {shortcut(cur.w) === cur.y ? 'right here, as on every photo in the data' : 'wrong: the same animal gets a different answer when only W changes'}.
          </dd>
        </div>
      </dl>
      <p class="mt-3 text-xs text-muted">Both models are perfect on the photos we have (the diagonal). They differ only in the counterfactual cells, which no dataset contains.</p>
    </div>
  </div>
</Widget>
