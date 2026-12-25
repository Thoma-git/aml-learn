import { RETIRED } from './retired';
import { persistentAtom } from '@nanostores/persistent';

/**
 * Everything the app remembers lives in this browser's localStorage – no accounts, no server.
 * Export/import (About page) moves it between devices.
 */
export interface Progress {
  visited: string[];
  understood: string[];
  last?: string;
}
export type Depth = 'intuition' | 'standard' | 'everything';
export type ThemePref = 'system' | 'light' | 'dark';

const EMPTY: Progress = { visited: [], understood: [] };

function decodeProgress(raw: string): Progress {
  try {
    const v = JSON.parse(raw);
    const ids = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
    return { visited: ids(v?.visited), understood: ids(v?.understood), last: typeof v?.last === 'string' ? v.last : undefined };
  } catch {
    return EMPTY;
  }
}

export const progress = persistentAtom<Progress>('aml:progress', EMPTY, {
  encode: JSON.stringify,
  decode: decodeProgress,
});
export const depth = persistentAtom<Depth>('aml:depth', 'standard');
/** "show all answers", for looking things up */
export const answers = persistentAtom<'hide' | 'show'>('aml:answers', 'hide');

export type Mark = 'got' | 'review';
export type Marks = Record<string, Mark>;

export function decodeMarks(v: unknown): Marks {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v).filter((e): e is [string, Mark] => /^M\d+\.\d+#\w+$/.test(e[0]) && !RETIRED.has(e[0]) && (e[1] === 'got' || e[1] === 'review')));
}

/** The learner's own marks on questions ("M4.9#q1" → got | review). They never affect unit progress. */
export const marks = persistentAtom<Marks>('aml:marks', {}, {
  encode: JSON.stringify,
  decode: (raw) => {
    try {
      return decodeMarks(JSON.parse(raw));
    } catch {
      return {};
    }
  },
});

export function setMark(key: string, mark: Mark | null) {
  const rest = Object.fromEntries(Object.entries(marks.get()).filter(([k]) => k !== key));
  marks.set(mark ? { ...rest, [key]: mark } : rest);
}

export const theme = persistentAtom<ThemePref>('aml:theme', 'system');

export function markVisited(id: string) {
  const p = progress.get();
  if (p.visited.includes(id) && p.last === id) return;
  progress.set({ ...p, visited: p.visited.includes(id) ? p.visited : [...p.visited, id], last: id });
}

export function setUnderstood(id: string, value: boolean) {
  const p = progress.get();
  const has = p.understood.includes(id);
  if (value === has) return;
  progress.set({ ...p, understood: value ? [...p.understood, id] : p.understood.filter((x) => x !== id) });
}

export interface Removed {
  progress: Progress;
  marks: Marks;
}
const unitOfMark = (key: string) => key.split('#')[0]!;

/** Units with anything to reset: opened, understood, or with marked questions. */
export const touchedUnits = (p: Progress, m: Marks) => new Set([...p.visited, ...p.understood, ...Object.keys(m).map(unitOfMark)]);

/** Forgets some units (all when `ids` is omitted) and returns what was removed, for undo. */
export function resetUnits(ids?: string[]): Removed {
  const p = progress.get();
  const hit = (id: string) => !ids || ids.includes(id);
  const keep = (list: string[]) => list.filter((id) => !hit(id));
  const lastHit = p.last !== undefined && hit(p.last);
  progress.set({ visited: keep(p.visited), understood: keep(p.understood), last: lastHit ? undefined : p.last });
  const m = Object.entries(marks.get());
  marks.set(Object.fromEntries(m.filter(([k]) => !hit(unitOfMark(k)))));
  return {
    progress: { visited: p.visited.filter(hit), understood: p.understood.filter(hit), last: lastHit ? p.last : undefined },
    marks: Object.fromEntries(m.filter(([k]) => hit(unitOfMark(k)))),
  };
}

/** Undo of resetUnits; keeps whatever has been marked since. */
export function restoreUnits({ progress: removed, marks: removedMarks }: Removed) {
  const p = progress.get();
  const merge = (a: string[], b: string[]) => [...new Set([...a, ...b])];
  progress.set({
    visited: merge(p.visited, removed.visited),
    understood: merge(p.understood, removed.understood),
    last: p.last ?? removed.last,
  });
  marks.set({ ...removedMarks, ...marks.get() });
}

export interface ExportFile {
  app: 'aml-learn';
  version: 1;
  exported: string;
  progress: Progress;
  depth: Depth;
  theme: ThemePref;
  /** missing in files exported before questions had marks */
  marks?: Marks;
  answers?: 'hide' | 'show';
}

export function exportState(): ExportFile {
  return { app: 'aml-learn', version: 1, exported: new Date().toISOString(), progress: progress.get(), depth: depth.get(), theme: theme.get(), marks: marks.get(), answers: answers.get() };
}

/** Returns an error message, or null on success. */
export function importState(text: string): string | null {
  let v: Partial<ExportFile>;
  try {
    v = JSON.parse(text);
  } catch {
    return 'This file is not valid JSON.';
  }
  if (v?.app !== 'aml-learn' || v.version !== 1) return 'This is not an aml-learn progress file.';
  progress.set(decodeProgress(JSON.stringify(v.progress ?? {})));
  if (v.marks) marks.set(decodeMarks(v.marks));
  if (v.answers === 'hide' || v.answers === 'show') answers.set(v.answers);
  if (v.depth === 'intuition' || v.depth === 'standard' || v.depth === 'everything') depth.set(v.depth);
  if (v.theme === 'system' || v.theme === 'light' || v.theme === 'dark') theme.set(v.theme);
  return null;
}
