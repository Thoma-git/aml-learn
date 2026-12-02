<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { STAGES, PIPELINE, type StageId } from '../data/stages';

  interface Props {
    primary?: StageId | null;
    secondary?: StageId | null;
    counts: Record<StageId, number>;
    mapUrl: string;
  }
  let { primary = null, secondary = null, counts, mapUrl }: Props = $props();

  /** Foundations rail first, then the six stages; Overview lights up all six. */
  const slots: StageId[] = ['F', ...PIPELINE];
  const COLS = slots.length;

  const target = $derived(primary && primary !== 'O' ? slots.indexOf(primary) : -1);
  // The highlight slides from stage to stage when the page changes (the bar is persisted).
  const pos = Tween.of(() => Math.max(target, 0), {
    duration: () => (prefersReducedMotion.current ? 0 : 420),
    easing: cubicOut,
  });

  let open = $state<StageId | null>(null);
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  const show = (s: StageId) => {
    clearTimeout(closeTimer);
    open = s;
  };
  const hide = () => {
    closeTimer = setTimeout(() => (open = null), 120);
  };
  /** On pages outside the pipeline (home, glossary, …) every stage shows its own tint. */
  const tinted = (s: StageId) => primary === null || (primary === 'O' && s !== 'F');
  const isCurrent = (s: StageId) => s === primary || tinted(s);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (open = null)} />

<nav aria-label="Learning pipeline" class="mx-auto max-w-6xl px-4 py-2 sm:px-6">
  <div class="relative">
    <ol class="relative grid gap-1" style={`grid-template-columns: repeat(${COLS}, minmax(0, 1fr))`}>
      {#if target >= 0}
        <li
          aria-hidden="true"
          class={`stage-${primary} stage-bg stage-line pointer-events-none absolute inset-y-0 rounded-md border-2`}
          style={`left: calc(${pos.current} * (100% + 0.25rem) / ${COLS}); width: calc((100% - ${(COLS - 1) * 0.25}rem) / ${COLS});`}
        ></li>
      {/if}
      {#each slots as s, i (s)}
        <li class="relative">
          <button
            type="button"
            class={`stage-${s} relative z-10 flex w-full items-center justify-center gap-1.5 rounded-md border px-1 py-1.5 text-xs transition-colors sm:text-[0.8rem] ${
              isCurrent(s) ? 'stage-fg font-semibold' : 'text-muted hover:text-text'
            } ${tinted(s) ? 'stage-bg stage-line' : ''} ${
              secondary === s && !isCurrent(s) ? 'stage-line border-dashed' : 'border-transparent'
            }`}
            aria-current={s === primary ? 'step' : undefined}
            aria-expanded={open === s}
            aria-controls={`stage-pop-${s}`}
            onclick={() => (open = open === s ? null : s)}
            onmouseenter={() => show(s)}
            onmouseleave={hide}
            onfocus={() => show(s)}
            onblur={hide}
          >
            {#if s !== 'F'}<span class="tabular-nums opacity-70">{s}</span>{:else}<span class="sm:hidden">F</span>{/if}
            <span class="hidden truncate sm:inline">{STAGES[s].short}</span>
            <span class="sr-only">{STAGES[s].name}</span>
          </button>
          {#if open === s}
            <div
              id={`stage-pop-${s}`}
              role="tooltip"
              class={`absolute top-full z-40 mt-2 w-72 rounded-lg border border-border bg-surface p-3 text-left text-sm shadow-lg ${
                i > COLS / 2 ? 'right-0' : 'left-0'
              }`}
              onmouseenter={() => show(s)}
              onmouseleave={hide}
            >
              <p class={`stage-${s} stage-fg font-semibold`}>{s === 'F' ? '' : `Stage ${s}: `}{STAGES[s].name}</p>
              <p class="mt-1 text-muted">{STAGES[s].question}</p>
              <p class="mt-2 text-xs text-muted">
                {counts[s]} unit{counts[s] === 1 ? '' : 's'} here ·
                <a href={`${mapUrl}?stage=${s}#map`}>show on the map</a>
              </p>
            </div>
          {/if}
        </li>
      {/each}
    </ol>
    <!-- feedback loop: if validation fails, go back and change the model -->
    <svg aria-hidden="true" class="pointer-events-none mt-0.5 block h-3 w-full text-border" viewBox={`0 0 ${COLS * 100} 12`} preserveAspectRatio="none">
      <path d={`M ${5 * 100 + 50} 1 C ${5 * 100 + 50} 11, ${2 * 100 + 50} 11, ${2 * 100 + 50} 1`} fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" />
    </svg>
  </div>
  {#if primary}
    <p aria-hidden="true" class={`stage-${primary} stage-fg -mt-0.5 text-center text-xs font-medium sm:hidden`}>
      {primary === 'F' || primary === 'O' ? STAGES[primary].name : `Stage ${primary} · ${STAGES[primary].name}`}
    </p>
  {/if}
  <p class="sr-only">
    {primary ? `You are in ${primary === 'F' || primary === 'O' ? STAGES[primary].name : `stage ${primary}, ${STAGES[primary].name}`}.` : ''}
  </p>
</nav>
