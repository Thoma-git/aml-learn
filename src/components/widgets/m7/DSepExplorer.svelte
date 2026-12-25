<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import CausalGraph from '../../plot/CausalGraph.svelte';
  import { allPaths, pathStatus, type DAG, type Triple } from '../../../lib/math/causal';
  import { GRAPHS } from '../../../lib/data/m7';

  /**
   * M7.5 / M7.6 key widget: pick two nodes and an observed set Z (click nodes to observe them). Every path between
   * the two nodes is listed with its triples; the first blocking triple is named. One open path means dependence.
   * No quiz: the explorer always shows the reasoning.
   */
  let { presets, title = 'd-separation explorer: every path, every triple', name: figure }: { presets: string[]; title?: string; name?: string } = $props();
  // svelte-ignore state_referenced_locally
  const first = presets[0]!;
  let id = $state(first);
  const P = $derived(GRAPHS[id]!);
  const q0 = (pid: string) => GRAPHS[pid]!.questions?.[0];
  let a = $state(q0(first)?.a ?? GRAPHS[first]!.g.nodes[0]!);
  let b = $state(q0(first)?.b ?? GRAPHS[first]!.g.nodes.at(-1)!);
  let Z = $state<string[]>([]);
  /** selected path; −1 = automatic (the first open path, else the first path) */
  let sel = $state(-1);

  function choose(pid: string) {
    id = pid;
    const q = q0(pid);
    a = q?.a ?? GRAPHS[pid]!.g.nodes[0]!;
    b = q?.b ?? GRAPHS[pid]!.g.nodes.at(-1)!;
    Z = q ? [...q.z] : [];
    sel = -1;
  }
  const toggle = (n: string) => {
    if (n === a || n === b) return;
    sel = -1;
    Z = Z.includes(n) ? Z.filter((v) => v !== n) : [...Z, n];
  };
  const name = (n: string) => (P.labels?.[n] ?? n).replace('^⊥_', '⊥');
  const statuses = $derived(allPaths(P.g, a, b).map((p) => pathStatus(P.g, p, new Set(Z))));
  const separated = $derived(statuses.every((s) => !s.open));
  const idx = $derived(sel >= 0 && sel < statuses.length ? sel : Math.max(0, statuses.findIndex((s) => s.open)));
  const cur = $derived(statuses[idx]);
  const arrow = (g: DAG, u: string, v: string) => (g.edges.some(([x, y]) => x === u && y === v) ? '→' : '←');
  const why = (t: Triple) => {
    const n = name(t.node);
    if (t.kind === 'collider') return t.blocked ? `collider at ${n}, neither it nor a descendant observed: blocked` : `collider at ${n}, opened because ${name(t.openedBy!)} is observed`;
    return t.blocked ? `${t.kind} at ${n}, ${n} observed: blocked` : `${t.kind} at ${n}, not observed: open`;
  };
  const zText = $derived(Z.length ? Z.map(name).join(', ') : '∅');
  const qText = (q: { a: string; b: string; z: string[] }) => `${name(q.a)} ⊥⊥ ${name(q.b)}${q.z.length ? ' | ' + q.z.map(name).join(', ') : ''} ?`;
</script>

