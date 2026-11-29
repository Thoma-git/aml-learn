import { rng } from './rng';
import { eig2, type Sym2 } from './geometry2d';

/** Helpers for module M1: posteriors over a finite hypothesis grid, 2-means, PCA in 2-D. */

/** Gibbs posterior P(h) ∝ exp(−β R(h)), computed stably; also the free energy F = −(1/β) log Σ exp(−β R). */
export function gibbs(risks: number[], beta: number): { p: number[]; freeEnergy: number } {
  const rmin = Math.min(...risks);
  const w = risks.map((r) => Math.exp(-beta * (r - rmin)));
  const z = w.reduce((s, v) => s + v, 0);
  return { p: w.map((v) => v / z), freeEnergy: rmin - Math.log(z) / beta };
}

export const entropy = (p: number[]) => -p.reduce((s, v) => (v > 0 ? s + v * Math.log(v) : s), 0);

/** log Σ_h P'(h) P''(h): the posterior-agreement score of M1.5 */
export const logAgreement = (p1: number[], p2: number[]) => Math.log(p1.reduce((s, v, i) => s + v * p2[i]!, 0) + 1e-300);

/** two-class 1-D sample: class 0 around −μ, class 1 around +μ */
export function twoClassSample(n: number, seed: number, mu = 0.7, sd = 0.8): { x: number[]; y: number[] } {
  const g = rng(seed);
  const y = Array.from({ length: n }, (_, i) => i % 2);
  const x = y.map((c) => (c ? mu : -mu) + sd * g.normal());
  return { x, y };
}

/** number of points a threshold classifier "1 if x > h" gets wrong */
export const thresholdErrors = (x: number[], y: number[], h: number) => x.reduce((s, xi, i) => s + ((xi > h ? 1 : 0) !== y[i] ? 1 : 0), 0);

/** 2-means in 1-D (Lloyd from the extremes); returns the decision threshold between the centroids */
export function twoMeansThreshold(x: number[], iters = 50): number {
  let a = Math.min(...x);
  let b = Math.max(...x);
  for (let it = 0; it < iters; it++) {
    const t = (a + b) / 2;
    const lo = x.filter((v) => v <= t);
    const hi = x.filter((v) => v > t);
    const na = lo.length ? lo.reduce((s, v) => s + v, 0) / lo.length : a;
    const nb = hi.length ? hi.reduce((s, v) => s + v, 0) / hi.length : b;
    if (Math.abs(na - a) < 1e-12 && Math.abs(nb - b) < 1e-12) break;
    a = na;
    b = nb;
  }
  return (a + b) / 2;
}

/** empirical covariance (1/n Σ (x − c)(x − c)ᵀ) around centre c of 2-D points, plus their mean */
export function covariance2(pts: [number, number][], centre?: [number, number]): { S: Sym2; mean: [number, number] } {
  const n = pts.length;
  const mean: [number, number] = [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
  const c = centre ?? mean;
  let a = 0;
  let b = 0;
  let d = 0;
  for (const [u, v] of pts) {
    a += (u - c[0]) ** 2;
    b += (u - c[0]) * (v - c[1]);
    d += (v - c[1]) ** 2;
  }
  return {
    S: [
      [a / n, b / n],
      [b / n, d / n],
    ],
    mean,
  };
}

/** variance of the projections onto the unit vector w: wᵀSw */
export const projectedVariance = (S: Sym2, w: [number, number]) => S[0][0] * w[0] * w[0] + 2 * S[0][1] * w[0] * w[1] + S[1][1] * w[1] * w[1];

export const principalAxes = (S: Sym2) => eig2(S);
