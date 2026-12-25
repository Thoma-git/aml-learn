import { TRACKS, sectionIds, trackOf } from '../data/tracks';
import { compareIds, moduleOf } from './ids';

const NONE: ReadonlySet<string> = new Set();

/**
 * The recommended learning path: the roadmap's trunk, then its branches in order. Optional units
 * come last in their section. M0 refreshers form their own sequence.
 */
export function recommendedPath(ids: string[], optional = NONE): string[] {
  return TRACKS.filter((t) => t.kind !== 'toolbox').flatMap((t) => t.sections.flatMap((s) => sectionIds(s, ids, optional)));
}

/** Previous and next unit. Optional units are skipped, but link back into the path from their own page. */
export function neighbours(id: string, ids: string[], optional = NONE): { prev?: string; next?: string } {
  const seq = moduleOf(id) === 'M0' ? ids.filter((x) => trackOf(x)?.kind === 'toolbox').sort(compareIds) : recommendedPath(ids, optional);
  const i = seq.indexOf(id);
  if (i < 0) return { prev: undefined, next: undefined };
  const main = (x: string) => !optional.has(x);
  return { prev: seq.slice(0, i).findLast(main), next: seq.slice(i + 1).find(main) };
}
