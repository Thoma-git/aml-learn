<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Slider from '../../plot/Slider.svelte';

  /**
   * M1.4: the Gibbs distribution built in three steps for five hypotheses:
   * risk R → weight exp(−βR) → probability = weight / Z. The risks can be dragged (or set with the
   * arrow keys); hovering or focusing a hypothesis traces its numbers through all three steps.
   */
  const START = [3, 1, 2, 1.5, 4];
  const RMAX = 5;
  let risks = $state([...START]);
  let beta = $state(1);
  let active = $state(1);

  const weights = $derived(risks.map((r) => Math.exp(-beta * r)));
  const Z = $derived(weights.reduce((s, w) => s + w, 0));
  const probs = $derived(weights.map((w) => w / Z));
  const factor = $derived(Math.exp(beta));

  // bar geometry inside each 220 × 172 panel
  const X0 = 26;
  const BW = 28;
  const GAP = 10;
  const TOP = 22;
  const BASE = 142;
  const bx = (i: number) => X0 + i * (BW + GAP);
  const sub = ['₁', '₂', '₃', '₄', '₅'];
  const fmt = (v: number, d = 2) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(d));

  const setRisk = (i: number, r: number) => {
    risks[i] = Math.round(Math.min(RMAX, Math.max(0, r)) * 10) / 10;
  };
  let dragging = -1;
  const fromPointer = (e: PointerEvent, svg: SVGSVGElement) => {
    const m = svg.getScreenCTM();
    if (!m) return 0;
    const y = (e.clientY - m.f) / m.d;
    return ((BASE - y) / (BASE - TOP)) * RMAX;
  };
  function down(e: PointerEvent, i: number) {
    dragging = i;
    active = i;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setRisk(i, fromPointer(e, (e.currentTarget as SVGElement).ownerSVGElement!));
  }
  function move(e: PointerEvent, i: number) {
    if (dragging === i) setRisk(i, fromPointer(e, (e.currentTarget as SVGElement).ownerSVGElement!));
  }
  function key(e: KeyboardEvent, i: number) {
    const step = e.shiftKey ? 1 : 0.1;
    const d = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    active = i;
    setRisk(i, risks[i]! + d);
  }
  const reset = () => {
    risks = [...START];
    beta = 1;
    active = 1;
  };
</script>

