/**
 * Ensembles (M3.9–M3.11): the variance of an average, optimal weights of two estimators, bootstrap resampling,
 * CART decision trees with weighted Gini splits (and random-forest feature subsampling), decision stumps and
 * AdaBoost, 1-nearest neighbour, and the majority vote with correlated errors.
 */
import type { Rng } from './rng';
import type { P2 } from './svm';

/** Var of the average of B models with variance σ² and pairwise correlation ρ: ρσ² + (1 − ρ)σ²/B */
export const avgVariance = (B: number, rho: number, s2 = 1) => rho * s2 + ((1 - rho) * s2) / B;

/** variance of v f̂₁ + (1 − v) f̂₂ */
export const weightedVariance = (v: number, s1: number, s2: number, c: number) => v * v * s1 + (1 - v) * (1 - v) * s2 + 2 * v * (1 - v) * c;
/** optimal weight and the minimal variance (needs s1 + s2 − 2c > 0) */
export function optimalWeight(s1: number, s2: number, c: number): { v: number; V: number } {
  const D = s1 + s2 - 2 * c;
  return { v: (s2 - c) / D, V: (s1 * s2 - c * c) / D };
}

/** majority vote of B classifiers that agree with probability λ (common error p), else err independently with p */
export function voteError(B: number, p: number, lambda: number): number {
  let tail = 0;
  const k0 = Math.ceil(B / 2);
  for (let k = k0; k <= B; k++) {
    let lc = 0;
    for (let i = 1; i <= k; i++) lc += Math.log((B - k + i) / i);
    tail += Math.exp(lc + k * Math.log(p) + (B - k) * Math.log(1 - p));
  }
  return lambda * p + (1 - lambda) * tail;
}

/** one bootstrap resample of n indices: how often each index is drawn */
export function bootstrapCounts(n: number, r: Rng): number[] {
  const c = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) c[Math.floor(r.uniform() * n)]!++;
  return c;
}
/** exact expectations for a bootstrap of size n: fraction never drawn, drawn once, distinct */
export const bootstrapFractions = (n: number) => ({ never: (1 - 1 / n) ** n, once: (1 - 1 / n) ** (n - 1), distinct: 1 - (1 - 1 / n) ** n });

/* ---------- decision trees (labels ±1, optional example weights) ---------- */

export type Tree = { leaf: true; value: number } | { leaf: false; f: number; t: number; left: Tree; right: Tree };

export interface TreeOpts {
  maxDepth: number;
  minLeaf?: number;
  /** number of features tried per split (random forest); default all */
  mtry?: number;
  rng?: Rng;
}

const weightedSign = (idx: number[], y: number[], w: number[]) => {
  let s = 0;
  for (const i of idx) s += w[i]! * y[i]!;
  return s >= 0 ? 1 : -1;
};

export function growTree(X: P2[], y: number[], w: number[] | null, opts: TreeOpts, idx?: number[], depth = 0): Tree {
  const W = w ?? X.map(() => 1);
  const ids = idx ?? X.map((_, i) => i);
  const minLeaf = opts.minLeaf ?? 1;
  let wp = 0;
  let wn = 0;
  for (const i of ids) (y[i]! > 0 ? (wp += W[i]!) : (wn += W[i]!));
  if (depth >= opts.maxDepth || wp === 0 || wn === 0 || ids.length < 2 * minLeaf) return { leaf: true, value: weightedSign(ids, y, W) };
  const feats = [0, 1];
  if (opts.mtry === 1 && opts.rng) feats.splice(opts.rng.uniform() < 0.5 ? 1 : 0, 1);
  const gini = (a: number, b: number) => (a + b > 0 ? (a + b) * (1 - (a / (a + b)) ** 2 - (b / (a + b)) ** 2) : 0);
  let best = { score: gini(wp, wn) - 1e-12, f: -1, t: 0 };
  for (const f of feats) {
    const sorted = [...ids].sort((a, b) => X[a]![f]! - X[b]![f]!);
    let lp = 0;
    let ln = 0;
    for (let k = 0; k < sorted.length - 1; k++) {
      const i = sorted[k]!;
      if (y[i]! > 0) lp += W[i]!;
      else ln += W[i]!;
      const xa = X[i]![f]!;
      const xb = X[sorted[k + 1]!]![f]!;
      if (xb - xa < 1e-12 || k + 1 < minLeaf || sorted.length - k - 1 < minLeaf) continue;
      const s = gini(lp, ln) + gini(wp - lp, wn - ln);
      if (s < best.score) best = { score: s, f, t: (xa + xb) / 2 };
    }
  }
  if (best.f < 0) return { leaf: true, value: weightedSign(ids, y, W) };
  const L = ids.filter((i) => X[i]![best.f]! <= best.t);
  const R = ids.filter((i) => X[i]![best.f]! > best.t);
  return { leaf: false, f: best.f, t: best.t, left: growTree(X, y, W, opts, L, depth + 1), right: growTree(X, y, W, opts, R, depth + 1) };
}

