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

/**
 * Ensembles (M3.9–M3.11): points in the unit square, labelled +1 inside a disc of radius r around (0.5, 0.5);
 * a fraction `flip` of the labels is flipped (their indices are returned as `noisy`).
 */
export function discData(n: number, flip: number, seed: number, r = 0.3): { x: [number, number][]; y: number[]; noisy: number[] } {
  const g = rng(seed);
  const x: [number, number][] = [];
  const y: number[] = [];
  const noisy: number[] = [];
  for (let i = 0; i < n; i++) {
    const p: [number, number] = [g.uniform(), g.uniform()];
    let lab = Math.hypot(p[0] - 0.5, p[1] - 0.5) < r ? 1 : -1;
    if (g.uniform() < flip) {
      lab = -lab;
      noisy.push(i);
    }
    x.push(p);
    y.push(lab);
  }
  return { x, y, noisy };
}

/** two interleaved half-moons in the unit square with Gaussian jitter, labels ±1 */
export function moons(n: number, noise: number, seed: number): { x: [number, number][]; y: number[] } {
  const g = rng(seed);
  const x: [number, number][] = [];
  const y: number[] = [];
  for (let i = 0; i < n; i++) {
    const up = i % 2 === 0;
    const t = Math.PI * g.uniform();
    const px = up ? Math.cos(t) : 1 - Math.cos(t);
    const py = up ? Math.sin(t) : 0.5 - Math.sin(t);
    x.push([0.1 + (0.8 * (px + 1)) / 3 + noise * g.normal(), 0.15 + (0.7 * (py + 0.5)) / 1.5 + noise * g.normal()]);
    y.push(up ? 1 : -1);
  }
  return { x, y };
}
