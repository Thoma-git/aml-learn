import { rng } from '../math/rng';

/**
 * Module M2's two running characters, with seeded synthetic data.
 * Alan estimates the mean shoe size θ₀ of his neighbours, Y ~ 𝒩(θ₀, 1), prior 𝒩(42, 1).
 * Bob predicts his grade from how he spends his time (here one feature: study time).
 */
export const ALAN_PRIOR_MEAN = 42;
/** the true mean the widgets hide from Alan */
export const ALAN_THETA0 = 44;

/** shoe sizes of Alan's first n neighbours (one decimal); a longer list extends a shorter one */
export function alanSizes(n: number, seed = 11): number[] {
  const g = rng(seed);
  return Array.from({ length: n }, () => Math.round((ALAN_THETA0 + g.normal()) * 10) / 10);
}

/** the ten neighbours used throughout M2 */
export const ALAN_TEN = alanSizes(10);

/** Bob's colleagues: study time x (standardised) and grade y relative to the course average */
export const BOB_W: [number, number] = [0.2, 0.7];
export const BOB_SIGMA = 0.45;
export function bobColleagues(n: number, seed = 5): { x: number[]; y: number[] } {
  const g = rng(seed);
  const x: number[] = [];
  const y: number[] = [];
  for (let i = 0; i < n; i++) {
    const xi = -1.6 + 3.2 * g.uniform();
    x.push(xi);
    y.push(BOB_W[0] + BOB_W[1] * xi + BOB_SIGMA * g.normal());
  }
  return { x, y };
}
