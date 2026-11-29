import { getCollection, type CollectionEntry } from 'astro:content';
import { compareIds } from './ids';
import { graphProblems } from './graph';

export type Unit = CollectionEntry<'units'>;

let cache: Promise<Unit[]> | undefined;

/** All units in ID order. Fails the build on unknown prerequisites or cycles. */
export function allUnits(): Promise<Unit[]> {
  cache ??= getCollection('units').then((list) => {
    const units = [...list].sort((a, b) => compareIds(a.data.id, b.data.id));
    const problems = graphProblems(units.map((u) => ({ id: u.data.id, prereqs: u.data.prereqs })));
    if (problems.length) throw new Error(`Unit graph is invalid:\n${problems.join('\n')}`);
    return units;
  });
  return cache;
}

export async function unitById(): Promise<Map<string, Unit>> {
  return new Map((await allUnits()).map((u) => [u.data.id, u]));
}