{#snippet panel(title: string, values: number[], scale: number, kind: 'risk' | 'weight' | 'prob')}
  <svg viewBox="0 0 220 172" class="w-full" role="group" aria-label={title}>
    <path d={`M${X0 - 6} ${BASE} L214 ${BASE}`} stroke="var(--text-muted)" stroke-width="1" />
    {#each values as v, i (i)}
      {@const h = (Math.min(v, scale) / scale) * (BASE - TOP)}
      {@const on = active === i}
      {#if kind === 'risk'}
        <g
          role="slider"
          tabindex="0"
          aria-label={`risk of hypothesis h${i + 1}`}
          aria-valuemin={0}
          aria-valuemax={RMAX}
          aria-valuenow={v}
          aria-valuetext={`R(h${i + 1}) = ${v.toFixed(1)}`}
          class="cursor-ns-resize outline-none"
          style="touch-action: none"
          onpointerdown={(e) => down(e, i)}
          onpointermove={(e) => move(e, i)}
          onpointerup={() => (dragging = -1)}
          onpointerenter={() => (active = i)}
          onfocus={() => (active = i)}
          onkeydown={(e) => key(e, i)}
        >
          <rect x={bx(i) - 4} y={TOP - 8} width={BW + 8} height={BASE - TOP + 8} fill="transparent" />
          <rect x={bx(i)} y={BASE - h} width={BW} height={h} rx="2" class={on ? 'gb-risk is-on' : 'gb-risk'} />
          <rect x={bx(i) + 4} y={BASE - h - 3} width={BW - 8} height="6" rx="3" class="gb-grip" />
        </g>
      {:else}
        <rect
          x={bx(i)}
          y={BASE - h}
          width={BW}
          height={h}
          rx="2"
          class={kind === 'weight' ? (on ? 'gb-weight is-on' : 'gb-weight') : on ? 'gb-prob is-on' : 'gb-prob'}
          onpointerenter={() => (active = i)}
          role="presentation"
        />
      {/if}
      <text x={bx(i) + BW / 2} y={BASE - h - (kind === 'risk' ? 10 : 6)} text-anchor="middle" class="gb-val">{kind === 'risk' ? v.toFixed(1) : fmt(v)}</text>
      <text x={bx(i) + BW / 2} y={BASE + 16} text-anchor="middle" class={on ? 'gb-lab is-on' : 'gb-lab'}>h{sub[i]}</text>
    {/each}
  </svg>
{/snippet}

<Widget name="gibbs-builder" state={{ risks: [...risks], beta }} title="Building the Gibbs distribution: risk → weight → probability" onreset={reset}>
  <div class="grid items-start gap-2 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
    <div>
      <p class="text-center text-sm font-semibold">1 · risk R(X, h)</p>
      <p class="text-center text-xs text-muted">drag a bar, or focus it and use ↑ ↓</p>
      {@render panel('Step 1: the risk of each of five hypotheses', risks, RMAX, 'risk')}
    </div>
    <div class="flex items-center justify-center self-center text-center text-xs text-muted md:flex-col" aria-hidden="true">
      <span class="text-lg">→</span><span>exp(−β·R)</span>
    </div>
    <div>
      <p class="text-center text-sm font-semibold">2 · weight e<sup>−βR</sup></p>
      <p class="text-center text-xs text-muted">total weight Z = <span class="font-mono">{fmt(Z, 3)}</span></p>
      {@render panel('Step 2: the weight of each hypothesis', weights, 1, 'weight')}
    </div>
    <div class="flex items-center justify-center self-center text-center text-xs text-muted md:flex-col" aria-hidden="true">
      <span class="text-lg">→</span><span>÷ Z</span>
    </div>
    <div>
      <p class="text-center text-sm font-semibold">3 · probability P(h | X)</p>
      <p class="text-center text-xs text-muted">adds up to 1</p>
      {@render panel('Step 3: the probability of each hypothesis', probs, 1, 'prob')}
    </div>
  </div>

  <p class="mt-2 rounded-lg bg-bg px-3 py-2 text-center font-mono text-sm" aria-live="polite">
    h{sub[active]}: R = {risks[active]!.toFixed(1)} → weight e<sup>−{beta.toFixed(2)}·{risks[active]!.toFixed(1)}</sup> = {fmt(weights[active]!, 3)}
    → P = {fmt(weights[active]!, 3)} ÷ {fmt(Z, 3)} = <span class="font-semibold" style="color: var(--c-post-ink)">{fmt(probs[active]!, 3)}</span>
  </p>

  {#snippet controls()}
    <Slider label="inverse temperature β" bind:value={beta} min={0} max={6} step={0.05} concept="post" />
    <span class="text-sm text-muted">temperature T = 1/β = <span class="font-mono">{beta === 0 ? '∞' : fmt(1 / beta)}</span></span>
  {/snippet}
  {#snippet caption()}
    One extra unit of risk divides a hypothesis’s weight by e<sup>β</sup> = <span class="font-mono">{fmt(factor)}</span>.
    {#if beta === 0}With β = 0 every weight is 1, so every hypothesis gets the same probability 1/5.{:else if beta > 4}At this β the
      lowest risk takes nearly everything.{:else}Lower risk, longer bar – and dividing by Z makes the bars add up to 1.{/if}
  {/snippet}
</Widget>

<style>
  .gb-risk {
    fill: var(--surface-2);
    stroke: var(--text-muted);
    stroke-width: 1.5;
  }
  .gb-risk.is-on {
    stroke: var(--text);
    stroke-width: 2.5;
  }
  g:focus-visible .gb-risk {
    stroke: var(--focus);
    stroke-width: 3;
  }
  .gb-grip {
    fill: var(--text);
  }
  .gb-weight {
    fill: color-mix(in oklch, var(--c-post) 18%, transparent);
    stroke: var(--c-post);
    stroke-width: 1.5;
    stroke-dasharray: 4 2;
  }
  .gb-prob {
    fill: var(--c-post);
    opacity: 0.8;
  }
  .gb-weight.is-on {
    stroke-width: 3;
  }
  .gb-prob.is-on {
    opacity: 1;
    stroke: var(--text);
    stroke-width: 1.5;
  }
  .gb-val {
    fill: var(--text);
    font-size: 11px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .gb-lab {
    fill: var(--text-muted);
    font-size: 12px;
  }
  .gb-lab.is-on {
    fill: var(--text);
    font-weight: 700;
  }
</style>
