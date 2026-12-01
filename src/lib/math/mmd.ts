/**
 * M7: maximum mean discrepancy in one dimension (estimators, population value for discrete distributions,
 * witness function, permutation test), spurious correlation of random walks, Bernstein polynomials and the
 * ε-band smoothing of an indicator.
 */
import type { Rng } from './rng';

export type K1 = (x: number, y: number) => number;

export const linearK1: K1 = (x, y) => x * y;
/** feature map φ(x) = (x, x²) */
export const quadFeatK1: K1 = (x, y) => x * y + x * x * y * y;
export const gaussK1 =
  (bandwidth: number): K1 =>
  (x, y) =>
    Math.exp(-((x - y) ** 2) / (2 * bandwidth * bandwidth));

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

/** unbiased estimate: within-sample averages skip i = i′ */
export function mmd2Unbiased(xs: number[], ys: number[], k: K1): number {
  const m = xs.length;
  const n = ys.length;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) if (i !== j) sxx += k(xs[i]!, xs[j]!);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) syy += k(ys[i]!, ys[j]!);
  for (const x of xs) for (const y of ys) sxy += k(x, y);
  return sxx / (m * (m - 1)) - (2 * sxy) / (m * n) + syy / (n * (n - 1));
}

/** biased (V-statistic) estimate: all pairs, i = i′ included; equals ‖μ̂_p − μ̂_q‖² ≥ 0 */
export function mmd2Biased(xs: number[], ys: number[], k: K1): number {
  const avg = (a: number[], b: number[]) => {
    let s = 0;
    for (const u of a) for (const v of b) s += k(u, v);
    return s / (a.length * b.length);
  };
  return avg(xs, xs) - 2 * avg(xs, ys) + avg(ys, ys);
}

export interface Atom {
  x: number;
  w: number;
}
/** population MMD² of two discrete distributions (lists of atoms with weights) */
export function mmd2Discrete(p: Atom[], q: Atom[], k: K1): number {
  const e = (a: Atom[], b: Atom[]) => a.reduce((s, u) => s + b.reduce((t, v) => t + u.w * v.w * k(u.x, v.x), 0), 0);
  return e(p, p) - 2 * e(p, q) + e(q, q);
}

/** unnormalised witness t ↦ mean_i k(xᵢ, t) − mean_j k(yⱼ, t): positive where p has more mass */
export const witness = (xs: number[], ys: number[], k: K1) => (t: number) => mean(xs.map((x) => k(x, t))) - mean(ys.map((y) => k(y, t)));

/** permutation test: reshuffle the pooled sample B times; p-value with the usual +1 correction */
export function permutationTest(xs: number[], ys: number[], k: K1, B: number, r: Rng): { stat: number; null: number[]; pValue: number } {
  const stat = mmd2Unbiased(xs, ys, k);
  const pool = [...xs, ...ys];
  const m = xs.length;
  const nulls: number[] = [];
  for (let b = 0; b < B; b++) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(r.uniform() * (i + 1));
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    nulls.push(mmd2Unbiased(pool.slice(0, m), pool.slice(m), k));
  }
  const exceed = nulls.filter((v) => v >= stat).length;
  return { stat, null: nulls, pValue: (exceed + 1) / (B + 1) };
}

/** draw n values from a discrete distribution */
export function sampleDiscrete(p: Atom[], n: number, r: Rng): number[] {
  return Array.from({ length: n }, () => {
    let u = r.uniform();
    for (const a of p) {
      u -= a.w;
      if (u <= 0) return a.x;
    }
    return p.at(-1)!.x;
  });
}

export function pearson(a: number[], b: number[]): number {
  const ma = mean(a);
  const mb = mean(b);
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < a.length; i++) {
    sab += (a[i]! - ma) * (b[i]! - mb);
    saa += (a[i]! - ma) ** 2;
    sbb += (b[i]! - mb) ** 2;
  }
  return sab / Math.sqrt(saa * sbb);
}

/** n independent Gaussian random walks of the given length */
export const randomWalks = (n: number, len: number, r: Rng) =>
  Array.from({ length: n }, () => {
    let s = 0;
    return Array.from({ length: len }, () => (s += r.normal()));
  });

export const diffs = (v: number[]) => v.slice(1).map((x, i) => x - v[i]!);

/** the most correlated pair among the series (largest |r|) */
export function mostCorrelated(series: number[][]): { i: number; j: number; r: number; all: number[] } {
  let best = { i: 0, j: 1, r: 0 };
  const all: number[] = [];
  for (let i = 0; i < series.length; i++)
    for (let j = i + 1; j < series.length; j++) {
      const r = pearson(series[i]!, series[j]!);
      all.push(r);
      if (Math.abs(r) > Math.abs(best.r)) best = { i, j, r };
    }
  return { ...best, all };
}

/** Bernstein polynomial B_n(x) = Σ f(k/n) C(n,k) x^k (1−x)^{n−k} on [0, 1] */
export function bernstein(f: (t: number) => number, n: number, x: number): number {
  // weights via the recursion C(n,k) x^k (1−x)^{n−k}, computed in log space for large n
  let s = 0;
  for (let k = 0; k <= n; k++) s += f(k / n) * bernsteinBasis(n, k, x);
  return s;
}

export function bernsteinBasis(n: number, k: number, x: number): number {
  if (x <= 0) return k === 0 ? 1 : 0;
  if (x >= 1) return k === n ? 1 : 0;
  let logC = 0;
  for (let i = 1; i <= k; i++) logC += Math.log((n - k + i) / i);
  return Math.exp(logC + k * Math.log(x) + (n - k) * Math.log(1 - x));
}

/**
 * Continuous stand-in for the indicator of an interval A = [a, b]: 1 deep inside, 0 far outside, linear in a
 * band of width 2ε around each end, value ½ on the boundary.
 */
export function smoothIndicator(a: number, b: number, eps: number) {
  return (x: number) => {
    const inside = x >= a && x <= b;
    if (inside) {
      const d = Math.min(x - a, b - x);
      return d >= eps ? 1 : 0.5 + d / (2 * eps);
    }
    const d = x < a ? a - x : x - b;
    return d >= eps ? 0 : 0.5 - d / (2 * eps);
  };
}
