import { compareIds, moduleOf } from './ids';

export interface UnitNode {
  id: string;
  prereqs: string[];
}

/** Problems that must fail the build: unknown prerequisite IDs, self-loops and cycles. */
export function graphProblems(units: UnitNode[]): string[] {
  const ids = new Set(units.map((u) => u.id));
  const problems: string[] = [];
  for (const u of units) {
    for (const p of u.prereqs) {
      if (!ids.has(p)) problems.push(`${u.id}: unknown prerequisite ${p}`);
      if (p === u.id) problems.push(`${u.id}: lists itself as a prerequisite`);
    }
  }
  const byId = new Map(units.map((u) => [u.id, u]));
  const state = new Map<string, 'open' | 'done'>();
  const visit = (id: string, trail: string[]) => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'open') {
      problems.push(`cycle: ${[...trail.slice(trail.indexOf(id)), id].join(' → ')}`);
      return;
    }
    state.set(id, 'open');
    for (const p of byId.get(id)?.prereqs ?? []) if (byId.has(p)) visit(p, [...trail, id]);
    state.set(id, 'done');
  };
  for (const u of units) visit(u.id, []);
  return problems;
}

/** M0 refreshers never block: a unit whose prerequisites are all M0 (or none) is an entry point. */
export const isBlocking = (prereqId: string) => moduleOf(prereqId) !== 'M0';
export const isEntryPoint = (u: UnitNode) => u.prereqs.every((p) => !isBlocking(p));

/** Units that list `id` as a prerequisite. */
export function dependentsMap(units: UnitNode[]): Map<string, string[]> {
  const m = new Map<string, string[]>(units.map((u) => [u.id, []]));
  for (const u of units) for (const p of u.prereqs) m.get(p)?.push(u.id);
  for (const list of m.values()) list.sort(compareIds);
  return m;
}

function closure(start: string, next: (id: string) => string[]): string[] {
  const seen = new Set<string>();
  const stack = [...next(start)];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...next(id));
  }
  return [...seen].sort(compareIds);
}

/** Everything `id` builds on, directly or indirectly. */
export function upstream(id: string, units: UnitNode[]): string[] {
  const byId = new Map(units.map((u) => [u.id, u]));
  return closure(id, (x) => byId.get(x)?.prereqs ?? []);
}

/** Everything that builds on `id`, directly or indirectly. */
export function downstream(id: string, units: UnitNode[]): string[] {
  const dep = dependentsMap(units);
  return closure(id, (x) => dep.get(x) ?? []);
}

/** Direct prerequisites that another direct prerequisite already builds on (drawn links leave them out). */
export function impliedPrereqs(id: string, units: UnitNode[]): Set<string> {
  const own = units.find((u) => u.id === id)?.prereqs ?? [];
  return new Set(own.flatMap((p) => upstream(p, units)).filter((p) => own.includes(p)));
}

/** Longest chain of blocking prerequisites below each unit (entry points have depth 0). */
export function depths(units: UnitNode[]): Map<string, number> {
  const byId = new Map(units.map((u) => [u.id, u]));
  const memo = new Map<string, number>();
  const depth = (id: string): number => {
    const known = memo.get(id);
    if (known !== undefined) return known;
    const ps = (byId.get(id)?.prereqs ?? []).filter((p) => isBlocking(p) && byId.has(p));
    const d = ps.length ? 1 + Math.max(...ps.map(depth)) : 0;
    memo.set(id, d);
    return d;
  };
  for (const u of units) depth(u.id);
  return memo;
}
