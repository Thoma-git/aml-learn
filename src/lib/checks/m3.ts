import { ADA_DATA, ADA_FLIPPED, CONTOUR, BRIDGE_T, adaRounds, bridgeContact, noisySample, polynomialErrors, ridgeExample } from '../data/m3-figures';
import { fStar } from '../data/m3';
import { optimalWeight, voteError } from '../math/ensembles';
import { minOnL1Ball, type P2 } from '../math/geometry2d';
import { check, type Checks } from './types';

/** probability of |θ| ≤ 1 under the prior ∝ exp(−λθ²) or exp(−λ|θ|) */
function massWithinOne(kind: 'l2' | 'l1', lambda: number): number {
  if (kind === 'l1') return 1 - Math.exp(-lambda);
  const N = 400;
  const f = (t: number) => Math.exp(-lambda * t * t);
  const half = Array.from({ length: N }, (_, i) => f((i + 0.5) / N) / N).reduce((a, b) => a + b, 0);
  return (2 * half) / Math.sqrt(Math.PI / lambda);
}
const smallest = (p: P2) => Math.min(Math.abs(p[0]), Math.abs(p[1]));

export const CHECKS: Checks = {
  // the cubic's own miss is clearly larger than the noise
  'M3.1#q2': check<{ sigma: number; x0: number }>({
    figure: 'noise-floor',
    start: { sigma: 0.3, x0: 0.32 },
    solution: { sigma: 0.1, x0: 0.16 },
    ok: ({ sigma, x0 }) => (noisySample(sigma).fhat(x0) - fStar(x0)) ** 2 > 1.1 * sigma ** 2,
  }),
  // a flexible polynomial has the lowest total error
  'M3.4#q2': check<{ n: number; sigma: number }>({
    figure: 'bias-variance',
    start: { n: 15, sigma: 0.3 },
    solution: { n: 60, sigma: 0.3 },
    ok: ({ n, sigma }) => polynomialErrors(n, sigma).best.degree >= 5,
  }),
  // the prior puts about 95 % on [−1, 1]
  'M3.5#q2': check<{ kind: 'l2' | 'l1'; lambda: number }>({
    figure: 'penalty-prior',
    start: { kind: 'l2', lambda: 1 },
    solution: { kind: 'l2', lambda: 1.92 },
    ok: ({ kind, lambda }) => Math.abs(massWithinOne(kind, lambda) - 0.95) <= 0.012,
  }),
  // about as many effective parameters as a cubic
  'M3.6#q2': check<{ lambda: number }>({
    figure: 'ridge-explorer',
    start: { lambda: 1e-3 },
    solution: { lambda: 0.05 },
    ok: ({ lambda }) => Math.abs(ridgeExample().ridge.df(lambda) - 4) <= 0.3,
  }),
  // the budget binds, yet LASSO keeps both coefficients
  'M3.7#q2': check<{ b1: number; b2: number; t: number }>({
    figure: 'lasso-geometry',
    start: { b1: 2.1, b2: 1.1, t: 1.2 },
    solution: { b1: 1.2, b2: 1.6, t: 1.2 },
    ok: ({ b1, b2, t }) => Math.abs(b1) + Math.abs(b2) > 1.05 * t && smallest(minOnL1Ball(CONTOUR, [b1, b2], t)) >= 0.1,
  }),
  // same least-squares solution: q = 1 keeps both coefficients, the chosen q < 1 only one
  'M3.8#q1': check<{ q: number; b1: number; b2: number }>({
    figure: 'bridge-ball',
    start: { q: 1, b1: 2.1, b2: 1.1 },
    solution: { q: 0.5, b1: 1.2, b2: 1.6 },
    ok: ({ q, b1, b2 }) =>
      q < 1 && smallest(minOnL1Ball(CONTOUR, [b1, b2], BRIDGE_T)) >= 0.1 && Math.abs(b1) + Math.abs(b2) > BRIDGE_T && smallest(bridgeContact(q, [b1, b2])) < 0.02,
  }),
  // the best weight on the noisier estimator is zero
  'M3.9#q5': check<{ tab: 'avg' | 'two'; s1: number; s2: number; c: number }>({
    figure: 'averaging',
    start: { tab: 'avg', s1: 1, s2: 4, c: 1.5 },
    solution: { tab: 'two', s1: 1, s2: 4, c: 1 },
    ok: ({ tab, s1, s2, c }) => tab === 'two' && s2 >= s1 + 0.5 && Math.abs(optimalWeight(s1, s2, c).v - 1) <= 0.02,
  }),
  // voters who are wrong 30 % of the time reach 5 % together
  'M3.10#q6': check<{ p: number; lambda: number; B: number }>({
    figure: 'vote-floor',
    start: { p: 0.2, lambda: 0.25, B: 15 },
    solution: { p: 0.3, lambda: 0.1, B: 35 },
    ok: ({ p, lambda, B }) => p > 0.295 && voteError(B, p, lambda) <= 0.0505,
  }),
  // one wrong label carries at least four times its fair share
  'M3.11#q6': check<{ b: number; nu: number; flip: boolean }>({
    figure: 'adaboost',
    start: { b: 1, nu: 1, flip: false },
    solution: { b: 40, nu: 1, flip: true },
    ok: ({ b, nu, flip }) => flip && adaRounds(true, nu, b).at(-1)!.w[ADA_FLIPPED]! * ADA_DATA.x.length >= 4,
  }),
};
