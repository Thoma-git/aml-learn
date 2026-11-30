import { describe, expect, it } from 'vitest';
import { rng } from '../../src/lib/math/rng';
import { leastSquares, polyDesign, predict, ridgeSolve, RidgeSVD, standardize, dot } from '../../src/lib/math/regression';
import { lassoCD, lambdaMax } from '../../src/lib/math/lasso';
import { biasVariance } from '../../src/lib/math/biasvar';
import { minOnL1Ball, minOnL2Ball, quad, lqBall, type Sym2, type P2 } from '../../src/lib/math/geometry2d';

const close = (a: number, b: number, tol = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(tol);

function data(n: number, p: number, seed = 3, noise = 0.3) {
  const g = rng(seed);
  const w = Array.from({ length: p }, (_, j) => (j % 2 ? -1 : 1) * (1 + j * 0.5));
  const X = Array.from({ length: n }, () => Array.from({ length: p }, () => g.normal()));
  const y = X.map((r) => dot(r, w) + noise * g.normal());
  return { X, y, w };
}

describe('rng', () => {
  it('is reproducible and roughly standard normal', () => {
    const a = rng(42);
    const b = rng(42);
    const xs = Array.from({ length: 20000 }, () => a.normal());
    expect(xs.slice(0, 5)).toEqual(Array.from({ length: 5 }, () => b.normal()));
    const m = xs.reduce((s, v) => s + v, 0) / xs.length;
    const v = xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length;
    close(m, 0, 0.03);
    close(v, 1, 0.04);
  });
});

describe('least squares and ridge', () => {
  it('recovers exact coefficients without noise', () => {
    const { X, w } = data(30, 4, 1, 0);
    const y = X.map((r) => dot(r, w));
    leastSquares(X, y).forEach((v, j) => close(v, w[j]!, 1e-6));
  });
  it('ridge via the SVD equals (XᵀX + λI)⁻¹Xᵀy, and df falls from p to 0', () => {
    const { X, y } = data(25, 5);
    const svd = new RidgeSVD(X, y);
    for (const lambda of [0.01, 1, 10, 100]) {
      const direct = ridgeSolve(X, y, lambda, 0);
      svd.coef(lambda).forEach((v, j) => close(v, direct[j]!, 1e-8));
    }
    close(svd.df(0), 5, 1e-9);
    expect(svd.df(1)).toBeGreaterThan(svd.df(10));
    expect(svd.df(1e9)).toBeLessThan(1e-3);
  });
  it('shrinks small-singular-value directions most', () => {
    const { X, y } = data(25, 5);
    const svd = new RidgeSVD(X, y);
    const s = svd.shrinkage(5);
    for (let j = 1; j < s.length; j++) expect(s[j]!).toBeLessThanOrEqual(s[j - 1]! + 1e-12);
  });
  it('polynomial design spans the same fit regardless of domain scaling', () => {
    const xs = [0, 0.2, 0.4, 0.6, 0.8, 1];
    const ys = xs.map((x) => 1 - 2 * x + 3 * x * x);
    const fit = predict(polyDesign(xs, 2, [0, 1]), leastSquares(polyDesign(xs, 2, [0, 1]), ys));
    fit.forEach((v, i) => close(v, ys[i]!, 1e-8));
  });
});

describe('LASSO', () => {
  // only the first two of six features matter, so a moderate λ must zero out some of the others
  const raw = data(40, 6, 7);
  const ySparse = raw.X.map((r, i) => 2 * r[0]! - 1.5 * r[1]! + 0.3 * (raw.y[i]! - dot(r, raw.w)) / 0.3);
  const { X, y } = standardize(raw.X, ySparse);
  it('is all zero from λmax on', () => {
    expect(lassoCD(X, y, lambdaMax(X, y) * 1.0001).every((b) => b === 0)).toBe(true);
  });
  it('satisfies the KKT (subgradient) conditions', () => {
    const lambda = lambdaMax(X, y) * 0.2;
    const b = lassoCD(X, y, lambda);
    const n = X.length;
    const r = y.map((yi, i) => yi - dot(X[i]!, b));
    for (let j = 0; j < b.length; j++) {
      const g = X.reduce((s, row, i) => s + row[j]! * r[i]!, 0) / n;
      if (b[j] === 0) expect(Math.abs(g)).toBeLessThanOrEqual(lambda + 1e-6);
      else close(g, lambda * Math.sign(b[j]!), 1e-6);
    }
    expect(b.some((v) => v === 0)).toBe(true);
  });
});

describe('bias–variance simulation', () => {
  const f = (x: number) => Math.sin(2 * Math.PI * x);
  const sigma = 0.3;
  const out = biasVariance({ f, sigma, n: 25, degrees: [1, 3, 9], R: 400, seed: 5 });
  it('bias² falls and variance rises with the degree', () => {
    const [d1, d3, d9] = out.results;
    expect(d1!.bias2).toBeGreaterThan(d3!.bias2);
    expect(d9!.variance).toBeGreaterThan(d3!.variance);
  });
  it('matches the directly simulated expected test error at each degree', () => {
    const g = rng(99);
    for (const res of out.results) {
      let mse = 0;
      let count = 0;
      res.fits.forEach((fit) =>
        out.grid.forEach((x, i) => {
          mse += (fit[i]! - (f(x) + sigma * g.normal())) ** 2;
          count++;
        }),
      );
      const total = res.bias2 + res.variance + res.noise;
      expect(Math.abs(mse / count - total) / total).toBeLessThan(0.03);
    }
  });
});

describe('constrained minima in 2-D', () => {
  const A: Sym2 = [
    [2, 0.8],
    [0.8, 1],
  ];
  const brute = (c: P2, inside: (b: P2) => boolean) => {
    let best: P2 = [0, 0];
    let val = Infinity;
    for (let i = -300; i <= 300; i++)
      for (let k = -300; k <= 300; k++) {
        const b: P2 = [i / 100, k / 100];
        if (!inside(b)) continue;
        const q = quad(A, b, c);
        if (q < val) {
          val = q;
          best = b;
        }
      }
    return { best, val };
  };
  it('L1 ball: matches a grid search and lands on a corner for a far-out OLS point', () => {
    const c: P2 = [2.4, 0.4];
    const t = 1;
    const s = minOnL1Ball(A, c, t);
    const { val } = brute(c, (b) => Math.abs(b[0]) + Math.abs(b[1]) <= t + 1e-12);
    expect(quad(A, s, c)).toBeLessThanOrEqual(val + 1e-6);
    close(s[1], 0, 1e-9); // sparse: β₂ = 0
  });
  it('L2 disc: matches a grid search and lies on the circle', () => {
    const c: P2 = [2.4, 0.4];
    const s = minOnL2Ball(A, c, 1);
    close(Math.hypot(s[0], s[1]), 1, 1e-6);
    const { val } = brute(c, (b) => Math.hypot(b[0], b[1]) <= 1 + 1e-12);
    expect(quad(A, s, c)).toBeLessThanOrEqual(val + 1e-4);
  });
  it('Lq ball points satisfy |x|^q + |y|^q = 1', () => {
    for (const q of [0.5, 1, 2, 4]) for (const [x, y] of lqBall(q, 1, 40)) close(Math.abs(x) ** q + Math.abs(y) ** q, 1, 1e-9);
  });
});

describe('M1 inference helpers', async () => {
  const { gibbs, entropy, logAgreement, twoMeansThreshold, covariance2, projectedVariance, principalAxes } = await import('../../src/lib/math/inference');
  it('Gibbs posterior: uniform at β → 0, concentrated on the minimisers as β grows; free energy is a soft minimum', () => {
    const R = [3, 1, 1, 4, 2];
    const flat = gibbs(R, 1e-9).p;
    flat.forEach((v) => close(v, 0.2, 1e-6));
    const sharp = gibbs(R, 60).p;
    close(sharp[1]! + sharp[2]!, 1, 1e-9);
    close(sharp[1]!, 0.5, 1e-9);
    const F = (b: number) => gibbs(R, b).freeEnergy;
    expect(F(0.5)).toBeLessThan(1); // below the minimum risk for finite β
    close(F(200), 1 - Math.log(2) / 200, 1e-9); // two minimisers: F = min R − (log 2)/β
    expect(entropy(flat)).toBeGreaterThan(entropy(sharp));
  });
  it('posterior agreement of identical posteriors is log Σ p²', () => {
    const p = [0.5, 0.25, 0.25];
    close(logAgreement(p, p), Math.log(0.25 + 0.0625 + 0.0625), 1e-12);
  });
  it('2-means puts the threshold between two clear clusters', () => {
    const t = twoMeansThreshold([-2.1, -1.9, -2, 2, 1.8, 2.2]);
    close(t, 0, 1e-9);
  });
  it('PCA in 2-D: the top eigenvector maximises the projected variance', () => {
    const pts: [number, number][] = [[2, 1], [-2, -1], [1, 0.8], [-1, -0.8], [0.3, -0.2], [-0.3, 0.2]];
    const { S } = covariance2(pts);
    const { values, vectors } = principalAxes(S);
    close(projectedVariance(S, vectors[0]), values[0], 1e-9);
    for (let k = 0; k < 36; k++) {
      const a = (k * Math.PI) / 36;
      expect(projectedVariance(S, [Math.cos(a), Math.sin(a)])).toBeLessThanOrEqual(values[0] + 1e-12);
    }
    close(values[0] + values[1], S[0][0] + S[1][1], 1e-12); // trace = total variance
  });
});

describe('M2 estimation helpers', async () => {
  const E = await import('../../src/lib/math/estimation');
  it('Alan’s posterior: mean n/(n+1)·Ȳ + 1/(n+1)·42, variance 1/(n+1)', () => {
    const ys = [44, 45, 43.5, 46, 44.2, 43.9, 45.1, 44.8, 44.4, 45.6];
    const post = E.gaussianPosterior(ys, 42, 1);
    const ybar = E.mean(ys);
    close(post.mean, (10 / 11) * ybar + 42 / 11, 1e-12);
    close(post.var, 1 / 11, 1e-12);
  });
  it('estimator race: mean ≈ 1/n variance, median ≈ π/(2n), first observation ≈ 1', () => {
    const r = E.estimatorRace(50, 4000, 3);
    close(E.variance(r.mean) * 50, 1, 0.08);
    close(E.variance(r.median) * 50, Math.PI / 2, 0.15);
    close(E.variance(r.first), 1, 0.08);
  });
  it('Stein: James–Stein beats the MLE for d ≥ 3, most near 0', () => {
    const near = E.steinMSE(5, 0, 4000, 1);
    const far = E.steinMSE(5, 6, 4000, 1);
    expect(near.js).toBeLessThan(near.mle - 1);
    expect(far.js).toBeLessThan(far.mle);
    close(near.mle, 5, 0.25);
  });
  it('Bayesian linear regression: MAP equals ridge with λ = σ²α', () => {
    const xs = [-1, -0.3, 0.4, 1.2];
    const ys = [-0.8, 0.1, 0.5, 1.4];
    const { m } = E.blrPosterior(xs, ys, 2, 0.25);
    // ridge on [1, x] with λ = σ²α = 0.5: (XᵀX + λI)w = Xᵀy
    const a = 4 + 0.5, b = xs.reduce((s, x) => s + x, 0), d = xs.reduce((s, x) => s + x * x, 0) + 0.5;
    const r0 = ys.reduce((s, y) => s + y, 0), r1 = xs.reduce((s, x, i) => s + x * ys[i]!, 0);
    const det = a * d - b * b;
    close(m[0], (d * r0 - b * r1) / det, 1e-12);
    close(m[1], (-b * r0 + a * r1) / det, 1e-12);
  });
  it('logistic regression: Newton converges on overlapping data (zero gradient) and diverges on separable data', () => {
    const xs = [-2, -1, -0.5, 0.2, 0.4, 1, 1.5, -0.1];
    const ys = [0, 0, 1, 0, 1, 1, 1, 0];
    const fit = E.logisticFit(xs, ys);
    expect(fit.converged).toBe(true);
    const grad = xs.reduce((s, x, i) => s + (E.sigmoid(fit.w * x + fit.b) - ys[i]!) * x, 0);
    close(grad, 0, 1e-8);
    const sep = E.logisticFit([-2, -1, 1, 2], [0, 0, 1, 1]);
    expect(sep.converged).toBe(false);
    expect(E.logisticFit([-2, -1, 1, 2], [0, 0, 1, 1], 0.5).converged).toBe(true);
  });
  it('misspecified Gaussian MLE on exponential data: sandwich covariance [[1, 2], [2, 8]], not the model\'s diag(1, 2)', () => {
    const q = E.seeded(3);
    const n = 200;
    const a: number[] = [];
    const b: number[] = [];
    for (let r = 0; r < 3000; r++) {
      const x = Array.from({ length: n }, () => -Math.log(1 - q.uniform()));
      a.push(Math.sqrt(n) * (E.mean(x) - 1));
      b.push(Math.sqrt(n) * (E.variance(x) - 1));
    }
    const ma = E.mean(a);
    const mb = E.mean(b);
    close(E.variance(a), 1, 0.1);
    close(E.variance(b), 8, 0.8);
    close(a.reduce((s, v, i) => s + (v - ma) * (b[i]! - mb), 0) / a.length, 2, 0.25);
  });
  it('EM never decreases the mixture log-likelihood', () => {
    const g = E.seeded(8);
    const xs = [...Array.from({ length: 40 }, () => -1.5 + 0.6 * g.normal()), ...Array.from({ length: 60 }, () => 1.2 + 0.8 * g.normal())];
    let p = { pi: 0.5, mu1: -0.2, s1: 1, mu2: 0.3, s2: 1 };
    let ll = E.mixLogLik(xs, p);
    for (let k = 0; k < 30; k++) {
      p = E.emStep(xs, p);
      const next = E.mixLogLik(xs, p);
      expect(next).toBeGreaterThanOrEqual(ll - 1e-9);
      ll = next;
    }
    close(Math.min(p.mu1, p.mu2), -1.5, 0.35);
  });
});
