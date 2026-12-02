<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Slider from '../../plot/Slider.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { EVENTS } from '../../../lib/data/m0';
  import { seqWeight, sequences } from '../../../lib/math/foundations';

  /**
   * M0.2: the sample space of n coin flips (2ⁿ sequences), two events A and B given by a rule, and the event formed
   * by ∪, ∩, \ or the complement; its elements are highlighted and P is the sum of their weights p(ω).
   */
  type Op = 'A' | 'B' | 'or' | 'and' | 'minus' | 'not';
  let n = $state(6);
  let eps = $state(0.3);
  let p = $state(0.5);
  let a = $state('many');
  let b = $state('first');
  let op = $state<Op>('A');
  const N = $derived(Math.round(n));
  const all = $derived(sequences(N));
  const ev = (id: string) => EVENTS.find((e) => e.id === id)!;
  const inA = (s: number[]) => ev(a).test(s, N, eps);
  const inB = (s: number[]) => ev(b).test(s, N, eps);
  const inE = (s: number[]) => (op === 'A' ? inA(s) : op === 'B' ? inB(s) : op === 'or' ? inA(s) || inB(s) : op === 'and' ? inA(s) && inB(s) : op === 'minus' ? inA(s) && !inB(s) : !inA(s));
  const members = $derived(all.filter(inE));
  const P = $derived(members.reduce((t, s) => t + seqWeight(s, p), 0));
  const OPS: { value: Op; label: string }[] = [
    { value: 'A', label: 'A' },
    { value: 'B', label: 'B' },
    { value: 'or', label: 'A ∪ B' },
    { value: 'and', label: 'A ∩ B' },
    { value: 'minus', label: 'A \\ B' },
    { value: 'not', label: 'Ω \\ A' },
  ];
  const opLabel = $derived(OPS.find((o) => o.value === op)!.label);
  const str = (s: number[]) => s.map((h) => (h ? 'H' : 'T')).join('');
</script>

<Widget
  title="The sample space of n coin flips"
  onreset={() => {
    n = 6;
    eps = 0.3;
    p = 0.5;
    a = 'many';
    b = 'first';
    op = 'A';
  }}
>
  <div class="flex flex-wrap gap-1 font-mono text-[11px]" role="list" aria-label={`All ${2 ** N} sequences; ${members.length} belong to the event ${opLabel}`}>
    {#each all as s (str(s))}
      <span role="listitem" class="rounded px-1 py-0.5 {inE(s) ? 'bg-[color-mix(in_srgb,var(--c-est)_30%,var(--surface))] font-semibold text-text ring-1 ring-[var(--c-est)]' : 'bg-surface-2 text-muted'}">{str(s)}</span>
    {/each}
  </div>
  {#snippet controls()}
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-3">
      <Slider label="flips n" bind:value={n} min={1} max={8} step={1} format={(v) => String(Math.round(v))} />
      <Slider label="threshold ε" bind:value={eps} min={0} max={1} step={0.05} format={(v) => v.toFixed(2)} />
      <Slider label="chance of a head p" bind:value={p} min={0.05} max={0.95} step={0.05} format={(v) => v.toFixed(2)} />
    </div>
    <label class="flex items-center gap-2 text-sm">A:
      <select bind:value={a} class="rounded border border-border bg-surface px-1.5 py-0.5">{#each EVENTS as e (e.id)}<option value={e.id}>{e.label}</option>{/each}</select>
    </label>
    <label class="flex items-center gap-2 text-sm">B:
      <select bind:value={b} class="rounded border border-border bg-surface px-1.5 py-0.5">{#each EVENTS as e (e.id)}<option value={e.id}>{e.label}</option>{/each}</select>
    </label>
    <Segmented label="Event shown" bind:value={op} options={OPS} />
  {/snippet}
  {#snippet caption()}
    Ω has 2<sup>{N}</sup> = {2 ** N} elementary events. The event {opLabel} has {members.length} of them, and
    P({opLabel}) = Σ p(ω) = <span class="font-mono font-semibold">{P.toFixed(4)}</span>{Math.abs(p - 0.5) < 1e-9 ? ` = ${members.length}/${2 ** N}` : ''}, where a sequence with h heads has weight
    p<sup>h</sup>(1 − p)<sup>n − h</sup>. Unions, intersections, differences and complements of events are events again: the events form an algebra.
  {/snippet}
</Widget>
