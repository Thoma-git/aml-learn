/**
 * Small helpers for the M0 refreshers: ultrametric distances from a dendrogram, coin-flip sample spaces and events,
 * numeric convexity checks, and the characteristic function of a Gaussian.
 */

/* ---------- ultrametrics (M0.1) ---------- */

/** a dendrogram: leaves, and merges (a, b) at a height; clusters are named by their leaves */
export interface Merge {
  left: string[];
  right: string[];
  height: number;
}

/** distance of two leaves = height of the first merge that joins them (their lowest common ancestor) */
export function treeDistance(merges: Merge[], a: string, b: string): number {
  if (a === b) return 0;
  for (const m of [...merges].sort((x, y) => x.height - y.height)) {
    const all = [...m.left, ...m.right];
    if (all.includes(a) && all.includes(b)) return m.height;
  }
  return Infinity;
}

/** strong triangle inequality d(x, z) ≤ max(d(x, y), d(y, z)) for all triples */
export function isUltrametric(D: number[][], tol = 1e-12): boolean {
  const n = D.length;
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++)
      for (let z = 0; z < n; z++) if (D[x]![z]! > Math.max(D[x]![y]!, D[y]![z]!) + tol) return false;
  return true;
}

/** ordinary triangle inequality for all triples */
export function isMetric(D: number[][], tol = 1e-12): boolean {
  const n = D.length;
  for (let x = 0; x < n; x++) {
    if (Math.abs(D[x]![x]!) > tol) return false;
    for (let y = 0; y < n; y++) {
      if (D[x]![y]! < -tol || Math.abs(D[x]![y]! - D[y]![x]!) > tol) return false;
      for (let z = 0; z < n; z++) if (D[x]![z]! > D[x]![y]! + D[y]![z]! + tol) return false;
    }
  }
  return true;
}

/** corners of a triangle with the given side lengths (a = |BC|, b = |CA|, c = |AB|), A at the origin, B on the x-axis */
export function triangleFromSides(a: number, b: number, c: number): [number, number][] {
  const x = (b * b + c * c - a * a) / (2 * c);
  const y = Math.sqrt(Math.max(0, b * b - x * x));
  return [
    [0, 0],
    [c, 0],
    [x, y],
  ];
}

/* ---------- coin flips (M0.2) ---------- */

/** all 2ⁿ sequences of n flips, as arrays of 1 (head) and 0 (tail), in binary order */
export const sequences = (n: number): number[][] => Array.from({ length: 2 ** n }, (_, k) => Array.from({ length: n }, (_, i) => (k >> (n - 1 - i)) & 1));

/** weight of one sequence when each flip shows heads with probability p */
export const seqWeight = (s: number[], p: number) => s.reduce((w, h) => w * (h ? p : 1 - p), 1);

/** P(A) = Σ_{ω ∈ A} p(ω) */
export const eventProb = (n: number, inA: (s: number[]) => boolean, p = 0.5) => sequences(n).reduce((t, s) => (inA(s) ? t + seqWeight(s, p) : t), 0);

export const heads = (s: number[]) => s.reduce((a, b) => a + b, 0);

/* ---------- convexity (M0.5) ---------- */

const d1 = (f: (x: number) => number, x: number, h = 1e-5) => (f(x + h) - f(x - h)) / (2 * h);
const d2 = (f: (x: number) => number, x: number, h = 1e-4) => (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
export { d1 as deriv, d2 as deriv2 };

/** largest amount by which the graph rises above the chord between a and b (≤ 0: chord on or above the graph) */
export function chordGap(f: (x: number) => number, a: number, b: number, steps = 200): number {
  let worst = -Infinity;
  for (let k = 1; k < steps; k++) {
    const l = k / steps;
    const x = (1 - l) * a + l * b;
    worst = Math.max(worst, f(x) - ((1 - l) * f(a) + l * f(b)));
  }
  return worst;
}

/** largest amount by which the tangent at x0 rises above the graph on [lo, hi] (≤ 0: tangent on or below) */
export function tangentGap(f: (x: number) => number, x0: number, lo: number, hi: number, steps = 400): number {
  const s = d1(f, x0);
  let worst = -Infinity;
  for (let k = 0; k <= steps; k++) {
    const x = lo + ((hi - lo) * k) / steps;
    worst = Math.max(worst, f(x0) + s * (x - x0) - f(x));
  }
  return worst;
}

/* ---------- Fourier (M0.6) ---------- */

/** characteristic function E[e^{iωX}] of X ~ 𝒩(0, σ²): e^{−σ²ω²/2} (real, since the density is even) */
export const gaussCharFn = (omega: number, sigma: number) => Math.exp(-(sigma * sigma * omega * omega) / 2);

/** ∫ p(x) cos(ωx) dx by the midpoint rule, for the 𝒩(0, σ²) density */
export function gaussCharFnNumeric(omega: number, sigma: number, steps = 2000): number {
  const L = 10 * sigma;
  const h = (2 * L) / steps;
  let s = 0;
  for (let k = 0; k < steps; k++) {
    const x = -L + (k + 0.5) * h;
    s += (Math.exp(-(x * x) / (2 * sigma * sigma)) / (sigma * Math.sqrt(2 * Math.PI))) * Math.cos(omega * x) * h;
  }
  return s;
}
