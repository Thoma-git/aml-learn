import type { DISTS } from '../data/m8';
import { BAYES_ETA, BAYES_P, bayesSplit, certificateErrors, DIAMOND } from '../data/m8-figures';
import { labellings, majorityError, realise, type ShatterClass } from '../math/pac';
import type { P2 } from '../math/svm';
import { check, type Checks } from './types';

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

export const CHECKS: Checks = {
  // the proof asks for 176; about 70 to 80 already keep the promise here
  'M8.3#q4': check<{ dk: keyof typeof DISTS; n: number; eps: number; delta: number }>({
    figure: 'pac-certificate',
    start: { dk: 'uniform', n: 60, eps: 0.1, delta: 0.05 },
    solution: { dk: 'uniform', n: 75, eps: 0.1, delta: 0.05 },
    ok: ({ dk, n, eps, delta }) => near(eps, 0.1) && near(delta, 0.05) && n <= 85 && certificateErrors(dk, n).filter((e) => e > eps).length <= delta * 500,
  }),
  'M8.7#q3': check<{ pk: number[]; ek: number[] }>({
    figure: 'bayes-lab',
    start: { pk: BAYES_P, ek: BAYES_ETA },
    solution: { pk: BAYES_P, ek: [0.1, 0.2, 0.9, 0.75, 0.1, 0.1] },
    ok: ({ pk, ek }) => bayesSplit(pk, ek).approx >= 0.0995,
  }),
  // one failing arrangement of four points, which says nothing about the VC dimension
  'M8.10#q4': check<{ cls: ShatterClass; pts: P2[] }>({
    figure: 'shattering',
    start: { cls: 'rectangle', pts: DIAMOND },
    solution: { cls: 'rectangle', pts: [...DIAMOND.slice(0, 3), [0.5, 0.55]] },
    ok: ({ cls, pts }) => cls === 'rectangle' && pts.length === 4 && labellings(4).some((l) => realise(cls, pts, l) === null),
  }),
  // the shared opinion alone costs 0.4ρ, so ρ ≈ 0.12 is the limit; a little less is accepted
  'M8.12#q3': check<{ gamma: number; T: number; rho: number }>({
    figure: 'majority-vote',
    start: { gamma: 0.1, T: 25, rho: 0 },
    solution: { gamma: 0.1, T: 201, rho: 0.12 },
    ok: ({ gamma, T, rho }) => near(gamma, 0.1) && T >= 199 && rho >= 0.0995 && majorityError(T, 0.5 - gamma, rho) <= 0.05,
  }),
};
