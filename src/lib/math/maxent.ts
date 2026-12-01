/**
 * M6: entropy, the maximum-entropy (Gibbs) solution for one expectation constraint, the dual of the
 * normalisation-only problem, max-ent coin flips, the Laplace distribution as a Gaussian scale mixture,
 * and the sparse minimum bisection problem with its noisy instances. Natural logarithms throughout.
 */
import { entropy } from './inference';
import type { Rng } from './rng';

export { entropy };

export const bernoulliEntropy = (p: number) => entropy([p, 1 - p]);
/** surprise s(p) = −log p of an outcome with probability p */
export const surprise = (p: number) => (p > 0 ? -Math.log(p) : Infinity);

/** set pᵢ = v and rescale the other entries so that the vector still sums to one */
export function setProbability(p: number[], i: number, v: number): number[] {
  const t = Math.min(1, Math.max(0, v));
  const rest = 1 - p[i]!;
  return p.map((q, j) => {
    if (j === i) return t;
    return rest > 1e-12 ? (q * (1 - t)) / rest : (1 - t) / (p.length - 1);
  });
}

/**
 * Max-ent density on a grid of spacing dx under E[r] = μ: p(x) = exp(−λ r(x)) / Z (log-sum-exp for stability).
 * Returns density values, so Σ p·dx = 1.
 */
export function gibbsGrid(r: number[], dx: number, lambda: number): number[] {
  const e = r.map((v) => -lambda * v);
  const m = Math.max(...e);
  const w = e.map((v) => Math.exp(v - m));
  const z = w.reduce((s, v) => s + v, 0) * dx;
  return w.map((v) => v / z);
}

export const gridMean = (p: number[], f: number[], dx: number) => p.reduce((s, v, i) => s + v * f[i]!, 0) * dx;
/** differential entropy −∫ p log p of a density on a grid */
export const gridEntropy = (p: number[], dx: number) => -p.reduce((s, v) => (v > 0 ? s + v * Math.log(v) : s), 0) * dx;

/**
 * Solve E_λ[r] = μ for the multiplier λ. The mean decreases strictly in λ (its derivative is −Var_λ[r]),
 * so bisection works; null if μ lies outside the range of r.
 */
