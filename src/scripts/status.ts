import { progress } from '../lib/stores';
import { stateText, trackProgress, unitState, type Role, type UnitInfo } from '../lib/progress';

const words = (s?: string) => (s ?? '').split(' ').filter(Boolean);

/**
 * Marks every element with data-unit-id with the learner's status:
 *   data-status = understood | visited | new
 *   data-ready  = yes when every blocking prerequisite (data-blocking) is marked understood
 * and writes the state into its [data-state] child and the totals into every [data-track].
 */
export function annotateStatus(root: ParentNode = document) {
  const p = progress.get();
  const understood = new Set(p.understood);
  const visited = new Set(p.visited);
  const info = (el: HTMLElement | SVGElement): UnitInfo => ({
    id: el.dataset.unitId!,
    blocking: words(el.dataset.blocking),
    role: (el.dataset.role as Role | undefined) ?? 'core',
  });

  for (const el of root.querySelectorAll<HTMLElement | SVGElement>('[data-unit-id]')) {
    const u = info(el);
    const state = unitState(u, understood);
    el.dataset.status = understood.has(u.id) ? 'understood' : visited.has(u.id) ? 'visited' : 'new';
    el.dataset.ready = u.blocking.every((b) => understood.has(b)) ? 'yes' : 'no';
    const label = el.querySelector<HTMLElement>('[data-state]');
    if (label) {
      label.dataset.state = state.kind;
      label.textContent = stateText(state) + (state.kind !== 'done' && visited.has(u.id) ? ' · opened' : '');
    }
  }

  for (const el of root.querySelectorAll<HTMLElement>('[data-track]')) {
    const t = trackProgress([...el.querySelectorAll<HTMLElement>('[data-unit-id]')].map(info), understood);
    el.querySelector('[data-track-text]')!.textContent = t.text;
    el.querySelector<HTMLElement>('[data-track-bar]')!.style.width = `${(100 * t.done) / t.total}%`;
    el.dataset.complete = t.done === t.total ? 'yes' : 'no';
  }
}

/** A link to a track (…#track-kernels) opens it. */
function openLinkedTrack() {
  const el = location.hash.startsWith('#track-') ? document.getElementById(location.hash.slice(1)) : null;
  if (!(el instanceof HTMLDetailsElement)) return;
  el.open = true;
  el.scrollIntoView({ block: 'start' });
}

let unsubscribe: (() => void) | undefined;
document.addEventListener('astro:page-load', () => {
  unsubscribe?.();
  annotateStatus();
  openLinkedTrack();
  unsubscribe = progress.listen(() => annotateStatus());
});
window.addEventListener('hashchange', openLinkedTrack);
