import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Checks } from '../../src/lib/checks/types';
import { createWatcher } from '../../src/lib/figure-check';
import { QUESTION_KINDS, questionKey, questionsIn } from '../../src/lib/questions';
import { GRAPH_K, GRAPH_W } from '../../src/lib/data/m6';
import { gaussK1, permutationTest } from '../../src/lib/math/mmd';
import { bisectionKey, exactBisection, noisyWeights } from '../../src/lib/math/maxent';
import { rng } from '../../src/lib/math/rng';
import { RETIRED } from '../../src/lib/retired';
import { decodeMarks } from '../../src/lib/stores';

const CHECKS: Checks = Object.assign({}, ...Object.values(import.meta.glob<{ CHECKS: Checks }>('../../src/lib/checks/m*.ts', { eager: true })).map((m) => m.CHECKS));

const ROOT = 'src/content/units';
const units = readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.mdx'))
  .map((f) => {
    const text = readFileSync(`${ROOT}/${f}`, 'utf8');
    return { id: /^id: "([^"]+)"/m.exec(text)![1]!, text, questions: questionsIn(text) };
  });

describe('questions in unit files', () => {
  it('have an ID that is unique in the unit, a known kind and a text', () => {
    for (const u of units) {
      const ids = u.questions.map((q) => q.id);
      expect(new Set(ids).size, u.id).toBe(ids.length);
      for (const q of u.questions) {
        expect(q.id, u.id).toMatch(q.kind === 'example' ? /^e\d+$/ : /^q\d+$/);
        expect(Object.keys(QUESTION_KINDS), `${u.id} ${q.id}`).toContain(q.kind);
        if (q.kind === 'example') expect(q.text.length, `${u.id} ${q.id}`).toBeGreaterThan(0);
        else expect(q.text, `${u.id} ${q.id}`).toMatch(/\?$/);
      }
    }
  });
  it('never use the number of a removed question again', () => {
    expect(units.flatMap((u) => u.questions.map((q) => questionKey(u.id, q.id))).filter((k) => RETIRED.has(k))).toEqual([]);
  });
  it('name a figure of the same page exactly when they are figure questions with a check', () => {
    const keys = units.flatMap((u) => u.questions.filter((q) => q.figure).map((q) => [questionKey(u.id, q.id), q.figure]));
    expect(new Map(keys as [string, string][])).toEqual(new Map(Object.entries(CHECKS).map(([k, c]) => [k, c.figure])));
  });
});

describe('figure checks', () => {
  for (const [key, c] of Object.entries(CHECKS))
    it(`${key} is not solved at the start and can be solved`, () => {
      expect(c.ok(c.start)).toBe(false);
      expect(c.ok(c.solution)).toBe(true);
    });

  it('M6.2#q1 is reached by raising the noise', () => {
    const best = bisectionKey(exactBisection(GRAPH_W, GRAPH_K));
    const hits = (sigma: number) => {
      const r = rng(1017);
      return Array.from({ length: 150 }, () => bisectionKey(exactBisection(noisyWeights(GRAPH_W, sigma, r), GRAPH_K))).filter((k) => k === best).length;
    };
    expect(hits(0.02)).toBeGreaterThan(15);
    expect(hits(0.05)).toBeLessThanOrEqual(15);
  });

  it('M7.7#q3 is reached by moving the means of the first sample to 0.4 apart', () => {
    const pValue = (mp: number, mq: number) => {
      const [a, b] = [rng(101), rng(201)];
      const xs = Array.from({ length: 30 }, () => mp + a.normal()).sort((u, v) => u - v);
      const ys = Array.from({ length: 30 }, () => mq + b.normal()).sort((u, v) => u - v);
      return permutationTest(xs, ys, gaussK1(1), 200, rng(501)).pValue;
    };
    expect(pValue(-0.5, 0.5)).toBeLessThan(0.05);
    expect(pValue(-0.2, 0.2)).toBeGreaterThan(0.05);
  });
});

describe('the figure watcher', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const setup = () => {
    const solved = vi.fn();
    return { solved, w: createWatcher<number>((x) => x > 5, solved) };
  };

  it('fires once after a right setting has been held', () => {
    const { solved, w } = setup();
    w.start(1);
    w.update(7);
    vi.advanceTimersByTime(900);
    expect(solved).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    w.update(8);
    vi.advanceTimersByTime(2000);
    expect(solved).toHaveBeenCalledTimes(1);
  });
  it('ignores a sweep past the answer', () => {
    const { solved, w } = setup();
    w.start(1);
    for (const x of [3, 6, 9, 4]) {
      w.update(x);
      vi.advanceTimersByTime(400);
    }
    vi.advanceTimersByTime(2000);
    expect(solved).not.toHaveBeenCalled();
  });
  it('ignores a figure that is already right, also when it loads after the question was opened', () => {
    const { solved, w } = setup();
    w.start(7);
    w.update(7);
    vi.advanceTimersByTime(2000);
    w.start(undefined);
    w.update(7);
    vi.advanceTimersByTime(2000);
    expect(solved).not.toHaveBeenCalled();
  });
  it('accepts a return to the setting it started from', () => {
    const { solved, w } = setup();
    w.start(7);
    w.update(1);
    w.update(7);
    vi.advanceTimersByTime(1100);
    expect(solved).toHaveBeenCalledTimes(1);
  });
  it('does nothing while the question is closed', () => {
    const { solved, w } = setup();
    w.update(7);
    w.start(1);
    w.update(7);
    w.stop();
    vi.advanceTimersByTime(2000);
    expect(solved).not.toHaveBeenCalled();
  });
});

describe('marks', () => {
  it('drop anything that is not a mark when read back', () => {
    expect(decodeMarks({ 'M4.9#q1': 'got', 'M4.9#e2': 'review', 'M4.9': 'got', 'M1.1#q1': 'wrong' })).toEqual({ 'M4.9#q1': 'got', 'M4.9#e2': 'review' });
    expect(decodeMarks(null)).toEqual({});
  });
  it('drop marks on questions that were removed', () => {
    expect(decodeMarks({ 'M4.7#q1': 'review', 'M4.7#q4': 'got' })).toEqual({ 'M4.7#q4': 'got' });
  });
});
