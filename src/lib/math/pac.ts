/**
 * M8: PAC learning. Distributions on the plane with exact rectangle masses (mixtures of axis-aligned Gaussians, or
 * uniform on the unit square), the tightest-rectangle learner and its ε/4 strips, sample sizes and bounds, a
 * smallest enclosing circle, 1-D threshold classes, shattering checks for four classes and majority votes.
 */
import type { Rng } from './rng';
import { smo, linearKernel, type P2 } from './svm';

/* ---------- normal CDF ---------- */

/** erf, Abramowitz–Stegun 7.1.26 (absolute error below 1.5·10⁻⁷) */
export function erf(x: number): number {
  const s = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}
export const Phi = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));

/* ---------- rectangles and distributions on the plane ---------- */

export interface Rect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
export const EMPTY: Rect = { x0: 0, x1: 0, y0: 0, y1: 0 };
export const inRect = (r: Rect, p: P2) => p[0] >= r.x0 && p[0] <= r.x1 && p[1] >= r.y0 && p[1] <= r.y1;

export interface Blob {
  w: number;
  mx: number;
  my: number;
  sx: number;
  sy: number;
}
/** a distribution on the plane: uniform on [0, 1]², or a mixture of axis-aligned Gaussians */
export type Dist2 = { kind: 'uniform' } | { kind: 'mix'; blobs: Blob[] };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function mass(d: Dist2, r: Rect): number {
  if (r.x1 <= r.x0 || r.y1 <= r.y0) return 0;
  if (d.kind === 'uniform') return Math.max(0, clamp01(r.x1) - clamp01(r.x0)) * Math.max(0, clamp01(r.y1) - clamp01(r.y0));
  return d.blobs.reduce((s, b) => s + b.w * (Phi((r.x1 - b.mx) / b.sx) - Phi((r.x0 - b.mx) / b.sx)) * (Phi((r.y1 - b.my) / b.sy) - Phi((r.y0 - b.my) / b.sy)), 0);
}

export function sample2(d: Dist2, n: number, r: Rng): P2[] {
  if (d.kind === 'uniform') return Array.from({ length: n }, () => [r.uniform(), r.uniform()] as P2);
  return Array.from({ length: n }, () => {
    let u = r.uniform();
    let b = d.blobs[d.blobs.length - 1]!;
    for (const c of d.blobs) {
      u -= c.w;
      if (u <= 0) {
        b = c;
        break;
      }
    }
    return [b.mx + b.sx * r.normal(), b.my + b.sy * r.normal()] as P2;
  });
}

/** density at a point (for shading) */
export function density(d: Dist2, p: P2): number {
  if (d.kind === 'uniform') return p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1 ? 1 : 0;
  return d.blobs.reduce((s, b) => s + (b.w * Math.exp(-0.5 * (((p[0] - b.mx) / b.sx) ** 2 + ((p[1] - b.my) / b.sy) ** 2))) / (2 * Math.PI * b.sx * b.sy), 0);
}

/** the tightest axis-aligned rectangle around the positive points (null if there are none) */
export function tightestRect(pts: P2[], target: Rect): Rect | null {
  const pos = pts.filter((p) => inRect(target, p));
  if (!pos.length) return null;
  return {
    x0: Math.min(...pos.map((p) => p[0])),
    x1: Math.max(...pos.map((p) => p[0])),
    y0: Math.min(...pos.map((p) => p[1])),
    y1: Math.max(...pos.map((p) => p[1])),
  };
}

/** error of the tightest rectangle: R̂ ⊆ R, so 𝓡(R̂) = P(R) − P(R̂) */
export const rectError = (d: Dist2, target: Rect, hat: Rect | null) => mass(d, target) - (hat ? mass(d, hat) : 0);

function bisect(f: (t: number) => number, lo: number, hi: number, goal: number): number {
  // f increasing in t
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < goal) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * The four strips of R with mass ε/4 each (upper, lower, left, right). Null if P(R) ≤ ε: then every R̂ ⊆ R
 * already has error at most ε.
 */
