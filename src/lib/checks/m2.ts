import { BOB_SIGMA } from '../data/m2';
import { BEST_FIT_LL, MIX_DATA, WIDTH_FLOOR, collapsedMix } from '../data/m2-figures';
import { blrPosterior, mixLogLik, steinMSE } from '../math/estimation';
import { check, type Checks } from './types';

export const CHECKS: Checks = {
  // the prior counts as much as at least five real answers
  'M2.2#q2': check<{ n: number; tau2: number }>({
    figure: 'alan-update',
    start: { n: 10, tau2: 1 },
    solution: { n: 10, tau2: 0.1 },
    ok: ({ n, tau2 }) => n >= 5 && Math.abs(n / (n + 1 / tau2) - 0.5) <= 0.03,
  }),
  // five or more colleagues, a wide prior, and the slope is still almost as uncertain as before
  'M2.3#q1': check<{ pts: [number, number][]; tau: number }>({
    figure: 'bayes-lines',
    start: { pts: [], tau: 1 },
    solution: { pts: [0, 0.1, -0.1, 0.15, -0.05].map((x) => [x, 0.2] as [number, number]), tau: 1 },
    ok: ({ pts, tau }) => pts.length >= 5 && tau >= 0.95 && Math.sqrt(blrPosterior(pts.map((p) => p[0]), pts.map((p) => p[1]), 1 / tau ** 2, BOB_SIGMA ** 2).S[1][1]) >= 0.6 * tau,
  }),
  // the information of ten answers with σ = 1, collected with twice the noise
  'M2.6#q1': check<{ n: number; sigma: number }>({
    figure: 'fisher-score',
    start: { n: 10, sigma: 1 },
    solution: { n: 40, sigma: 2 },
    ok: ({ n, sigma }) => sigma >= 1.95 && Math.abs(n / sigma ** 2 - 10) <= 0.5,
  }),
  // James–Stein halves the error although the truth is not close to zero
  'M2.9#q2': check<{ d: number; r: number }>({
    figure: 'stein-paradox',
    start: { d: 5, r: 2 },
    solution: { d: 11, r: 2 },
    ok: ({ d, r }) => r >= 1.975 && steinMSE(d, r, 1500, 7).js <= 0.505 * d,
  }),
  // the collapsed mixture beats the best sensible fit
  'M2.11#q1': check<{ mode: 'em' | 'collapse'; logS1: number; floorOn: boolean }>({
    figure: 'em-mixture',
    start: { mode: 'em', logS1: -0.3, floorOn: false },
    solution: { mode: 'collapse', logS1: -20, floorOn: false },
    ok: ({ mode, logS1, floorOn }) => mode === 'collapse' && mixLogLik(MIX_DATA, collapsedMix(floorOn ? Math.max(10 ** logS1, WIDTH_FLOOR) : 10 ** logS1)) > BEST_FIT_LL,
  }),
};
