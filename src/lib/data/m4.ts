import { rng } from '../math/rng';

/** Seeded synthetic data for module M4 (kernels and Gaussian processes). */

/** M4.1: a continuous target that no polynomial matches exactly (kink at 0) */
export const approxTarget = (x: number) => Math.abs(x) + 0.35 * Math.sin(5 * x);

/** smooth regression target used by the kernel and random-feature widgets */
export const kernelTarget = (x: number) => Math.sin(1.4 * x) + 0.3 * Math.cos(3.1 * x);

/** n noisy observations of kernelTarget on [−3, 3], sorted by x */
export function kernelData(n = 30, sigma = 0.25, seed = 7): { x: number[]; y: number[] } {
  const g = rng(seed);
  const x = Array.from({ length: n }, () => -3 + 6 * g.uniform()).sort((a, b) => a - b);
  return { x, y: x.map((v) => kernelTarget(v) + sigma * g.normal()) };
}

/** the four observations of the hyperparameter-matching example */
export const MATCH_OBS = { x: [-2, -1, 0.5, 2], y: [-0.6, 0.7, 0.4, -0.5] };

/** 14 observations for the evidence example (noise variance 0.04) */
export function evidenceData(seed = 18): { x: number[]; y: number[] } {
  const g = rng(seed);
  const x = Array.from({ length: 14 }, (_, i) => -3 + (6 * (i + 0.2 + 0.6 * g.uniform())) / 14);
  return { x, y: x.map((v) => Math.sin(1.3 * v) + 0.4 * Math.sin(0.5 * v + 1) + 0.2 * g.normal()) };
}

/** M4.11: hidden performance of a controller parameter (unsafe dip at the left edge), the safety threshold, the safe start */
export const safePerformance = (x: number) =>
  0.9 * Math.exp(-((x - 1.6) ** 2) / 0.5) + 0.55 * Math.exp(-((x + 1.2) ** 2) / 0.35) + 0.15 * Math.sin(2.2 * x) + 0.4 - 0.9 * Math.exp(-((x + 3.1) ** 2) / 0.5);
export const SAFE_THRESHOLD = 0.1;
export const SAFE_START = -1.2;