export function predictTree(t: Tree, p: P2): number {
  let n = t;
  while (!n.leaf) n = p[n.f]! <= n.t ? n.left : n.right;
  return n.value;
}

/** bagging: B trees on bootstrap resamples; returns the trees and the bootstrap counts of each */
export function bag(X: P2[], y: number[], B: number, opts: TreeOpts, r: Rng): { trees: Tree[]; counts: number[][] } {
  const trees: Tree[] = [];
  const counts: number[][] = [];
  for (let b = 0; b < B; b++) {
    const c = bootstrapCounts(X.length, r);
    trees.push(growTree(X, y, c, { ...opts, rng: r }));
    counts.push(c);
  }
  return { trees, counts };
}
export const vote = (trees: Tree[], p: P2) => (trees.reduce((s, t) => s + predictTree(t, p), 0) >= 0 ? 1 : -1);

/* ---------- AdaBoost with decision stumps ---------- */

export interface Stump {
  f: number;
  t: number;
  /** +1: predict +1 when x_f > t */
  s: number;
}
export const stumpPredict = (st: Stump, p: P2) => (p[st.f]! > st.t ? st.s : -st.s);

/** the stump with the smallest weighted error */
export function fitStump(X: P2[], y: number[], w: number[]): { stump: Stump; err: number } {
  let best = { stump: { f: 0, t: -Infinity, s: 1 } as Stump, err: Infinity };
  const total = w.reduce((a, b) => a + b, 0);
  for (const f of [0, 1]) {
    const ids = X.map((_, i) => i).sort((a, b) => X[a]![f]! - X[b]![f]!);
    // error of "predict +1 when x_f > t" with t below every point: the weight of all negatives
    let errPos = ids.reduce((s, i) => s + (y[i]! < 0 ? w[i]! : 0), 0);
    const consider = (t: number, e: number) => {
      if (e < best.err) best = { stump: { f, t, s: 1 }, err: e };
      if (total - e < best.err) best = { stump: { f, t, s: -1 }, err: total - e };
    };
    consider(X[ids[0]!]![f]! - 1e-3, errPos);
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k]!;
      // moving the threshold past point i flips its prediction to −1
      errPos += y[i]! > 0 ? w[i]! : -w[i]!;
      const xa = X[i]![f]!;
      const xb = k + 1 < ids.length ? X[ids[k + 1]!]![f]! : xa + 2e-3;
      if (xb - xa < 1e-12) continue;
      consider((xa + xb) / 2, errPos);
    }
  }
  return best;
}

export interface Round {
  stump: Stump;
  eps: number;
  alpha: number;
  Z: number;
  /** weights after the update */
  w: number[];
}

/** one AdaBoost round: fit a stump on weights w, then reweight (shrinkage ν scales α) */
export function adaRound(X: P2[], y: number[], w: number[], nu = 1): Round {
  const { stump, err } = fitStump(X, y, w);
  const eps = Math.min(Math.max(err, 1e-10), 1 - 1e-10);
  const alpha = nu * 0.5 * Math.log((1 - eps) / eps);
  const un = w.map((wi, i) => wi * Math.exp(-alpha * y[i]! * stumpPredict(stump, X[i]!)));
  const Z = un.reduce((a, b) => a + b, 0);
  return { stump, eps, alpha, Z, w: un.map((v) => v / Z) };
}

/** AdaBoost with weighted trees of limited depth (EN.4 figure) */
export function adaboostTrees(X: P2[], y: number[], rounds: number, maxDepth: number): { trees: Tree[]; alphas: number[] } {
  let w = X.map(() => 1 / X.length);
  const trees: Tree[] = [];
  const alphas: number[] = [];
  for (let b = 0; b < rounds; b++) {
    const t = growTree(X, y, w, { maxDepth });
    const err = X.reduce((s, p, i) => s + (predictTree(t, p) !== y[i] ? w[i]! : 0), 0);
    const eps = Math.min(Math.max(err, 1e-3), 1 - 1e-3);
    const a = 0.5 * Math.log((1 - eps) / eps);
    w = w.map((wi, i) => wi * Math.exp(-a * y[i]! * predictTree(t, X[i]!)));
    const Z = w.reduce((s, v) => s + v, 0);
    w = w.map((v) => v / Z);
    trees.push(t);
    alphas.push(a);
  }
  return { trees, alphas };
}

/** 1-nearest-neighbour prediction */
export function nn1(X: P2[], y: number[], p: P2): number {
  let best = 0;
  let bd = Infinity;
  X.forEach((q, i) => {
    const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return y[best]!;
}
