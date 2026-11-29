/** M3.4 → "m3-4" (URL slug); M3 → "m3". */
export const unitSlug = (id: string) => id.toLowerCase().replace('.', '-');
export const moduleSlug = (moduleId: string) => moduleId.toLowerCase();
export const moduleOf = (unitId: string) => unitId.split('.')[0]!;

/** Numeric order of unit IDs: M3.4 < M3.10 < M4.0. */
export function idKey(id: string): [number, number] {
  const m = /^M(\d+)\.(\d+)$/.exec(id);
  if (!m) throw new Error(`not a unit ID: ${id}`);
  return [Number(m[1]), Number(m[2])];
}

export function compareIds(a: string, b: string): number {
  const [am, au] = idKey(a);
  const [bm, bu] = idKey(b);
  return am - bm || au - bu;
}
