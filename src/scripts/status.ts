import { progress } from '../lib/stores';

/**
 * Marks every element with data-unit-id with the learner's status:
 *   data-status = understood | visited | new
 *   data-ready  = yes when every blocking prerequisite (data-blocking) is marked understood
 */
export function annotateStatus(root: ParentNode = document) {
  const p = progress.get();
  const understood = new Set(p.understood);
  const visited = new Set(p.visited);
  for (const el of root.querySelectorAll<HTMLElement | SVGElement>('[data-unit-id]')) {
    const id = el.dataset.unitId!;
    const blocking = (el.dataset.blocking ?? '').split(' ').filter(Boolean);
    el.dataset.status = understood.has(id) ? 'understood' : visited.has(id) ? 'visited' : 'new';
    el.dataset.ready = blocking.every((b) => understood.has(b)) ? 'yes' : 'no';
  }
}

let unsubscribe: (() => void) | undefined;
document.addEventListener('astro:page-load', () => {
  unsubscribe?.();
  annotateStatus();
  unsubscribe = progress.listen(() => annotateStatus());
});
