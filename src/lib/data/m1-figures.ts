import { gibbs, logAgreement, thresholdErrors, twoClassSample } from '../math/inference';
import { dot, polyDesign, polyRow, ridgeSolve, type Vec } from '../math/regression';
import { rng } from '../math/rng';
import { fStar } from './m3';

/** The models behind the M1 figures, shared by the widgets and the figure questions (src/lib/checks/m1.ts). */

/** M1.3: twelve paths of dX = μ dt + σ dW on [0, 1] */
const STEPS = 100;
const g3 = rng(78);
const dW = Array.from({ length: 12 }, () => Array.from({ length: STEPS }, () => g3.normal() * Math.sqrt(1 / STEPS)));
export const itemPaths = (drift: number, diffusion: number) =>
  dW.map((incs) => {
    let x = 0;
    return [[0, 0] as [number, number], ...incs.map((w, k) => {
      x += drift / STEPS + diffusion * w;
      return [(k + 1) / STEPS, x] as [number, number];
    })];
  });

/** M1.5: Gibbs posteriors over 81 thresholds from two small measurements of one experiment */
export const THRESHOLDS = Array.from({ length: 81 }, (_, i) => -3 + i * 0.075);
export function twinRisks(seed: number): [number[], number[]] {
  const risk = (s: number) => {
    const d = twoClassSample(16, s, 0.5, 1);
    return THRESHOLDS.map((h) => thresholdErrors(d.x, d.y, h));
  };
  return [risk(100 + 2 * seed), risk(101 + 2 * seed)];
}
export const agreementAt = ([r1, r2]: [number[], number[]], beta: number) => logAgreement(gibbs(r1, beta).p, gibbs(r2, beta).p);

/** M1.10: polynomials of degree 0–12 fitted to 20 noisy points, judged on 20 others */
export const NOISE = 0.3;
export const N_POINTS = 20;
export const noisyCurve = (g: ReturnType<typeof rng>, n: number) => {
  const xs = Array.from({ length: n }, (_, i) => (i + g.uniform()) / n);
  return { xs, ys: xs.map((x) => fStar(x) + NOISE * g.normal()) };
};
export const fitPoly = (xs: Vec, ys: Vec, k: number) => ridgeSolve(polyDesign(xs, k, [0, 1]), ys, 0, 1e-9);
export const polyError = (w: Vec, k: number, xs: Vec, ys: Vec) => xs.reduce((s, x, i) => s + (dot(polyRow(x, k, [0, 1]), w) - ys[i]!) ** 2, 0) / xs.length;
export function trainTest() {
  const g = rng(31);
  const train = noisyCurve(g, N_POINTS);
  const test = noisyCurve(g, N_POINTS);
  const degrees = Array.from({ length: 13 }, (_, k) => k);
  const fits = degrees.map((k) => fitPoly(train.xs, train.ys, k));
  return {
    train,
    test,
    degrees,
    fits,
    trainErr: degrees.map((k) => polyError(fits[k]!, k, train.xs, train.ys)),
    testErr: degrees.map((k) => polyError(fits[k]!, k, test.xs, test.ys)),
  };
}

/** M1.11: losses of two algorithms on the same m test points, which differ in difficulty */
export function pairedLosses(m: number, spread: number, delta: number) {
  const g = rng(61);
  const draws = Array.from({ length: m }, () => ({ d: Math.abs(1 + spread * g.normal()), e1: 0.12 * g.normal(), e2: 0.12 * g.normal() }));
  const L1 = draws.map((r) => r.d + r.e1);
  const L2 = draws.map((r) => r.d - delta + r.e2);
  const D = L1.map((v, j) => v - L2[j]!);
  const mean = D.reduce((s, a) => s + a, 0) / m;
  const sd = Math.sqrt(D.reduce((s, a) => s + (a - mean) ** 2, 0) / (m - 1));
  return { L1, L2, D, mean, sd };
}

/** M1.14: 60 correlated points; `unit` rescales feature 1 */
const g14 = rng(14);
const cloud = Array.from({ length: 60 }, () => {
  const a = g14.normal();
  return [1.1 * a + 0.35 * g14.normal(), 0.55 * a + 0.35 * g14.normal()] as [number, number];
});
export const pcaPoints = (unit: number) => cloud.map(([u, v]) => [(u + 2.2) * unit, v + 1.6] as [number, number]);
