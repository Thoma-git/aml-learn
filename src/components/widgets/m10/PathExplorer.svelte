<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Area from '../../plot/Area.svelte';
  import Region from '../../plot/Region.svelte';
  import Slider from '../../plot/Slider.svelte';
  import { binom, scalarChains } from '../../../lib/math/nn';
  import { rng } from '../../../lib/math/rng';

  /**
   * M10.6 (E6.6 part 3): L residual blocks; each block is either skipped (I) or used (J_i), so ∂z_L/∂z_0 is a sum over
   * 2^L paths, C(L, k) of depth k. Click blocks to choose a path. Right: ∂z_L/∂z_0 against L for the scalar sigmoid
   * chain (at most 4^{−L}) and the residual chain (between 1 and (5/4)^L), log scale.
   */
  let L = $state(3);
  let sel = $state<boolean[]>([true, false, true, false, false, false, false, false]);
  let seed = $state(11);
  const n = $derived(Math.round(L));
  const S = $derived(sel.slice(0, n));
  const depth = $derived(S.filter(Boolean).length);
  const SUB = ['₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈'];
  const term = $derived(
    depth === 0
      ? 'I'
      : S.map((on, i) => (on ? `J${SUB[i]}` : ''))
          .filter(Boolean)
          .reverse()
          .join(''),
  );
  const MAXL = 20;
  const bs = $derived.by(() => {
    const r = rng(seed);
    return Array.from({ length: MAXL }, () => r.normal());
  });
  const chains = $derived(scalarChains(bs));
  const LS = Array.from({ length: MAXL }, (_, i) => i + 1);

  // diagram geometry
  const W = 720;
  const X0 = 50;
  const X1 = W - 50;
  const Y = 100;
  const bx = (i: number) => X0 + ((i + 0.5) * (X1 - X0)) / n;
  const BW = $derived(Math.min(64, ((X1 - X0) / n) * 0.55));
  const toggle = (i: number) => (sel[i] = !sel[i]);
  const SUPS: Record<string, string> = { '-': '⁻', '+': '', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  const sci = (v: number) => {
    if (v >= 1e-3) return Number(v.toPrecision(2)).toString();
    const [m, e] = v.toExponential(1).split('e');
    return `${m} · 10${e!.split('').map((c) => SUPS[c] ?? c).join('')}`;
  };
</script>

<Widget
  title="Residual connections: a sum over 2ᴸ paths"
  onreset={() => {
    L = 3;
    sel = [true, false, true, false, false, false, false, false];
    seed = 11;
  }}
>
  <svg viewBox={`0 0 ${W} 172`} class="block h-auto w-full font-sans" role="group" aria-label="A chain of residual blocks; each block can be used or skipped">
    <!-- main line segments between blocks -->
    {#each Array.from({ length: n + 1 }, (_, i) => i) as i (i)}
      {@const xa = i === 0 ? X0 : bx(i - 1) + BW / 2}
      {@const xb = i === n ? X1 : bx(i) - BW / 2}
      <line x1={xa} y1={Y} x2={xb} y2={Y} stroke="var(--c-lik)" stroke-width="3" />
    {/each}
    {#each S as on, i (i)}
      {@const cx = bx(i)}
      {@const xa = cx - BW / 2 - 14}
      {@const xb = cx + BW / 2 + 14}
      <!-- skip arc -->
      <path d={`M${xa},${Y} C${xa},${Y - 78} ${xb},${Y - 78} ${xb},${Y}`} fill="none" stroke={on ? 'var(--text-muted)' : 'var(--c-lik)'} stroke-width={on ? 1.3 : 3} stroke-dasharray={on ? '4 4' : undefined} />
      <!-- block -->
      <g
        role="button"
        tabindex="0"
        aria-pressed={on}
        aria-label={`g${SUB[i]} (block ${i + 1}): ${on ? 'used' : 'skipped'}`}
        class="cursor-pointer outline-none [&:focus-visible>rect]:stroke-[var(--focus)]"
        onclick={() => toggle(i)}
        onkeydown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle(i);
          }
        }}
      >
        <rect x={cx - BW / 2} y={Y - 24} width={BW} height="48" rx="7" fill={on ? 'color-mix(in srgb, var(--c-lik) 22%, var(--surface))' : 'var(--surface)'} stroke={on ? 'var(--c-lik)' : 'var(--text-muted)'} stroke-width={on ? 3 : 1.4} />
        <text x={cx} y={Y} dy="0.35em" text-anchor="middle" class="fill-[var(--text)] text-[14px]">g{SUB[i]}</text>
      </g>
      <text x={cx} y={Y + 44} text-anchor="middle" class="text-[12px] {on ? 'fill-[var(--c-lik-ink)] font-semibold' : 'fill-[var(--text-muted)]'}">{on ? `J${SUB[i]}` : 'I (skip)'}</text>
    {/each}
    <text x={X0 - 8} y={Y} dy="0.35em" text-anchor="end" class="fill-[var(--text)] text-[13px]">z₀</text>
    <text x={X1 + 8} y={Y} dy="0.35em" class="fill-[var(--text)] text-[13px]">z{SUB[n - 1]}</text>
    <text x={W / 2} y={164} text-anchor="middle" class="fill-[var(--c-lik-ink)] text-[14px] font-semibold">path term {term} · depth {depth}</text>
  </svg>
  <div class="grid gap-4 md:grid-cols-2">
    <div>
      <p class="mb-1 text-center text-sm">number of paths of each depth, C({n}, k) – {2 ** n} in total</p>
      <Plot x={[-0.6, n + 0.6]} y={[0, Math.max(...Array.from({ length: n + 1 }, (_, k) => binom(n, k))) * 1.18]} width={380} height={220} xLabel="path depth k" yLabel="paths" xTickValues={Array.from({ length: n + 1 }, (_, k) => k)} yTicks={4} label="Histogram of path depths, binomial coefficients">
        {#each Array.from({ length: n + 1 }, (_, k) => k) as k (k)}
          <Region points={[[k - 0.32, 0], [k + 0.32, 0], [k + 0.32, binom(n, k)], [k - 0.32, binom(n, k)]]} concept={k === depth ? 'lik' : 'muted'} fillOpacity={k === depth ? 0.75 : 0.3} strokeWidth={k === depth ? 1.6 : 1} />
          <Line points={[[k, binom(n, k)]]} concept={k === depth ? 'lik' : 'muted'} label={String(binom(n, k))} labelDx={-4} labelDy={-7} />
        {/each}
      </Plot>
    </div>
    <div>
      <p class="mb-1 text-center text-sm">∂z<sub>L</sub>/∂z<sub>0</sub> of the scalar sigmoid chain (log scale)</p>
      <Plot x={[1, MAXL]} y={[1e-14, 1e2]} yLog yTickValues={[1e-12, 1e-8, 1e-4, 1, 100]} width={380} height={220} xLabel="number of layers L" yLabel="derivative" label="Derivative across the chain against depth: plain sigmoid chain and residual chain with their bounds">
        <Area xs={LS} lower={LS.map(() => 1)} upper={LS.map((l) => 1.25 ** l)} concept="lik" opacity={0.15} />
        <Line points={LS.map((l) => [l, 1.25 ** l] as [number, number])} concept="lik" width={1} dash="4 3" />
        <Line points={LS.map((l, i) => [l, chains.res[i]!] as [number, number])} concept="lik" width={2.6} />
        <Line points={[[13, chains.res[12]!]]} concept="lik" label="residual" labelDx={0} labelDy={16} />
        <Line points={[[9, 1.25 ** 9]]} concept="lik" label="(5/4)ᴸ" labelDx={-46} labelDy={-6} />
        <Line points={LS.map((l) => [l, 0.25 ** l] as [number, number])} concept="muted" width={1} dash="4 3" />
        <Line points={LS.map((l, i) => [l, Math.max(1e-14, chains.plain[i]!)] as [number, number])} concept="muted" width={2.2} />
        <Line points={[[5, 0.25 ** 5]]} concept="muted" label="bound 4⁻ᴸ" labelDx={6} labelDy={-6} />
        <Line points={[[11, Math.max(1e-14, chains.plain[10]!)]]} concept="muted" label="plain chain" labelDx={-10} labelDy={16} />
        <Dots points={[[n, chains.res[n - 1]!], [n, Math.max(1e-14, chains.plain[n - 1]!)]]} concept="lik" r={4} />
      </Plot>
    </div>
  </div>
  {#snippet controls()}
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2">
      <Slider label="residual blocks L" bind:value={L} min={1} max={8} step={1} format={(v) => String(Math.round(v))} />
      <button type="button" onclick={() => (seed += 1)} class="self-end rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">New random biases bᵢ</button>
    </div>
  {/snippet}
  {#snippet caption()}
    Click a block (or focus it and press Enter) to use it or skip it. Expanding (I + J{SUB[n - 1]})⋯(I + J₁) gives one term per choice: {2 ** n} paths,
    one of them the pure skip route I. At L = {n} the derivative across the plain chain is {sci(chains.plain[n - 1]!)}, across the
    residual chain {chains.res[n - 1]!.toFixed(2)} – never less than 1, because every factor is 1 + σ′ ≥ 1.
  {/snippet}
</Widget>
