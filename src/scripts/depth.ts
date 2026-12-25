import type { Depth } from '../lib/stores';

/** Which layers start open at each depth. L0 is always visible and not a layer. */
const OPEN: Record<Depth, Set<string>> = {
  intuition: new Set(['L1', 'insights', 'L4']),
  standard: new Set(['L1', 'L2', 'recipe', 'examples', 'insights', 'L4']),
  everything: new Set(['L1', 'L2', 'recipe', 'L3', 'examples', 'insights', 'L4']),
};

export function applyDepth(depth: Depth) {
  const open = OPEN[depth] ?? OPEN.standard;
  for (const el of document.querySelectorAll<HTMLDetailsElement>('details[data-layer]')) {
    el.open = open.has(el.dataset.layer ?? '');
  }
}

function currentDepth(): Depth {
  const d = document.documentElement.dataset.depth;
  return d === 'intuition' || d === 'everything' ? d : 'standard';
}

document.addEventListener('astro:page-load', () => applyDepth(currentDepth()));
document.addEventListener('aml:depth', (e) => applyDepth((e as CustomEvent<Depth>).detail));
