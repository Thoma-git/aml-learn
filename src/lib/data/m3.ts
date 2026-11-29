import { rng } from '../math/rng';
import type { Mat, Vec } from '../math/regression';

/** Synthetic data for module M3 (seeded, so every reader sees the same figures). */

/** the "truth" f* used throughout M3 */
export const fStar = (x: number) => Math.sin(2 * Math.PI * x);

/** n inputs in [0, 1] and standard-normal noise draws; y = f*(x) + σ·ε is formed by the widget */
export function sineSample(n: number, seed = 11): { xs: Vec; eps: Vec } {
  const g = rng(seed);
  const xs = Array.from({ length: n }, () => g.uniform()).sort((a, b) => a - b);
  return { xs, eps: xs.map(() => g.normal()) };
}

/** M3.2: house size (in 10 m²) → price (arbitrary units), roughly linear */
export function houseSample(): { xs: Vec; ys: Vec } {
  const g = rng(23);
  const xs = [5.5, 6.8, 7.4, 8.9, 9.6, 11.2, 12.5, 13.1, 14.8, 16.0];
  return { xs, ys: xs.map((x) => 0.6 + 0.32 * x + 0.45 * g.normal()) };
}

/** M3.3: fixed design with two correlated features (correlation about 0.6) */
export function correlatedDesign(n = 24, seed = 5): Mat {
  const g = rng(seed);
  return Array.from({ length: n }, () => {
    const a = g.normal();
    const b = 0.6 * a + 0.8 * g.normal();
    return [a, b];
  });
}

export const FEATURE_NAMES = ['x₁', 'x₂', 'x₃', 'x₄', 'x₅', 'x₆', 'x₇', 'x₈'];

/**
 * M3.6–M3.7: eight correlated features, only three of which matter (β = 3, 1.5, 0, 0, 2, 0, 0, 0),
 * so ridge shrinks all coefficients smoothly while LASSO sets some exactly to zero.
 */
export function sparseRegression(n = 80, seed = 41): { X: Mat; y: Vec; beta: Vec } {
  const g = rng(seed);
  const beta = [3, 1.5, 0, 0, 2, 0, 0, 0];
  const X = Array.from({ length: n }, () => {
    const z = g.normal();
    return beta.map(() => 0.5 * z + Math.sqrt(0.75) * g.normal());
  });
  const y = X.map((r) => r.reduce((s, v, j) => s + v * beta[j]!, 0) + 1.5 * g.normal());
  return { X, y, beta };
}
