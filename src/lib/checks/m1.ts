import { THRESHOLDS, agreementAt, itemPaths, pairedLosses, pcaPoints, trainTest, twinRisks } from '../data/m1-figures';
import { covariance2, principalAxes, projectedVariance } from '../math/inference';
import { check, type Checks } from './types';

export const CHECKS: Checks = {
  // clear noise, yet every path ends on the side the drift points to
  'M1.3#q2': check<{ tab: 'static' | 'evolving'; drift: number; diffusion: number }>({
    figure: 'measurements',
    start: { tab: 'static', drift: 1, diffusion: 0.6 },
    solution: { tab: 'evolving', drift: 2, diffusion: 0.6 },
    ok: ({ tab, drift, diffusion }) => tab === 'evolving' && diffusion >= 0.495 && itemPaths(drift, diffusion).every((p) => p.at(-1)![1] * drift > 0),
  }),
  // the best hypothesis is about ten times as probable as the runner-up
  'M1.4#q2': check<{ risks: number[]; beta: number }>({
    figure: 'gibbs-builder',
    start: { risks: [3, 1, 2, 1.5, 4], beta: 1 },
    solution: { risks: [3, 1, 2, 1.5, 4], beta: 4.6 },
    ok: ({ risks, beta }) => {
      const [a, b] = [...risks].sort((x, y) => x - y);
      return Math.abs(Math.exp(beta * (b! - a!)) - 10) <= 1;
    },
  }),
  // the sharp posteriors agree less than two that know nothing
  'M1.5#q2': check<{ beta: number; seed: number }>({
    figure: 'posterior-agreement',
    start: { beta: 0.6, seed: 2 },
    solution: { beta: 10, seed: 2 },
    ok: ({ beta, seed }) => agreementAt(twinRisks(seed), beta) < -Math.log(THRESHOLDS.length) - 0.3,
  }),
  // about half the training error of the cubic, but a larger test error
  'M1.10#q2': check<{ degree: number }>({
    figure: 'train-test',
    start: { degree: 3 },
    solution: { degree: 9 },
    ok: ({ degree }) => {
      const { trainErr, testErr } = trainTest();
      return trainErr[degree]! <= 0.55 * trainErr[3]! && testErr[degree]! > testErr[3]!;
    },
  }),
  // the mean difference is certainly positive, but the 2·std rule does not declare a winner
  'M1.11#q1': check<{ m: number; spread: number; delta: number }>({
    figure: 'paired-comparison',
    start: { m: 100, spread: 1, delta: 0.4 },
    solution: { m: 100, spread: 1, delta: 0.2 },
    ok: ({ m, spread, delta }) => {
      const { mean, sd } = pairedLosses(m, spread, delta);
      return mean - 2 * sd <= 0 && mean >= (3 * sd) / Math.sqrt(m);
    },
  }),
  // the projection that loses the most
  'M1.14#q1': check<{ angle: number; centre: 'yes' | 'no'; units: '1' | '3' }>({
    figure: 'pca',
    start: { angle: 1.2, centre: 'yes', units: '1' },
    solution: { angle: (116 * Math.PI) / 180, centre: 'yes', units: '1' },
    ok: ({ angle, centre, units }) => {
      const { S } = covariance2(pcaPoints(Number(units)), centre === 'yes' ? undefined : [0, 0]);
      const [hi, lo] = principalAxes(S).values;
      return projectedVariance(S, [Math.cos(angle), Math.sin(angle)]) - lo! <= 0.006 * (hi! - lo!);
    },
  }),
};
