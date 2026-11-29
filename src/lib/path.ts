import { compareIds, idKey, moduleOf } from './ids';

/**
 * The recommended learning path (spec §1.1): M1 → M2 → M3.1–M3.8 → M4 → M5 → M6 → M7 → M8,
 * then the tutorial-based units: ensembles M3.9+, M10, M11. M0 refreshers form their own sequence.
 */
const SEGMENTS: Array<(id: string) => boolean> = [
  (id) => moduleOf(id) === 'M1',
  (id) => moduleOf(id) === 'M2',
  (id) => moduleOf(id) === 'M3' && idKey(id)[1] <= 8,
  (id) => moduleOf(id) === 'M4',
  (id) => moduleOf(id) === 'M5',
  (id) => moduleOf(id) === 'M6',
  (id) => moduleOf(id) === 'M7',
  (id) => moduleOf(id) === 'M8',
  (id) => moduleOf(id) === 'M3' && idKey(id)[1] >= 9,
  (id) => moduleOf(id) === 'M10',
  (id) => moduleOf(id) === 'M11',
];

export function recommendedPath(ids: string[]): string[] {
  const sorted = [...ids].sort(compareIds);
  const path: string[] = [];
  for (const inSegment of SEGMENTS) path.push(...sorted.filter(inSegment));
  const rest = sorted.filter((id) => moduleOf(id) !== 'M0' && !path.includes(id));
  return [...path, ...rest];
}

export function neighbours(id: string, ids: string[]): { prev?: string; next?: string } {
  const seq = moduleOf(id) === 'M0' ? ids.filter((x) => moduleOf(x) === 'M0').sort(compareIds) : recommendedPath(ids);
  const i = seq.indexOf(id);
  return { prev: i > 0 ? seq[i - 1] : undefined, next: i >= 0 && i < seq.length - 1 ? seq[i + 1] : undefined };
}
