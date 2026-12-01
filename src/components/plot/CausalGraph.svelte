<script lang="ts">
  import type { DAG } from '../../lib/math/causal';

  /**
   * A causal graph drawn from fixed node positions. Static when rendered without a client directive (worked
   * examples), interactive inside widgets: with `onnode` every node is a toggle button.
   * Node states never rely on colour alone: observed nodes are shaded with a double border, hidden nodes dashed,
   * changed nodes carry a "changes" tag, ringed nodes an outer ring and an "unchanged" tag.
   */
  interface Props {
    g: DAG;
    pos: Record<string, [number, number]>;
    labels?: Record<string, string>;
    hidden?: string[];
    observed?: string[];
    changed?: string[];
    ringed?: string[];
    endpoints?: string[];
    /** a path to highlight (node sequence) */
    path?: string[];
    pathOpen?: boolean;
    /** nodes at which the highlighted path is blocked */
    blockedAt?: string[];
    edgeLabels?: Record<string, string>;
    width?: number;
    aspect?: number;
    label: string;
    /** largest display width in CSS pixels (static figures in worked examples) */
    maxWidth?: number;
    onnode?: (id: string) => void;
  }
  let {
    g,
    pos,
    labels = {},
    hidden = [],
    observed = [],
    changed = [],
    ringed = [],
    endpoints = [],
    path = [],
    pathOpen = true,
    blockedAt = [],
    edgeLabels = {},
    width = 520,
    aspect = 0.6,
    label,
    maxWidth,
    onnode,
  }: Props = $props();

  const H = $derived(width * aspect);
  const PAD = 34;
  const px = (id: string): [number, number] => {
    const [x, y] = pos[id] ?? [0.5, 0.5];
    return [PAD + x * (width - 2 * PAD), PAD + y * (H - 2 * PAD)];
  };
  /** "X^⊥_W" → main X, superscript ⊥, subscript W */
  const parse = (s: string) => {
    const m = /^([^^_]*)(?:\^([^_]*))?(?:_(.*))?$/.exec(s);
    return { main: m?.[1] ?? s, sup: m?.[2] ?? '', sub: m?.[3] ?? '' };
  };
  const text = (id: string) => parse(labels[id] ?? id);
  const half = (id: string): [number, number] => {
    const t = text(id);
    const len = t.main.length + 0.7 * (Math.max(t.sup.length, t.sub.length));
    return [Math.max(19, 4.4 * len + 12), 16];
  };
  const onPath = (a: string, b: string) => {
    for (let i = 0; i + 1 < path.length; i++) if ((path[i] === a && path[i + 1] === b) || (path[i] === b && path[i + 1] === a)) return true;
    return false;
  };
  function edgeGeom(a: string, b: string) {
    const [x1, y1] = px(a);
    const [x2, y2] = px(b);
    const L = Math.hypot(x2 - x1, y2 - y1) || 1;
    const ux = (x2 - x1) / L;
    const uy = (y2 - y1) / L;
    const cut = (id: string) => {
      const [hw, hh] = half(id);
      return Math.min(hw / Math.max(Math.abs(ux), 1e-9), hh / Math.max(Math.abs(uy), 1e-9)) + 3;
    };
    const s = cut(a);
    const e = cut(b);
    const sx = x1 + ux * s;
    const sy = y1 + uy * s;
    const ex = x2 - ux * e;
    const ey = y2 - uy * e;
    const head = `${ex},${ey} ${ex - 9 * ux + 4.5 * uy},${ey - 9 * uy - 4.5 * ux} ${ex - 9 * ux - 4.5 * uy},${ey - 9 * uy + 4.5 * ux}`;
    return { sx, sy, ex: ex - 6 * ux, ey: ey - 6 * uy, head, mx: (sx + ex) / 2, my: (sy + ey) / 2, nx: -uy, ny: ux };
  }
  const keydown = (e: KeyboardEvent, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onnode?.(id);
    }
  };
  const pathColour = $derived(pathOpen ? 'var(--c-post)' : 'var(--text-muted)');
</script>