export function strips(d: Dist2, R: Rect, eps: number): { upper: Rect; lower: Rect; left: Rect; right: Rect } | null {
  if (mass(d, R) <= eps) return null;
  const q = eps / 4;
  const yU = bisect((t) => mass(d, { ...R, y0: R.y1 - t }), 0, R.y1 - R.y0, q);
  const yL = bisect((t) => mass(d, { ...R, y1: R.y0 + t }), 0, R.y1 - R.y0, q);
  const xL = bisect((t) => mass(d, { ...R, x1: R.x0 + t }), 0, R.x1 - R.x0, q);
  const xR = bisect((t) => mass(d, { ...R, x0: R.x1 - t }), 0, R.x1 - R.x0, q);
  return {
    upper: { ...R, y0: R.y1 - yU },
    lower: { ...R, y1: R.y0 + yL },
    left: { ...R, x1: R.x0 + xL },
    right: { ...R, x0: R.x1 - xR },
  };
}

/** does the sample hit every strip? (R̂IG: R̂ intersects all four strips) */
export const hitsAll = (pts: P2[], s: NonNullable<ReturnType<typeof strips>>) => [s.upper, s.lower, s.left, s.right].map((t) => pts.some((p) => inRect(t, p)));

/* ---------- sample sizes and bounds ---------- */