export function solveLambda(r: number[], dx: number, mu: number, lo = -400, hi = 400): number | null {
  const rmin = Math.min(...r);
  const rmax = Math.max(...r);
  if (!(mu > rmin && mu < rmax)) return null;
  const mean = (l: number) => gridMean(gibbsGrid(r, dx, l), r, dx);
  if (mean(lo) < mu || mean(hi) > mu) return null;
  for (let it = 0; it < 100; it++) {
    const mid = (lo + hi) / 2;
    if (mean(mid) > mu) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Dual function of min Σ pᵢ log pᵢ s.t. Σ pᵢ = 1, pᵢ ≥ 0: θ(λ, α) = −Σᵢ exp(αᵢ − 1 − λ) − λ. Missing αᵢ are 0.
 */
export function entropyDual(n: number, lambda: number, alpha: number[] = []): number {
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.exp((alpha[i] ?? 0) - 1 - lambda);
  return -s - lambda;
}
/** minimiser pᵢ(λ, α) = exp(αᵢ − 1 − λ) of the Lagrangian */
export const dualMinimiser = (n: number, lambda: number, alpha: number[] = []) => Array.from({ length: n }, (_, i) => Math.exp((alpha[i] ?? 0) - 1 - lambda));

/** the 2ⁿ outcomes of n coin flips, as 0/1 vectors in binary order */
export const coinStates = (n: number) => Array.from({ length: 2 ** n }, (_, s) => Array.from({ length: n }, (_, i) => (s >> (n - 1 - i)) & 1));
const heads = (x: number[]) => x.reduce((a, b) => a + b, 0);

/** max-ent distribution with E[(1/n) Σ Xᵢ] = μ: independent flips with P(heads) = μ */
export const maxEntCoins = (n: number, mu: number) => coinStates(n).map((x) => mu ** heads(x) * (1 - mu) ** (n - heads(x)));
/** all coins equal: P(all heads) = μ, P(all tails) = 1 − μ */
export const allOrNothing = (n: number, mu: number) => coinStates(n).map((x) => (heads(x) === n ? mu : heads(x) === 0 ? 1 - mu : 0));
/** only the two head counts next to nμ, uniform over the arrangements within each count */
export function countsOnly(n: number, mu: number): number[] {
  const target = n * mu;
  const lo = Math.min(Math.floor(target), n - 1);
  const wHi = target - lo;
  const binom = (k: number) => {
    let c = 1;
    for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1);
    return c;
  };
  return coinStates(n).map((x) => {
    const k = heads(x);
    if (k === lo) return (1 - wHi) / binom(lo);
    if (k === lo + 1) return wHi / binom(lo + 1);
    return 0;
  });
}
export const meanHeads = (n: number, p: number[]) => coinStates(n).reduce((s, x, i) => s + (p[i]! * heads(x)) / n, 0);

export const gaussPdf = (x: number, s: number) => Math.exp(-(x * x) / (2 * s * s)) / (Math.sqrt(2 * Math.PI) * s);
export const laplacePdf = (x: number, delta: number) => Math.exp(-Math.abs(x) / delta) / (2 * delta);
export const expPdf = (x: number, mu: number) => (x < 0 ? 0 : Math.exp(-x / mu) / mu);

/**
 * Gaussian scale mixture P(x) = ∫ N(x | 0, v) P(v) dv with the max-ent variance density P(v) = e^{−v/(2Δ²)}/(2Δ²)
 * (mean 2Δ²). Substituting v = s² removes the singularity at v = 0; Simpson's rule on s ∈ [0, 12Δ].
 */
export function laplaceMixture(x: number, delta: number, steps = 2000): number {
  const a = 2 * delta * delta;
  const top = 12 * delta;
  const h = top / steps;
  const g = (s: number) => {
    if (s === 0) return x === 0 ? 2 / (a * Math.sqrt(2 * Math.PI)) : 0;
    return ((2 * s) / a) * Math.exp(-s * s / a) * gaussPdf(x, s);
  };
  let sum = g(0) + g(top);
  for (let i = 1; i < steps; i++) sum += (i % 2 ? 4 : 2) * g(i * h);
  return (sum * h) / 3;
}

/* ---------- sparse minimum bisection ---------- */

export interface Bisection {
  T: number[];
  U: number[];
}

/** R(c, G) = Σ_{i∈T, j∈U} W_ij: total weight of the edges between T and U */
export function bisectionCost(W: number[][], c: Bisection): number {
  let s = 0;
  for (const i of c.T) for (const j of c.U) s += W[i]![j]!;
  return s;
}

/** canonical name of a solution: both sets sorted, the set holding the smaller vertex first */
export function bisectionKey(c: Bisection): string {
  const a = [...c.T].sort((x, y) => x - y);
  const b = [...c.U].sort((x, y) => x - y);
  return a[0]! < b[0]! ? `${a.join(',')}|${b.join(',')}` : `${b.join(',')}|${a.join(',')}`;
}

function combinations(items: number[], k: number): number[][] {
  const out: number[][] = [];
  const pick = (start: number, cur: number[]) => {
    if (cur.length === k) {
      out.push([...cur]);
      return;
    }
    for (let i = start; i <= items.length - (k - cur.length); i++) {
      cur.push(items[i]!);
      pick(i + 1, cur);
      cur.pop();
    }
  };
  pick(0, []);
  return out;
}

/** exhaustive search over all disjoint pairs |T| = |U| = k (fine for n ≤ 14, k ≤ 3) */
export function exactBisection(W: number[][], k: number): Bisection & { cost: number } {
  const n = W.length;
  const all = Array.from({ length: n }, (_, i) => i);
  let best: Bisection & { cost: number } = { T: [], U: [], cost: Infinity };
  for (const T of combinations(all, k)) {
    const rest = all.filter((v) => !T.includes(v) && v > T[0]!);
    const toT = all.map((j) => T.reduce((s, i) => s + W[i]![j]!, 0));
    for (const U of combinations(rest, k)) {
      const cost = U.reduce((s, j) => s + toT[j]!, 0);
      if (cost < best.cost) best = { T, U, cost };
    }
  }
  return best;
}

/**
 * Random vertex exchange: start from a random (T, U); repeatedly swap a random vertex of T ∪ U with a random
 * vertex outside both, keeping the swap if the cost drops. Ends in a local minimum that depends on the start.
 */
export function randomExchange(W: number[][], k: number, uniform: () => number, iters = 400): Bisection & { cost: number } {
  const n = W.length;
  const perm = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(uniform() * (i + 1));
    [perm[i], perm[j]] = [perm[j]!, perm[i]!];
  }
  const sel = perm.slice(0, 2 * k);
  const out = perm.slice(2 * k);
  const cost = () => bisectionCost(W, { T: sel.slice(0, k), U: sel.slice(k) });
  let c = cost();
  for (let it = 0; it < iters; it++) {
    const a = Math.floor(uniform() * sel.length);
    const b = Math.floor(uniform() * out.length);
    [sel[a], out[b]] = [out[b]!, sel[a]!];
    const c2 = cost();
    if (c2 < c) c = c2;
    else [sel[a], out[b]] = [out[b]!, sel[a]!];
  }
  return { T: sel.slice(0, k), U: sel.slice(k), cost: c };
}

/** a noisy copy of a weight matrix: W_ij + σ·ε_ij (symmetric, clipped at 0) */
export function noisyWeights(W: number[][], sigma: number, r: Rng): number[][] {
  const n = W.length;
  const X = W.map((row) => [...row]);
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const v = Math.max(0, W[i]![j]! + sigma * r.normal());
      X[i]![j] = v;
      X[j]![i] = v;
    }
  return X;
}
