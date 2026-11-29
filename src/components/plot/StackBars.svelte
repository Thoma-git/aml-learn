<script lang="ts">
  import { conceptColor, uid, usePlot, type Concept } from './context';

  export interface Segment {
    value: number;
    concept: Concept;
    /** striped fill, so segments are told apart by more than colour */
    striped?: boolean;
    name: string;
  }
  interface Props {
    bars: { x: number; segments: Segment[] }[];
    barWidth?: number;
    selected?: number;
    onselect?: (x: number) => void;
    /** what a bar is, for screen readers ("degree") */
    unit: string;
  }
  let { bars, barWidth = 0.7, selected, onselect, unit }: Props = $props();
  const plot = usePlot();
  const ctx = $derived(plot());
  const pid = uid('stripes');
  const ymax = $derived((ctx.y.domain() as [number, number])[1]);
</script>

<defs>
  <pattern id={pid} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="6" height="6" fill="var(--surface)" />
    <rect width="3" height="6" fill="var(--c-truth)" opacity="0.75" />
  </pattern>
</defs>
{#each bars as b (b.x)}
  {@const x0 = ctx.x(b.x - barWidth / 2)}
  {@const w = ctx.x(b.x + barWidth / 2) - x0}
  {@const total = b.segments.reduce((s, g) => s + g.value, 0)}
  <g
    role="button"
    tabindex={selected === b.x ? 0 : -1}
    aria-pressed={selected === b.x}
    aria-label={`${unit} ${b.x}: ${b.segments.map((s) => `${s.name} ${s.value.toFixed(3)}`).join(', ')}, total ${total.toFixed(3)}`}
    class="cursor-pointer outline-none [&:focus-visible>rect.sel]:stroke-[var(--focus)]"
    onclick={() => onselect?.(b.x)}
    onkeydown={(e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const i = bars.findIndex((q) => q.x === b.x) + (e.key === 'ArrowRight' ? 1 : -1);
        const next = bars[Math.max(0, Math.min(bars.length - 1, i))];
        if (next) {
          onselect?.(next.x);
          requestAnimationFrame(() => (e.currentTarget as SVGGElement).parentNode?.querySelector<SVGGElement>('[aria-pressed="true"]')?.focus());
        }
      }
    }}
  >
    {#each b.segments as s, k (k)}
      {@const below = b.segments.slice(0, k).reduce((acc, g) => acc + g.value, 0)}
      {@const top = Math.min(below + s.value, ymax)}
      {@const bottom = Math.min(below, ymax)}
      <rect
        x={x0}
        y={ctx.y(top)}
        width={w}
        height={Math.max(0, ctx.y(bottom) - ctx.y(top))}
        fill={s.striped ? `url(#${pid})` : conceptColor(s.concept)}
        fill-opacity={s.striped ? 1 : 0.75}
        data-concept={s.concept === 'muted' ? undefined : s.concept}
      />
    {/each}
    <rect
      class="sel"
      x={x0 - 2}
      y={ctx.y(Math.min(total, ymax)) - 2}
      width={w + 4}
      height={ctx.y(0) - ctx.y(Math.min(total, ymax)) + 2}
      fill="none"
      stroke={selected === b.x ? 'var(--text)' : 'transparent'}
      stroke-width="1.5"
    />
  </g>
  {#if total > ymax}
    <text x={x0 + w / 2} y={ctx.y(ymax) - 4} text-anchor="middle" aria-hidden="true" class="fill-[var(--text-muted)] text-[11px]">↑{total.toFixed(1)}</text>
  {/if}
{/each}
