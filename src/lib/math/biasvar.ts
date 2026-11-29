import { rng } from './rng';
import { polyDesign, polyRow, ridgeSolve, dot, type Vec } from './regression';

export interface BiasVarianceInput {
  f: (x: number) => number;
  sigma: number;
  n: number;
  degrees: number[];
  /** number of resampled training sets D */
  R: number;
  seed?: number;
  domain?: [number, number];
  gridSize?: number;
}

export interface DegreeResult {
  degree: number;
  /** fitted curves on the grid, one per training set */
  fits: Vec[];
  /** E_D f̂(x) on the grid */
  mean: Vec;
  /** averages over the grid */
  bias2: number;
  variance: number;
  noise: number;
}

/**
 * Bias–variance by simulation (M3.4): draw R training sets (x ~ uniform, y = f(x) + σε), fit a
 * polynomial of each degree, and average over a grid of test inputs. Training set r uses the same
 * seed for every degree, so moving the degree slider refits the same datasets.
 */
export function biasVariance(inp: BiasVarianceInput): { grid: Vec; results: DegreeResult[] } {
  const { f, sigma, n, degrees, R, seed = 1, domain = [0, 1], gridSize = 101 } = inp;
  const [a, b] = domain;
  const grid = Array.from({ length: gridSize }, (_, i) => a + ((b - a) * i) / (gridSize - 1));
  const sets = Array.from({ length: R }, (_, r) => {
    const g = rng(seed * 7919 + r);
    // stratified inputs: one uniform draw per interval of width 1/n, so no training set leaves a gap
    // that a high-degree polynomial would extrapolate wildly across (that would show up as fake bias)
    const xs = Array.from({ length: n }, (_, i) => a + ((b - a) * (i + g.uniform())) / n);
    const ys = xs.map((x) => f(x) + sigma * g.normal());
    return { xs, ys };
  });
  const results = degrees.map((degree) => {
    const gridRows = grid.map((x) => polyRow(x, degree, domain));
    const fits = sets.map(({ xs, ys }) => {
      const w = ridgeSolve(polyDesign(xs, degree, domain), ys, 0, 1e-9);
      return gridRows.map((row) => dot(row, w));
    });
    const mean = grid.map((_, i) => fits.reduce((s, fit) => s + fit[i]!, 0) / R);
    let bias2 = 0;
    let variance = 0;
    grid.forEach((x, i) => {
      bias2 += (mean[i]! - f(x)) ** 2;
      variance += fits.reduce((s, fit) => s + (fit[i]! - mean[i]!) ** 2, 0) / R;
    });
    return { degree, fits, mean, bias2: bias2 / grid.length, variance: variance / grid.length, noise: sigma * sigma };
  });
  return { grid, results };
}