<svg viewBox={`0 0 ${width} ${H}`} class="mx-auto block h-auto w-full overflow-visible font-sans select-none" style={maxWidth ? `max-width: ${maxWidth}px` : undefined} role={onnode ? 'group' : 'img'} aria-label={label}>
  {#each g.edges as [a, b] (`${a}>${b}`)}
    {@const e = edgeGeom(a, b)}
    {@const hi = onPath(a, b)}
    {@const dashed = hidden.includes(a) || hidden.includes(b)}
    <line
      x1={e.sx}
      y1={e.sy}
      x2={e.ex}
      y2={e.ey}
      stroke={hi ? pathColour : 'var(--text-muted)'}
      stroke-width={hi ? 3.4 : 1.6}
      stroke-dasharray={hi && !pathOpen ? '7 5' : dashed ? '5 4' : undefined}
    />
    <polygon points={e.head} fill={hi ? pathColour : 'var(--text-muted)'} />
    {#if edgeLabels[`${a}>${b}`]}
      <text x={e.mx + 12 * e.nx} y={e.my + 12 * e.ny} dy="0.35em" text-anchor="middle" class="fill-[var(--text)] text-[13px] italic" stroke="var(--surface)" stroke-width="4" paint-order="stroke">({edgeLabels[`${a}>${b}`]})</text>
    {/if}
  {/each}
  {#each g.nodes as id (id)}
    {@const [x, y] = px(id)}
    {@const [hw, hh] = half(id)}
    {@const t = text(id)}
    {@const obs = observed.includes(id)}
    {@const isEnd = endpoints.includes(id)}
    <g
      role={onnode ? 'button' : undefined}
      tabindex={onnode ? 0 : undefined}
      aria-pressed={onnode ? obs : undefined}
      aria-label={onnode ? `${t.main}${t.sup}${t.sub}` : undefined}
      onclick={onnode ? () => onnode(id) : undefined}
      onkeydown={onnode ? (e) => keydown(e, id) : undefined}
      class={onnode ? 'cursor-pointer outline-none [&:focus-visible>rect.focus]:stroke-[var(--link)]' : ''}
    >
      {#if onnode}
        <rect class="focus" x={x - hw - 6} y={y - hh - 6} width={2 * hw + 12} height={2 * hh + 12} rx="14" fill="none" stroke="transparent" stroke-width="2.5" />
      {/if}
      {#if ringed.includes(id)}
        <rect x={x - hw - 5} y={y - hh - 5} width={2 * hw + 10} height={2 * hh + 10} rx="14" fill="none" stroke="var(--c-truth)" stroke-width="2.5" />
      {/if}
      <rect
        x={x - hw}
        y={y - hh}
        width={2 * hw}
        height={2 * hh}
        rx="10"
        fill={changed.includes(id) ? 'color-mix(in srgb, var(--c-prior) 28%, var(--surface))' : obs ? 'color-mix(in srgb, var(--text-muted) 32%, var(--surface))' : 'var(--surface)'}
        stroke={isEnd ? 'var(--c-est)' : 'var(--text)'}
        stroke-width={isEnd ? 2.6 : obs ? 2.4 : 1.4}
        stroke-dasharray={hidden.includes(id) ? '5 3' : undefined}
      />
      {#if obs}
        <rect x={x - hw + 3} y={y - hh + 3} width={2 * hw - 6} height={2 * hh - 6} rx="7" fill="none" stroke="var(--text)" stroke-width="1" />
      {/if}
      <text {x} {y} dy="0.35em" text-anchor="middle" class="fill-[var(--text)] text-[14px]">
        {t.main}{#if t.sup}<tspan dy="-6" font-size="10">{t.sup}</tspan>{/if}{#if t.sub}<tspan dy={t.sup ? 10 : 4} dx={t.sup ? -5 : 0} font-size="10">{t.sub}</tspan>{/if}
      </text>
      {#if blockedAt.includes(id)}
        <text x={x + hw + 4} y={y - hh + 2} class="fill-[var(--text)] text-[12px] font-semibold" stroke="var(--surface)" stroke-width="4" paint-order="stroke">blocks</text>
      {/if}
      {#if changed.includes(id)}
        <text {x} y={y + hh + 13} text-anchor="middle" class="fill-[var(--c-prior-ink)] text-[11px]" stroke="var(--surface)" stroke-width="4" paint-order="stroke">changes</text>
      {:else if ringed.includes(id)}
        <text {x} y={y + hh + 15} text-anchor="middle" class="fill-[var(--c-truth-ink)] text-[11px]" stroke="var(--surface)" stroke-width="4" paint-order="stroke">unchanged</text>
      {/if}
    </g>
  {/each}
</svg>
