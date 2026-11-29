import { select } from 'd3-selection';
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { interpolateZoom } from 'd3-interpolate';
import { STAGES, type StageId } from '../data/stages';
import './status';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function init() {
  const host = document.querySelector<HTMLElement>('[data-map]');
  if (!host || host.dataset.init) return;
  host.dataset.init = "1";
  const svgEl = host.querySelector('svg')!;
  const content = host.querySelector<SVGGElement>('[data-map-content]')!;
  const W = Number(host.dataset.width);
  const H = Number(host.dataset.height);
  const nodes = [...host.querySelectorAll<SVGAElement>('.map-node')];
  const edges = [...host.querySelectorAll<SVGPathElement>('.map-edge')];
  const nodeById = new Map(nodes.map((n) => [n.dataset.unitId!, n]));

  // ----- pan & zoom -----
  const svg = select(svgEl);
  const zb: ZoomBehavior<SVGSVGElement, unknown> = zoom<SVGSVGElement, unknown>()
    .scaleExtent([0.15, 2.5])
    .on('zoom', (e: { transform: ZoomTransform }) => {
      content.setAttribute('transform', e.transform.toString());
      host.classList.toggle('is-far', e.transform.k < 0.6);
    });
  svg.call(zb);

  const fitTransform = () => {
    const { width: vw, height: vh } = svgEl.getBoundingClientRect();
    const k = Math.min(vw / W, vh / H) * 0.96;
    return zoomIdentity.translate((vw - W * k) / 2, (vh - H * k) / 2).scale(k);
  };
  /** view = [centre x, centre y, visible width] in map coordinates */
  const toTransform = ([cx, cy, w]: [number, number, number]) => {
    const { width: vw, height: vh } = svgEl.getBoundingClientRect();
    const k = vw / w;
    return zoomIdentity.translate(vw / 2 - cx * k, vh / 2 - cy * k).scale(k);
  };
  const toView = (t: ZoomTransform): [number, number, number] => {
    const { width: vw, height: vh } = svgEl.getBoundingClientRect();
    return [(vw / 2 - t.x) / t.k, (vh / 2 - t.y) / t.k, vw / t.k];
  };
  let anim = 0;
  const animateTo = (target: ZoomTransform, ms = 700) => {
    cancelAnimationFrame(anim);
    const from = toView(transformOf());
    if (reducedMotion() || ms === 0) return svg.call(zb.transform, target);
    const interp = interpolateZoom(from, toView(target));
    const duration = Math.max(ms, interp.duration * 0.6);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / duration);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      svg.call(zb.transform, toTransform(interp(e) as [number, number, number]));
      if (t < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  };
  /** transform showing a set of nodes (map coordinates of their boxes) */
  const boxTransform = (ns: SVGAElement[], pad = 40) => {
    const xs = ns.map((n) => Number(n.dataset.x));
    const ys = ns.map((n) => Number(n.dataset.y));
    const x0 = Math.min(...xs) - pad;
    const y0 = Math.min(...ys) - pad;
    const x1 = Math.max(...xs) + 168 + pad;
    const y1 = Math.max(...ys) + 48 + pad;
    const { width: vw, height: vh } = svgEl.getBoundingClientRect();
    const k = Math.min(vw / (x1 - x0), vh / (y1 - y0), 1.2);
    return zoomIdentity.translate(vw / 2 - ((x0 + x1) / 2) * k, vh / 2 - ((y0 + y1) / 2) * k).scale(k);
  };
  const transformOf = () => (svgEl as unknown as { __zoom?: ZoomTransform }).__zoom ?? zoomIdentity;

  host.parentElement?.querySelectorAll<HTMLButtonElement>('[data-map-zoom]').forEach((b) =>
    b.addEventListener('click', () => {
      const z = b.dataset.mapZoom;
      if (z === 'fit') return animateTo(fitTransform(), 500);
      svg.call(zb.scaleBy, z === 'in' ? 1.4 : 1 / 1.4);
    }),
  );

  // ----- highlight what a unit builds on and leads to -----
  const caption = host.parentElement?.querySelector<HTMLElement>('[data-map-caption]');
  const defaultCaption = caption?.textContent ?? '';
  const lit = new Set<string>();
  const highlight = (id: string | null) => {
    if (caption) {
      const n = id ? nodeById.get(id) : undefined;
      if (n) {
        const up = (n.dataset.blocking ?? '').split(' ').filter(Boolean).length;
        const down = (n.dataset.down ?? '').split(' ').filter(Boolean).length;
        caption.textContent = `${id} ${n.dataset.title} · builds directly on ${up || 'no'} unit${up === 1 ? '' : 's'}, ${down} unit${down === 1 ? '' : 's'} build on it`;
      } else caption.textContent = defaultCaption;
    }
    lit.clear();
    nodes.forEach((n) => n.classList.remove('is-lit', 'is-focus'));
    edges.forEach((e) => e.classList.remove('is-lit'));
    if (!id) return host.classList.remove('is-highlighting');
    const n = nodeById.get(id);
    if (!n) return;
    const up = new Set((n.dataset.up ?? '').split(' ').filter(Boolean));
    const down = new Set((n.dataset.down ?? '').split(' ').filter(Boolean));
    [id, ...up, ...down].forEach((x) => {
      lit.add(x);
      nodeById.get(x)?.classList.add('is-lit');
    });
    n.classList.add('is-focus');
    for (const e of edges) {
      const f = e.dataset.from!;
      const t = e.dataset.to!;
      const onUp = (t === id || up.has(t)) && up.has(f);
      const onDown = (f === id || down.has(f)) && down.has(t);
      if (onUp || onDown) e.classList.add('is-lit');
    }
    host.classList.add('is-highlighting');
  };
  for (const n of nodes) {
    n.addEventListener('mouseenter', () => highlight(n.dataset.unitId!));
    n.addEventListener('focus', () => highlight(n.dataset.unitId!));
    n.addEventListener('mouseleave', () => highlight(null));
    n.addEventListener('blur', () => highlight(null));
  }

  // ----- stage filter (?stage=3) -----
  const params = new URLSearchParams(location.search);
  const filterBox = host.parentElement?.querySelector<HTMLElement>('[data-map-filter]');
  const stage = params.get('stage') as StageId | null;
  if (stage && stage in STAGES && filterBox) {
    host.classList.add('is-filtering');
    nodes.forEach((n) => n.classList.toggle('is-match', n.dataset.stage === stage || n.dataset.stage2 === stage));
    filterBox.hidden = false;
    filterBox.querySelector('[data-map-filter-text]')!.textContent =
      stage === 'F' || stage === 'O' ? `Showing ${STAGES[stage].name.toLowerCase()} units.` : `Showing stage ${stage}: ${STAGES[stage].name.toLowerCase()}.`;
    filterBox.querySelector('[data-map-clear]')!.addEventListener('click', () => {
      host.classList.remove('is-filtering');
      filterBox.hidden = true;
      history.replaceState(history.state, '', location.pathname + location.hash);
    });
  }

  // ----- initial view: zoom out from a unit (?focus=M3.4), else fit -----
  const focus = params.get('focus');
  const fn = focus ? nodeById.get(focus) : undefined;
  if (fn) {
    const x = Number(fn.dataset.x ?? 0);
    const y = Number(fn.dataset.y ?? 0);
    svg.call(zb.transform, toTransform([x + 84, y + 24, 480]));
    highlight(focus);
    const sameModule = nodes.filter((n) => n.dataset.module === fn.dataset.module);
    if (reducedMotion()) {
      svg.call(zb.transform, fitTransform());
    } else {
      setTimeout(() => animateTo(boxTransform(sameModule), 900), 400);
      setTimeout(() => animateTo(fitTransform(), 1000), 1700);
    }
    setTimeout(() => highlight(null), 4200);
  } else {
    svg.call(zb.transform, fitTransform());
  }
}

document.addEventListener('astro:page-load', init);