export const rectSampleSize = (eps: number, delta: number) => Math.ceil((4 / eps) * Math.log(4 / delta));
export const rectBound = (n: number, eps: number) => 4 * Math.exp((-n * eps) / 4);
export const finiteSampleSize = (lnH: number, eps: number, delta: number) => (lnH + Math.log(1 / delta)) / eps;
export const agnosticSampleSize = (lnC: number, eps: number, delta: number) => (2 / (eps * eps)) * (lnC + Math.log(2 / delta));
/** ln of the course's VC bound 9 n^V e^{−nε²/32} */
export const lnVcBound = (n: number, V: number, eps: number) => Math.log(9) + V * Math.log(n) - (n * eps * eps) / 32;
/** first n at which the VC bound drops below δ; the bound decreases from n = 32V/ε² on */
export function vcSampleSize(V: number, eps: number, delta: number): number {
  const ok = (n: number) => lnVcBound(n, V, eps) <= Math.log(delta);
  let lo = Math.max(1, Math.ceil((32 * V) / (eps * eps)));
  if (ok(lo)) return lo;
  let hi = 2 * lo;
  while (!ok(hi)) hi *= 2;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (ok(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** log of the binomial coefficient */
export function lnChoose(n: number, k: number): number {
  let s = 0;
  for (let i = 1; i <= k; i++) s += Math.log((n - k + i) / i);
  return s;
}
/** P(X ≥ k) for X ~ Binomial(n, p) */
export function binomTail(n: number, p: number, k: number): number {
  let s = 0;
  for (let j = Math.max(0, k); j <= n; j++) s += Math.exp(lnChoose(n, j) + j * Math.log(p) + (n - j) * Math.log(1 - p));
  return Math.min(1, s);
}
/** error of a majority of T independent voters with error e (T odd), optionally copying one draw with probability ρ */
export const majorityError = (T: number, e: number, rho = 0) => rho * e + (1 - rho) * binomTail(T, e, Math.ceil(T / 2));

/* ---------- smallest enclosing circle (Welzl, iterative) ---------- */

export interface Circle {
  c: P2;
  r: number;
}
const inCircle = (k: Circle, p: P2) => Math.hypot(p[0] - k.c[0], p[1] - k.c[1]) <= k.r + 1e-9;
function circle2(a: P2, b: P2): Circle {
  const c: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return { c, r: Math.hypot(a[0] - c[0], a[1] - c[1]) };
}
function circle3(a: P2, b: P2, c: P2): Circle {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  if (Math.abs(d) < 1e-12) {
    const cs = [circle2(a, b), circle2(a, c), circle2(b, c)];
    return cs.reduce((m, k) => (k.r > m.r ? k : m));
  }
  const s = (p: P2) => p[0] * p[0] + p[1] * p[1];
  const ux = (s(a) * (b[1] - c[1]) + s(b) * (c[1] - a[1]) + s(c) * (a[1] - b[1])) / d;
  const uy = (s(a) * (c[0] - b[0]) + s(b) * (a[0] - c[0]) + s(c) * (b[0] - a[0])) / d;
  return { c: [ux, uy], r: Math.hypot(a[0] - ux, a[1] - uy) };
}
export function enclosingCircle(pts: P2[]): Circle | null {
  if (!pts.length) return null;
  let k: Circle = { c: pts[0]!, r: 0 };
  for (let i = 1; i < pts.length; i++) {
    if (inCircle(k, pts[i]!)) continue;
    k = { c: pts[i]!, r: 0 };
    for (let j = 0; j < i; j++) {
      if (inCircle(k, pts[j]!)) continue;
      k = circle2(pts[i]!, pts[j]!);
      for (let l = 0; l < j; l++) if (!inCircle(k, pts[l]!)) k = circle3(pts[i]!, pts[j]!, pts[l]!);
    }
  }
  return k;
}

/* ---------- shattering ---------- */

export type ShatterClass = 'threshold' | 'interval' | 'rectangle' | 'halfplane';
/** a concept realising the labelling (for drawing), or null if the class cannot realise it */
export type Realiser = { kind: 'threshold'; t: number } | { kind: 'interval'; a: number; b: number } | { kind: 'rectangle'; r: Rect } | { kind: 'halfplane'; w: P2; b: number } | { kind: 'empty' };

export function realise(cls: ShatterClass, pts: P2[], labels: boolean[]): Realiser | null {
  const pos = pts.filter((_, i) => labels[i]);
  const neg = pts.filter((_, i) => !labels[i]);
  if (!pos.length) return { kind: 'empty' };
  if (cls === 'threshold' || cls === 'interval') {
    const lo = Math.min(...pos.map((p) => p[0]));
    const hi = Math.max(...pos.map((p) => p[0]));
    if (cls === 'threshold') {
      const nMax = neg.length ? Math.max(...neg.map((p) => p[0])) : -Infinity;
      return nMax < lo ? { kind: 'threshold', t: neg.length ? (nMax + lo) / 2 : lo - 0.05 } : null;
    }
    return neg.some((p) => p[0] >= lo && p[0] <= hi) ? null : { kind: 'interval', a: lo, b: hi };
  }
  if (cls === 'rectangle') {
    const r: Rect = { x0: Math.min(...pos.map((p) => p[0])), x1: Math.max(...pos.map((p) => p[0])), y0: Math.min(...pos.map((p) => p[1])), y1: Math.max(...pos.map((p) => p[1])) };
    return neg.some((p) => inRect(r, p)) ? null : { kind: 'rectangle', r };
  }
  if (!neg.length) return { kind: 'halfplane', w: [0, 1], b: 1e3 };
  const fit = smo(pts, labels.map((l) => (l ? 1 : -1)), linearKernel, 1e6, 1e-9);
  const ok = pts.every((p, i) => (labels[i] ? 1 : -1) * fit.f(p) > 1e-6);
  return ok ? { kind: 'halfplane', w: fit.w, b: fit.b } : null;
}

/** all 2^k labellings, in binary order */
export const labellings = (k: number) => Array.from({ length: 2 ** k }, (_, s) => Array.from({ length: k }, (_, i) => ((s >> (k - 1 - i)) & 1) === 1));
export const shattered = (cls: ShatterClass, pts: P2[]) => labellings(pts.length).every((l) => realise(cls, pts, l) !== null);

/* ---------- 1-D threshold classes ---------- */

/**
 * Training error rates of all thresholds h_k(x) = 1{x ≥ grid[k]} (grid sorted), in O(n log K + K): each point is
 * binned by the number of grid values ≤ x, then prefix sums give every threshold's mistakes.
 */
export function thresholdErrors(xs: number[], ys: number[], grid: number[]): number[] {
  const K = grid.length;
  const ones = new Array<number>(K + 1).fill(0);
  const zeros = new Array<number>(K + 1).fill(0);
  for (let i = 0; i < xs.length; i++) {
    let lo = 0;
    let hi = K;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (grid[mid]! <= xs[i]!) lo = mid + 1;
      else hi = mid;
    }
    if (ys[i]) ones[lo]!++;
    else zeros[lo]!++;
  }
  // threshold k predicts 1 exactly for bins idx > k
  const totalZeros = zeros.reduce((a, b) => a + b, 0);
  const out: number[] = [];
  let onesBelow = 0;
  let zerosBelow = 0;
  for (let k = 0; k < K; k++) {
    onesBelow += ones[k]!;
    zerosBelow += zeros[k]!;
    out.push((onesBelow + (totalZeros - zerosBelow)) / xs.length);
  }
  return out;
}

/** ERM over thresholds: the index of the first minimiser */
export function ermThreshold(xs: number[], ys: number[], grid: number[]): number {
  const e = thresholdErrors(xs, ys, grid);
  return e.indexOf(Math.min(...e));
}