<Widget name={figure} state={{ id, a, b, Z: [...Z] }} title={title} onreset={() => choose(first)}>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <div>
      <CausalGraph
        g={P.g}
        pos={P.pos}
        labels={P.labels}
        hidden={P.hidden}
        observed={Z}
        endpoints={[a, b]}
        path={cur?.path ?? []}
        pathOpen={cur?.open ?? true}
        blockedAt={cur ? cur.triples.filter((t) => t.blocked).map((t) => t.node) : []}
        edgeLabels={P.edgeLabels}
        aspect={P.aspect ?? 0.6}
        width={520}
        label={`Causal graph ${P.name}; click a node to observe it`}
        onnode={toggle}
      />
      <p class="mt-1 text-xs text-muted">Blue border: the two end nodes. Click a node (or focus it and press Enter) to observe it: shaded with a double border. Dashed node: hidden.</p>
    </div>
    <div class="text-sm">
      <p class="mb-2" aria-live="polite">
        {#if separated}
          <b>{name(a)} ⊥⊥ {name(b)} | {zText}</b>: every path is blocked{statuses.length === 0 ? ' (there is no path at all)' : ''}.
        {:else}
          <b>{name(a)} and {name(b)} are dependent given {zText}</b>: at least one path is open.
        {/if}
      </p>
      <ol class="space-y-1.5">
        {#each statuses as s, i (s.path.join())}
          <li>
            <button
              type="button"
              aria-pressed={idx === i}
              onclick={() => (sel = i)}
              class={`w-full rounded border px-2 py-1 text-left ${idx === i ? 'border-link bg-surface-2' : 'border-border hover:border-link'}`}
            >
              <span class="flex justify-between gap-2">
                <span class="font-mono text-xs">{s.path.map((n, k) => (k === 0 ? name(n) : `${arrow(P.g, s.path[k - 1]!, n)} ${name(n)}`)).join(' ')}</span>
                <span class={`text-xs font-semibold ${s.open ? 'text-c-post' : 'text-muted'}`}>{s.open ? 'open' : 'blocked'}</span>
              </span>
              {#if idx === i}
                <ul class="mt-1 list-disc pl-4 text-xs text-muted">
                  {#each s.triples as t (t.at)}
                    <li>{why(t)}</li>
                  {/each}
                  {#if s.triples.length === 0}<li>direct edge: always open</li>{/if}
                </ul>
              {/if}
            </button>
          </li>
        {/each}
      </ol>
    </div>
  </div>
  {#snippet controls()}
    <label class="flex max-w-full items-center gap-2 text-sm"
      >Graph
      <select class="min-w-0 rounded border border-border bg-surface px-2 py-1" value={id} onchange={(e) => choose((e.currentTarget as HTMLSelectElement).value)}>
        {#each presets as pid (pid)}<option value={pid}>{GRAPHS[pid]!.name}</option>{/each}
      </select>
    </label>
    <label class="flex max-w-full items-center gap-2 text-sm"
      >from
      <select class="min-w-0 rounded border border-border bg-surface px-2 py-1" bind:value={a} onchange={() => { Z = Z.filter((v) => v !== a); sel = -1; }}>
        {#each P.g.nodes.filter((n) => n !== b) as n (n)}<option value={n}>{name(n)}</option>{/each}
      </select>
    </label>
    <label class="flex max-w-full items-center gap-2 text-sm"
      >to
      <select class="min-w-0 rounded border border-border bg-surface px-2 py-1" bind:value={b} onchange={() => { Z = Z.filter((v) => v !== b); sel = -1; }}>
        {#each P.g.nodes.filter((n) => n !== a) as n (n)}<option value={n}>{name(n)}</option>{/each}
      </select>
    </label>
    {#if P.questions}
      <div class="flex flex-wrap gap-1.5 text-sm" role="group" aria-label="Questions for this graph">
        {#each P.questions as q (qText(q))}
          <button
            type="button"
            class="rounded-md border border-border px-2 py-1 font-mono text-xs hover:border-link"
            onclick={() => {
              a = q.a;
              b = q.b;
              Z = [...q.z];
              sel = -1;
            }}>{qText(q)}</button
          >
        {/each}
      </div>
    {/if}
  {/snippet}
  {#snippet caption()}
    Rules for a consecutive triple on a path: a chain (→ B →) or fork (← B →) is blocked when B is observed; a collider (→ B ←) is blocked unless B or one of its
    descendants is observed. A path is open only if none of its triples blocks it. Bold vermilion edges: the selected path, open; dashed grey: blocked.
  {/snippet}
</Widget>
