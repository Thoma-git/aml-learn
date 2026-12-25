import { describe, expect, it } from 'vitest';
import { depths, dependentsMap, downstream, graphProblems, impliedPrereqs, isEntryPoint, upstream } from '../../src/lib/graph';
import { stateText, suggestNext, trackProgress, unitState, type PathUnit, type Role } from '../../src/lib/progress';
import { compareIds, unitSlug } from '../../src/lib/ids';
import { neighbours, recommendedPath } from '../../src/lib/path';

const units = [
  { id: 'M0.3', prereqs: [] },
  { id: 'M1.1', prereqs: [] },
  { id: 'M1.2', prereqs: ['M1.1'] },
  { id: 'M1.3', prereqs: ['M1.2', 'M0.3'] },
  { id: 'M2.1', prereqs: ['M1.3'] },
  { id: 'M3.9', prereqs: ['M2.1'] },
  { id: 'M3.2', prereqs: ['M2.1'] },
];

describe('graph', () => {
  it('accepts a valid DAG', () => {
    expect(graphProblems(units)).toEqual([]);
  });
  it('reports unknown prerequisites and cycles', () => {
    const bad = [
      { id: 'M1.1', prereqs: ['M1.2'] },
      { id: 'M1.2', prereqs: ['M1.1', 'M9.9'] },
    ];
    const problems = graphProblems(bad);
    expect(problems.some((p) => p.includes('unknown prerequisite M9.9'))).toBe(true);
    expect(problems.some((p) => p.startsWith('cycle:'))).toBe(true);
  });
  it('treats M0 refreshers as non-blocking', () => {
    expect(isEntryPoint({ id: 'M1.1', prereqs: [] })).toBe(true);
    expect(isEntryPoint({ id: 'M5.2', prereqs: ['M0.5'] })).toBe(true);
    expect(isEntryPoint({ id: 'M1.3', prereqs: ['M1.2', 'M0.3'] })).toBe(false);
  });
  it('computes depth from blocking prerequisites only', () => {
    const d = depths(units);
    expect(d.get('M1.1')).toBe(0);
    expect(d.get('M1.3')).toBe(2);
    expect(d.get('M2.1')).toBe(3);
  });
  it('finds what a unit builds on and what builds on it', () => {
    expect(upstream('M2.1', units)).toEqual(['M0.3', 'M1.1', 'M1.2', 'M1.3']);
    expect(downstream('M1.3', units)).toEqual(['M2.1', 'M3.2', 'M3.9']);
    expect(dependentsMap(units).get('M2.1')).toEqual(['M3.2', 'M3.9']);
  });
});

describe('progress', () => {
  const u = (id: string, blocking: string[] = [], role: Role = 'core', track = 'a'): PathUnit => ({ id, blocking, role, track });
  const path = [u('M1.1'), u('M1.2', ['M1.1']), u('M1.3', [], 'optional'), u('M4.0', [], 'story', 'b'), u('M4.1', ['M1.2'], 'core', 'b'), u('M7.1', [], 'core', 'c')];

  it('is done, ready, or names what is missing', () => {
    expect(stateText(unitState(path[1]!, new Set()))).toBe('Needs M1.1 first');
    expect(stateText(unitState(path[1]!, new Set(['M1.1'])))).toBe('Ready now');
    expect(stateText(unitState(path[1]!, new Set(['M1.2'])))).toBe('Done');
  });
  it('keeps later units done when an earlier one is un-marked', () => {
    expect(unitState(path[1]!, new Set(['M1.2'])).kind).toBe('done');
    expect(unitState(path[4]!, new Set(['M4.1'])).kind).toBe('done');
  });
  it('counts core units only', () => {
    expect(trackProgress(path.slice(0, 3), new Set(['M1.1', 'M1.3']))).toMatchObject({ done: 1, total: 2, ready: 1 });
    expect(trackProgress(path.slice(3, 5), new Set()).text).toBe('0 of 1 · needs M1.2 first');
  });
  it('suggests the next ready core unit: same track, then further along, then skipped ones', () => {
    expect(suggestNext(path, new Set())).toBe('M1.1');
    expect(suggestNext(path, new Set(['M1.1']), 'M1.1')).toBe('M1.2');
    expect(suggestNext(path, new Set(['M1.1', 'M1.2']), 'M1.2')).toBe('M4.1');
    expect(suggestNext(path, new Set(['M7.1']), 'M7.1')).toBe('M1.1');
    expect(suggestNext(path, new Set(path.map((x) => x.id)), 'M7.1')).toBeUndefined();
  });
  it('finds prerequisites implied by others', () => {
    const g = [{ id: 'M1.1', prereqs: [] }, { id: 'M1.2', prereqs: ['M1.1'] }, { id: 'M1.3', prereqs: ['M1.1', 'M1.2'] }];
    expect([...impliedPrereqs('M1.3', g)]).toEqual(['M1.1']);
  });
});

describe('ids and path', () => {
  it('puts optional units last in their section and skips them in previous/next', () => {
    const ids = ['M4.10', 'M4.11', 'M4.12', 'M5.1'];
    const optional = new Set(['M4.11']);
    expect(recommendedPath(ids, optional)).toEqual(['M4.10', 'M4.12', 'M4.11', 'M5.1']);
    expect(neighbours('M4.12', ids, optional).next).toBe('M5.1');
    expect(neighbours('M4.11', ids, optional)).toEqual({ prev: 'M4.12', next: 'M5.1' });
  });
  it('orders IDs numerically and slugs them for URLs', () => {
    expect(['M3.10', 'M3.9', 'M10.1', 'M3.4'].sort(compareIds)).toEqual(['M3.4', 'M3.9', 'M3.10', 'M10.1']);
    expect(unitSlug('M11.2')).toBe('m11-2');
  });
  it('puts ensembles after M8 and keeps M0 out of the main path', () => {
    const ids = ['M0.1', 'M1.1', 'M3.2', 'M3.9', 'M8.1', 'M10.1', 'M4.0'];
    expect(recommendedPath(ids)).toEqual(['M1.1', 'M3.2', 'M4.0', 'M8.1', 'M3.9', 'M10.1']);
    expect(neighbours('M8.1', ids)).toEqual({ prev: 'M4.0', next: 'M3.9' });
    expect(neighbours('M0.1', ids)).toEqual({ prev: undefined, next: undefined });
  });
});
