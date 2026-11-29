<script lang="ts">
  import Segmented from '../../plot/Segmented.svelte';

  /**
   * M1.9: apply a transformation of each scale type to the same measurements and see which
   * statements about the data survive it.
   */
  const xs = [1.2, 2.0, 2.5, 3.1, 4.0, 4.4, 5.6, 7.0, 9.5];
  const perm = [6, 2, 8, 0, 4, 1, 7, 3, 5]; // a bijection that scrambles the values
  type Kind = 'nominal' | 'ordinal' | 'interval' | 'ratio' | 'absolute';
  let kind = $state<Kind>('ordinal');

  const transforms: Record<Kind, { label: string; formula: string; f: (x: number, i: number) => number }> = {
    nominal: { label: 'nominal', formula: 'any bijection (relabelling)', f: (_x, i) => xs[perm[i]!]! },
    ordinal: { label: 'ordinal', formula: 'f(x) = x²/3 (strictly increasing)', f: (x) => (x * x) / 3 },
    interval: { label: 'interval', formula: 'f(x) = 1.8x + 32', f: (x) => 1.8 * x + 32 },
    ratio: { label: 'ratio', formula: 'f(x) = 2.5x', f: (x) => 2.5 * x },
    absolute: { label: 'absolute', formula: 'f(x) = x', f: (x) => x },
  };
  const t = $derived(transforms[kind]);
  const ys = $derived(xs.map((x, i) => t.f(x, i)));

  const mean = (v: number[]) => v.reduce((s, a) => s + a, 0) / v.length;
  const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;
  const ranks = (v: number[]) => v.map((a) => v.filter((b) => b < a).length);
  const same = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a));
  // where does f send the statistic of the original data? (only defined for value-wise f)
  const fOf = (v: number) => (kind === 'nominal' ? NaN : t.f(v, 0));
  const checks = $derived([
    { name: 'order of the values (ranks)', ok: ranks(xs).every((r, i) => r === ranks(ys)[i]) },
    { name: 'median of f(x) = f(median of x)', ok: same(median(ys), fOf(median(xs))) },
    { name: 'mean of f(x) = f(mean of x)', ok: same(mean(ys), fOf(mean(xs))) },
    { name: 'ratios of differences, (x₃ − x₁)/(x₂ − x₁)', ok: same((ys[2]! - ys[0]!) / (ys[1]! - ys[0]!), (xs[2]! - xs[0]!) / (xs[1]! - xs[0]!)) },
    { name: 'ratios of values, x₂/x₁', ok: same(ys[1]! / ys[0]!, xs[1]! / xs[0]!) },
    { name: 'the values themselves', ok: ys.every((y, i) => same(y, xs[i]!)) },
  ]);
  const lo = $derived(Math.min(...ys));
  const hi = $derived(Math.max(...ys));
  const px = (v: number, a: number, b: number) => 70 + ((v - a) / (b - a || 1)) * 500;
</script>

<figure data-widget class="not-prose my-6 rounded-xl border border-border bg-surface p-3 font-sans sm:p-4">
  <p class="mb-2 text-sm font-semibold">What survives a transformation?</p>
  <Segmented label="Scale type of the transformation" bind:value={kind} options={(Object.keys(transforms) as Kind[]).map((k) => ({ value: k, label: transforms[k].label }))} />
  <p class="mt-2 text-sm text-muted">Admissible transformation: {t.formula}</p>
  <svg viewBox="0 0 600 150" class="mx-auto mt-2 w-full max-w-2xl" role="img" aria-label="The measurements before and after the transformation, with lines connecting each value to its image">
    <text x="8" y="44" class="fill-[var(--text-muted)] text-[13px] italic">x</text>
    <text x="8" y="116" class="fill-[var(--text-muted)] text-[13px] italic">f(x)</text>
    <line x1="60" x2="580" y1="40" y2="40" stroke="var(--border)" />
    <line x1="60" x2="580" y1="112" y2="112" stroke="var(--border)" />
    {#each xs as x, i (i)}
      <line x1={px(x, 1.2, 9.5)} y1="40" x2={px(ys[i]!, lo, hi)} y2="112" stroke="var(--text-muted)" stroke-width="0.8" />
      <circle cx={px(x, 1.2, 9.5)} cy="40" r="5" fill="var(--c-data)" />
      <circle cx={px(ys[i]!, lo, hi)} cy="112" r="5" fill="var(--c-est)" />
      <text x={px(x, 1.2, 9.5)} y="28" text-anchor="middle" class="fill-[var(--text-muted)] text-[10px]">{x}</text>
    {/each}
  </svg>
  <ul class="mt-2 grid gap-1 text-sm sm:grid-cols-2" aria-live="polite">
    {#each checks as c (c.name)}
      <li class="flex items-baseline gap-2">
        <span class={c.ok ? 'font-semibold text-c-truth' : 'font-semibold text-c-post'} aria-hidden="true">{c.ok ? '✓' : '✗'}</span>
        <span>{c.name}<span class="sr-only">{c.ok ? ': preserved' : ': not preserved'}</span></span>
      </li>
    {/each}
  </ul>
  <figcaption class="mt-3 text-sm text-muted">
    A statement about the data is meaningful on a scale only if every admissible transformation keeps it. Ordinal data keep their order and median, not their
    mean; interval data keep ratios of differences (°C vs °F), not ratios of values; ratio data (Kelvin) keep both; absolute data keep everything.
  </figcaption>
</figure>
