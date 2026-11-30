<script lang="ts">
  import { usePlot } from '../../plot/context';

  /**
   * Shades {x : a(x) > 0} and draws the smooth boundary a(x) = 0 for a function that is quadratic in x₂
   * (LDA/QDA log-odds). Column by column, a(x₁, ·) = αx₂² + βx₂ + γ is recovered from three evaluations
   * and solved exactly, so the boundary has no grid steps.
   */
  let { a, columns = 240 }: { a: (x: [number, number]) => number; columns?: number } = $props();
  const plot = usePlot();
  const ctx = $derived(plot());

  const geo = $derived.by(() => {
    const [x0, x1] = ctx.x.domain() as [number, number];
    const [y0, y1] = ctx.y.domain() as [number, number];
    const dx = (x1 - x0) / columns;
    const rects: { x: number; w: number; lo: number; hi: number }[] = [];
    const lower: [number, number][] = [];
    const upper: [number, number][] = [];
    /** a(u, ·) = αv² + βv + γ and its real roots, sorted */
    const solve = (u: number) => {
      const g = a([u, 0]);
      const al = (a([u, 1]) + a([u, -1]) - 2 * g) / 2;
      const be = (a([u, 1]) - a([u, -1])) / 2;
      const disc = be * be - 4 * al * g;
      let roots: number[] = [];
      if (Math.abs(al) < 1e-9) roots = Math.abs(be) > 1e-12 ? [-g / be] : [];
      else if (disc >= 0) roots = [(-be - Math.sqrt(disc)) / (2 * al), (-be + Math.sqrt(disc)) / (2 * al)].sort((p, q) => p - q);
      return { al, be, disc, roots };
    };
    let prev: { u: number; two: boolean } | null = null;
    for (let i = 0; i <= columns; i++) {
      const u = x0 + i * dx;
      const { roots } = solve(u);
      const two = roots.length === 2;
      // where the curve turns back (vertical tangent), find the double root so both branches meet
      if (prev && prev.two !== two) {
        let lo = prev.u;
        let hi = u;
        for (let k = 0; k < 40; k++) {
          const mid = (lo + hi) / 2;
          if ((solve(mid).roots.length === 2) === prev.two) lo = mid;
          else hi = mid;
        }
        const t = prev.two ? lo : hi;
        const st = solve(t);
        const v = st.roots.length === 2 ? (st.roots[0]! + st.roots[1]!) / 2 : -st.be / (2 * st.al);
        lower.push([t, v]);
        upper.push([t, v]);
      }
      prev = { u, two };
      lower.push([u, roots.length ? roots[0]! : NaN]);
      upper.push([u, two ? roots[1]! : NaN]);
      if (i === columns) break;
      // shade by the roots at the column centre
      const uc = u + dx / 2;
      const rc = solve(uc).roots;
      const cuts = [y0, ...rc.filter((r) => r > y0 && r < y1), y1];
      for (let k = 0; k + 1 < cuts.length; k++) {
        if (a([uc, (cuts[k]! + cuts[k + 1]!) / 2]) > 0) rects.push({ x: ctx.x(u), w: ctx.x(u + dx) - ctx.x(u) + 0.6, lo: cuts[k]!, hi: cuts[k + 1]! });
      }
    }
    const path = (pts: [number, number][]) => {
      let d = '';
      let pen = false;
      for (const [u, v] of pts) {
        if (!Number.isFinite(v)) {
          pen = false;
          continue;
        }
        d += `${pen ? 'L' : 'M'}${ctx.x(u)},${ctx.y(v)}`;
        pen = true;
      }
      return d;
    };
    // one path for all shaded cells, so overlapping edges do not add up to darker seams
    const fill = rects.map((r) => `M${r.x},${ctx.y(r.hi)}h${r.w}V${ctx.y(r.lo)}h${-r.w}Z`).join('');
    return { fill, d: path(lower) + path(upper) };
  });
</script>

<g clip-path={`url(#${ctx.clipId})`}>
  <path d={geo.fill} fill="var(--text-muted)" fill-opacity="0.13" />
  <path d={geo.d} fill="none" stroke="var(--c-est)" stroke-width="2.5" data-concept="est" />
</g>
