/** Shared by the M8 widgets and their figure questions (src/lib/checks/m8.ts). */
import { rng } from '../math/rng';
import { rectError, sample2, tightestRect } from '../math/pac';
import type { P2 } from '../math/svm';
import { DISTS, TARGET } from './m8';

/** M8.3: the error of the rectangle learner on 500 independent samples of size n */
export function certificateErrors(dist: keyof typeof DISTS, n: number): number[] {
  const D = DISTS[dist]!.d;
  const r = rng(99);
  return Array.from({ length: 500 }, () => rectError(D, TARGET, tightestRect(sample2(D, Math.round(n), r), TARGET)));
}

/** M8.7: density p and η = P(y = 1 | x), given by their values at x = 0, 0.2, …, 1 and linear in between */
export const BAYES_P = [0.5, 1.1, 1.3, 1.0, 0.8, 0.5];
export const BAYES_ETA = [0.1, 0.2, 0.42, 0.75, 0.85, 0.7];
const G = 401;
export const BAYES_XS = Array.from({ length: G }, (_, i) => i / (G - 1));
const DX = 1 / (G - 1);
const between = (ys: number[]) => (x: number) => {
  const i = Math.min(4, Math.floor(x * 5));
  const u = (x - i / 5) / 0.2;
  return (1 - u) * ys[i]! + u * ys[i + 1]!;
};
export function bayesSplit(pk: number[], ek: number[]) {
  const eta = BAYES_XS.map(between(ek));
  const praw = BAYES_XS.map(between(pk));
  const Z = praw.reduce((s, v) => s + v, 0) * DX;
  const p = praw.map((v) => v / Z);
  const Rstar = eta.reduce((s, e, i) => s + Math.min(e, 1 - e) * p[i]! * DX, 0);
  // risk of the threshold rule 1{x ≥ t}, on the grid
  const below = [0];
  for (let i = 0; i < G; i++) below.push(below[i]! + eta[i]! * p[i]! * DX);
  const above = [eta.reduce((s, e, i) => s + (1 - e) * p[i]! * DX, 0)];
  for (let i = 0; i < G; i++) above.push(above[i]! - (1 - eta[i]!) * p[i]! * DX);
  const Rt = BAYES_XS.map((_, i) => below[i]! + above[i]!);
  const tStar = Rt.indexOf(Math.min(...Rt));
  return { eta, p, Z, Rstar, Rt, tStar, approx: Math.max(0, Rt[tStar]! - Rstar) };
}

/** M8.10: four points that rectangles shatter */
export const DIAMOND: P2[] = [
  [0.2, 0.5],
  [0.8, 0.5],
  [0.5, 0.82],
  [0.5, 0.18],
];
