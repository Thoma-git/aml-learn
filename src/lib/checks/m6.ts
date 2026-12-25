import { DICE } from '../data/m6';
import { entropy } from '../math/maxent';
import { check, type Checks } from './types';

/** the most entropy a die can have when one face has probability q: the rest shared equally */
const mostWith = (q: number) => entropy([q, ...Array.from({ length: 5 }, () => (1 - q) / 5)]);

export const CHECKS: Checks = {
  // one face at about ½, and the entropy close to the most this allows
  'M6.1#q3': check<{ p: number[] }>({
    figure: 'die-entropy',
    start: { p: DICE[1]!.p },
    solution: { p: [0.1, 0.1, 0.1, 0.1, 0.1, 0.5] },
    ok: ({ p }) => {
      const top = Math.max(...p);
      return Math.abs(top - 0.5) <= 0.03 && entropy(p) >= mostWith(top) - 0.015;
    },
  }),
  // the count is the widget's own result: tests/unit/questions.test.ts confirms that the noise slider gets there
  'M6.2#q1': check<{ alg: string; hits: number }>({
    figure: 'noisy-bisection',
    start: { alg: 'exact', hits: 53 },
    solution: { alg: 'exact', hits: 5 },
    ok: ({ alg, hits }) => alg === 'exact' && hits <= 15,
  }),
};
