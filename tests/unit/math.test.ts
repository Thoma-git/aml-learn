import { describe, expect, it } from 'vitest';
import { rng } from '../../src/lib/math/rng';
import { leastSquares, polyDesign, predict, ridgeSolve, RidgeSVD, standardize, dot } from '../../src/lib/math/regression';
import { lassoCD, lambdaMax } from '../../src/lib/math/lasso';
import { biasVariance } from '../../src/lib/math/biasvar';
import { minOnL1Ball, minOnL2Ball, quad, lqBall, type Sym2, type P2 } from '../../src/lib/math/geometry2d';
import {
  allOrNothing,
  bernoulliEntropy,
  bisectionCost,
  bisectionKey,
  countsOnly,
  dualMinimiser,
  entropy as entropyME,
  entropyDual,
  exactBisection,
  gibbsGrid,
  gridEntropy,
  gridMean,
  laplaceMixture,
  laplacePdf,
  maxEntCoins,
  meanHeads,
  noisyWeights,
  randomExchange,
  setProbability,
  solveLambda,
} from '../../src/lib/math/maxent';
import { DICE, GRAPH_K, GRAPH_W } from '../../src/lib/data/m6';
import { allPaths, dSeparated, descendants, pathStatus } from '../../src/lib/math/causal';
import { bernstein, gaussK1, linearK1, mmd2Biased, mmd2Discrete, mmd2Unbiased, mostCorrelated, permutationTest, quadFeatK1, randomWalks, smoothIndicator } from '../../src/lib/math/mmd';
import { logisticFit2 } from '../../src/lib/math/estimation';
import { GRAPHS, MMD_PRESETS, PHOTOS, cowsCamels } from '../../src/lib/data/m7';
import { Phi, agnosticSampleSize, binomTail, enclosingCircle, finiteSampleSize, majorityError, mass, rectSampleSize, sample2, shattered, strips, thresholdErrors, tightestRect, rectError, vcSampleSize } from '../../src/lib/math/pac';
import { DISTS, TARGET } from '../../src/lib/data/m8';
import { adaRound, avgVariance, bag, bootstrapCounts, bootstrapFractions, fitStump, growTree, optimalWeight, predictTree, stumpPredict, voteError, weightedVariance } from '../../src/lib/math/ensembles';
import { discData, moons } from '../../src/lib/data/m3';
import {
  anneal1D,
  backward,
  bceLogit,
  binom,
  collapse,
  crossEntropy,
  dact,
  forward,
  gradientDescent1D,
  gradientFlowStats,
  inactiveUnits,
  landscape,
  mulCounts,
  nParams,
  numRank,
  randomNet,
  scalarChains,
  sgdStep,
  shallowOut,
  sigmoid,
  singularValues,
  softmax,
  squaredStep,
  trainShallow,
  type Net,
} from '../../src/lib/math/nn';
import { EN6, FLOW_SEED, XOR, deadReluSetup } from '../../src/lib/data/m10';
import { chordGap, deriv2, eventProb, gaussCharFn, gaussCharFnNumeric, heads, isMetric, isUltrametric, sequences, tangentGap, treeDistance, triangleFromSides } from '../../src/lib/math/foundations';
import { EVENTS, FUNCS, LEAVES, MERGES } from '../../src/lib/data/m0';
import { Matrix, inverse } from 'ml-matrix';
import {
  attention,
  avgTwo,
  betaMin,
  cacheSize,
  copyBound,
  entropy,
  generationCost,
  mhaMults,
  mhaWeights,
  oneHead,
  oneWordMove,
  posEncoding,
  posSim,
  randomBlock,
  rotation,
  stackForward,
  transpose,
  twoHeads,
  weightBand,
} from '../../src/lib/math/attention';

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

describe('M4 kernels and Gaussian processes', async () => {
  const G = await import('../../src/lib/math/gp');
  const { Matrix, solve } = await import('ml-matrix');
  it('Cholesky solve agrees with ml-matrix', () => {
    const A = G.gram(G.rbf(0.7), [-1, -0.3, 0.2, 0.9, 1.5]).map((r, i) => r.map((v, j) => v + (i === j ? 0.1 : 0)));
    const b = [1, -2, 0.5, 3, -1];
    const x = G.cholSolve(G.cholesky(A)!, b);
    const ref = solve(new Matrix(A), Matrix.columnVector(b)).to1DArray();
    x.forEach((v, i) => close(v, ref[i]!, 1e-9));
  });
  it('exp(−(x − z)⁴) is not a kernel: cᵀKc ≈ −0.78, smallest eigenvalue ≈ −0.16', () => {
    const k4 = (x: number, z: number) => Math.exp(-((x - z) ** 4));
    const K = G.gram(k4, [-0.5, 0, 0.5]);
    const c = [1, -2, 1];
    close(c.reduce((s, ci, i) => s + ci * K[i]!.reduce((t, v, j) => t + v * c[j]!, 0), 0), 6 - 8 * Math.exp(-1 / 16) + 2 * Math.exp(-1), 1e-12);
    close(G.symEigenvalues(K)[0]!, -0.157, 0.002);
    expect(Math.min(...G.symEigenvalues(G.gram(G.rbf(0.5), Array.from({ length: 15 }, (_, i) => i / 5))))).toBeGreaterThan(-1e-10);
  });
  it('GP mean = kernel ridge with λ = σ_n²; latent variance between 0 and the prior', () => {
    const k = G.rbf(0.8, 1.5);
    const xs = [-2, -1, 0.5, 2];
    const ys = [-0.6, 0.7, 0.4, -0.5];
    const grid = [-3, -1.5, 0, 1, 4];
    const post = G.gpPosterior(k, xs, ys, 0.01, grid);
    G.kernelRidge(k, xs, ys, 0.01, grid).forEach((m, i) => close(m, post.mean[i]!, 1e-9));
    post.varF.forEach((v, i) => expect(v).toBeLessThanOrEqual(k(grid[i]!, grid[i]!) + 1e-12));
    close(post.varF[4]!, 1.5, 0.01);
  });
  it('rank-one update equals batch conditioning; precisions add (QG.19)', () => {
    const k = G.rbf(1, 1);
    const xs = [-1, 0.4];
    const ys = [0.3, -0.2];
    const xt = 1.1;
    const yt = 0.9;
    const sn2 = 0.1;
    const before = G.gpPosterior(k, xs, ys, sn2, [-0.5, xt]);
    const cov = G.gpPosteriorCov(k, xs, sn2, [-0.5, xt]);
    const s = before.varF[1]! + sn2;
    const after = G.gpPosterior(k, [...xs, xt], [...ys, yt], sn2, [-0.5]);
    close(after.mean[0]!, before.mean[0]! + (cov[0]![1]! / s) * (yt - before.mean[1]!), 1e-9);
    close(after.varF[0]!, before.varF[0]! - cov[0]![1]! ** 2 / s, 1e-9);
    // QG.19: prior variance 0.04, noise 0.01, y = 1 → mean 0.8, variance 0.008
    const q = G.gpPosterior(G.rbf(1, 0.04), [0], [1], 0.01, [0]);
    close(q.mean[0]!, 0.8, 1e-7);
    close(q.varF[0]!, 0.008, 1e-7);
  });
  it('information gain: chain rule = set formula; QG.29 and QG.31 numbers', () => {
    const k = G.rbf(1, 1);
    const A = [0, 0.7, 2.5];
    let chain = 0;
    A.forEach((x, t) => {
      const v = G.gpPosterior(k, A.slice(0, t), A.slice(0, t).map(() => 0), 1, [x]).varF[0]!;
      chain += 0.5 * Math.log(1 + v / 1);
    });
    close(chain, G.infoGain(k, A, 1), 1e-9);
    close(G.infoGain(k, [0, 0], 1), 0.5 * Math.log(3), 1e-9);
    close(G.infoGain(k, [0, 100], 1), Math.log(2), 1e-9);
    close(G.infoGain(k, Array.from({ length: 10 }, (_, i) => i * 0.5), 1), 2.41, 0.01);
    close(G.infoGain(k, Array.from({ length: 10 }, () => 0), 1), 0.5 * Math.log(11), 1e-9);
  });
  it('posterior covariance turns negative (QG.25) and greedy gains after one step (QG.28)', () => {
    const k = G.rbf(0.8, 1);
    const pc = (x: number) => G.gpPosteriorCov(k, [-3, -2, 0.5], 0.2, [x, 2.2])[0]![1]!;
    close(pc(-0.1), -0.05, 0.005);
    close(pc(0.5), 0.017, 0.001);
    const k1 = G.rbf(1, 1);
    const O = [-3.6, -2.6, 0, 0.6, 3.6];
    const v = (x: number) => G.gpPosterior(k1, O, O.map(() => 0), 0.05, [x]).varF[0]!;
    close(v(3.2), 0.19, 0.01);
    close(0.5 * Math.log(1 + v(-1.3) / 0.05), 1.24, 0.01);
  });
  it('random Fourier features: kernel error shrinks like 1/√(2Q); feature ridge approaches kernel ridge', () => {
    const errAt = (Q: number) => {
      const om = G.normals(1, Q, 5)[0]!;
      const psi = G.rffMap(om);
      const pts = [-1.5, -0.4, 0.3, 1.2];
      let e = 0;
      const F = pts.map(psi);
      pts.forEach((x, a) => pts.forEach((z, b) => (e += (F[a]!.reduce((s, v, i) => s + v * F[b]![i]!, 0) - Math.exp(-((x - z) ** 2) / 2)) ** 2)));
      return Math.sqrt(e / 16);
    };
    expect(errAt(2000)).toBeLessThan(0.05);
    expect(errAt(2000)).toBeLessThan(errAt(8));
    const xs = [-2, -1.2, -0.3, 0.5, 1.4, 2.1];
    const ys = xs.map((x) => Math.sin(2 * x));
    const exact = G.kernelRidge(G.rbf(1), xs, ys, 0.1, [0, 1]);
    const approx = G.rffRidge(G.rffMap(G.normals(1, 300, 2)[0]!), xs, ys, 0.1, [0, 1]);
    approx.forEach((a, i) => close(a, exact[i]!, 0.1));
  });
  it('log evidence matches the Gaussian density of y', () => {
    const k = G.rbf(1, 1);
    const xs = [0, 1];
    const ys = [0.3, -0.4];
    const C = [[1.1, Math.exp(-0.5)], [Math.exp(-0.5), 1.1]];
    const det = C[0]![0]! * C[1]![1]! - C[0]![1]! ** 2;
    const q = (C[1]![1]! * ys[0]! ** 2 - 2 * C[0]![1]! * ys[0]! * ys[1]! + C[0]![0]! * ys[1]! ** 2) / det;
    close(G.logEvidence(k, xs, ys, 0.1), -0.5 * q - 0.5 * Math.log(det) - Math.log(2 * Math.PI), 1e-9);
  });
});

describe('M5 SVMs', async () => {
  const S = await import('../../src/lib/math/svm');
  const D = await import('../../src/lib/data/m5');
  it('two points by hand: α = 1/4, w = (1/2, 1/2), w₀ = 0', () => {
    const fit = S.smo([[1, 1], [-1, -1]], [1, -1], S.linearKernel, 1e6, 1e-12);
    close(fit.alpha[0]!, 0.25, 1e-6);
    close(fit.alpha[1]!, 0.25, 1e-6);
    close(fit.w[0], 0.5, 1e-6);
    close(fit.w[1], 0.5, 1e-6);
    close(fit.b, 0, 1e-6);
  });
  it('hard margin: KKT holds, width 2/‖w‖ equals the distance between the convex hulls', () => {
    const { x, y } = D.twoClouds(24, 4, 5, 0.5);
    const fit = S.smo(x, y, S.linearKernel, 1e6, 1e-10);
    x.forEach((p, i) => {
      const m = y[i]! * fit.f(p);
      expect(m).toBeGreaterThan(1 - 1e-5);
      if (fit.alpha[i]! > 1e-6) close(m, 1, 1e-5);
    });
    close(fit.alpha.reduce((s, a, i) => s + a * y[i]!, 0), 0, 1e-9);
    const pos = S.convexHull(x.filter((_, i) => y[i] === 1));
    const neg = S.convexHull(x.filter((_, i) => y[i] === -1));
    close(2 / Math.hypot(...fit.w), S.hullDistance(pos, neg), 1e-4);
  });
  it('soft margin: point types follow α (0, free, C)', () => {
    const { x, y } = D.twoClouds(40, 1.6, 6);
    const C = 1;
    const fit = S.smo(x, y, S.linearKernel, C, 1e-8);
    x.forEach((p, i) => {
      const m = y[i]! * fit.f(p);
      const a = fit.alpha[i]!;
      if (a < 1e-7) expect(m).toBeGreaterThan(1 - 1e-4);
      else if (a > C - 1e-7) expect(m).toBeLessThan(1 + 1e-4);
      else close(m, 1, 1e-4);
    });
  });
  it('kernel SVM separates concentric circles', () => {
    const { x, y } = D.circles();
    const fit = S.smo(x, y, S.rbfKernel(1), 10);
    expect(x.filter((p, i) => Math.sign(fit.f(p)) === y[i]).length).toBe(x.length);
  });
  it('ν-SVM: Σα = ν, margin errors ≤ νn ≤ support vectors; infeasible above 2 min(n₊, n₋)/n', () => {
    const { x, y } = D.twoClouds(40, 1.6, 6);
    const n = x.length;
    for (const nu of [0.2, 0.5]) {
      const fit = S.nuSvm(x, y, S.linearKernel, nu)!;
      close(fit.alpha.reduce((s, a) => s + a, 0), nu, 1e-9);
      const errors = x.filter((p, i) => y[i]! * fit.f(p) < fit.rho - 1e-6).length;
      const svs = fit.alpha.filter((a) => a > 1e-9).length;
      expect(errors).toBeLessThanOrEqual(nu * n + 1e-9);
      expect(svs).toBeGreaterThanOrEqual(nu * n - 1e-9);
    }
    expect(S.nuSvm(x, y, S.linearKernel, 1.01)).toBeNull();
  });
  it('perceptron finds a separator; marching squares traces a circle', () => {
    const { x, y } = D.patients();
    const p = S.perceptron(x, y, x.map((_, i) => i));
    x.forEach((q, i) => expect(y[i]! * (p.w[0] * q[0] + p.w[1] * q[1] + p.b)).toBeGreaterThan(0));
    const g = Array.from({ length: 41 }, (_, i) => -2 + i / 10);
    const segs = S.contour(g.map((b) => g.map((a) => a * a + b * b)), g, g, 1);
    segs.forEach(([a]) => close(Math.hypot(...a), 1, 0.01));
    expect(segs.length).toBeGreaterThan(20);
  });
  it('budget allocation: x = a/S, α = S², p* = S² = θ(S²)', () => {
    const a = [1, 2, 3];
    const Ssum = 6;
    const x = a.map((v) => v / Ssum);
    close(a.reduce((s, v, i) => s + (v * v) / x[i]!, 0), 36, 1e-12);
    const theta = (al: number) => 2 * Ssum * Math.sqrt(al) - al;
    close(theta(36), 36, 1e-12);
    expect(theta(30)).toBeLessThan(36);
  });
});

describe('M6: maximum entropy', () => {
  it('entropy of the dice in M6.1', () => {
    const H = DICE.map((d) => entropyME(d.p));
    close(H[0]!, 0, 1e-12);
    close(H[1]!, 1.4286, 1e-4);
    close(H[2]!, 0.486, 1e-3);
    close(H[3]!, Math.log(6), 1e-12);
    close(bernoulliEntropy(0.5), Math.log(2), 1e-12);
  });

  it('setProbability keeps the vector normalised', () => {
    const p = setProbability([0.05, 0.05, 0.1, 0.1, 0.2, 0.5], 5, 0.8);
    close(p.reduce((a, b) => a + b, 0), 1, 1e-12);
    close(p[5]!, 0.8, 1e-12);
    close(p[4]! / p[0]!, 4, 1e-12);
    const q = setProbability([0, 0, 0, 0, 0, 1], 5, 0.4);
    close(q[0]!, 0.12, 1e-12);
  });

  it('dual of the normalisation-only problem: θ(λ*) = −log n, slope = violation, α > 0 lowers θ', () => {
    for (const n of [2, 3, 6, 10]) {
      const ls = Math.log(n) - 1;
      close(entropyDual(n, ls), -Math.log(n), 1e-12);
      close(dualMinimiser(n, ls)[0]!, 1 / n, 1e-12);
      for (const l of [-0.5, 0.3, 2]) {
        expect(entropyDual(n, l)).toBeLessThanOrEqual(-Math.log(n) + 1e-12);
        const h = 1e-6;
        const slope = (entropyDual(n, l + h) - entropyDual(n, l - h)) / (2 * h);
        close(slope, dualMinimiser(n, l).reduce((a, b) => a + b, 0) - 1, 1e-6);
        expect(entropyDual(n, l, [0.5])).toBeLessThan(entropyDual(n, l));
      }
    }
  });

  it('max-ent coins match the constraint and beat the alternatives', () => {
    for (const mu of [0.1, 0.25, 0.6]) {
      const me = maxEntCoins(3, mu);
      for (const p of [me, allOrNothing(3, mu), countsOnly(3, mu)]) {
        close(p.reduce((a, b) => a + b, 0), 1, 1e-12);
        close(meanHeads(3, p), mu, 1e-12);
      }
      expect(entropyME(me)).toBeGreaterThan(entropyME(allOrNothing(3, mu)));
      expect(entropyME(me)).toBeGreaterThan(entropyME(countsOnly(3, mu)));
      close(entropyME(me), 3 * bernoulliEntropy(mu), 1e-12);
    }
    close(entropyME(allOrNothing(3, 0.25)), Math.log(4) - 0.75 * Math.log(3), 1e-12);
  });

  it('solveLambda: exponential on [0, L] for r(x) = x and λ = 0 at the uniform mean', () => {
    const dx = 0.005;
    const xs = Array.from({ length: 6001 }, (_, i) => i * dx);
    const r = xs;
    const mu = 1.5;
    const l = solveLambda(r, dx, mu)!;
    close(l, 1 / mu, 2e-3);
    const p = gibbsGrid(r, dx, l);
    close(gridMean(p, r, dx), mu, 1e-6);
    close(gridEntropy(p, dx), 1 + Math.log(mu), 5e-3);
    close(solveLambda(r, dx, 15)!, 0, 1e-6);
    expect(solveLambda(r, dx, -1)).toBeNull();
  });

  it('Gaussian scale mixture with exponential variance is Laplace', () => {
    for (const d of [0.5, 1, 2]) for (const x of [0, 0.3, 1, 3]) close(laplaceMixture(x, d), laplacePdf(x, d), 1e-4);
  });

  it('sparse minimum bisection: exact search, keys and the heuristic', () => {
    const best = exactBisection(GRAPH_W, GRAPH_K);
    close(bisectionCost(GRAPH_W, best), best.cost, 1e-12);
    expect(bisectionKey(best)).toBe('0,1,2|6,7,8');
    expect(bisectionKey({ T: [8, 7, 6], U: [2, 0, 1] })).toBe('0,1,2|6,7,8');
    const r = rng(3);
    for (let i = 0; i < 20; i++) {
      const c = randomExchange(GRAPH_W, GRAPH_K, r.uniform, 300);
      expect(c.cost).toBeGreaterThanOrEqual(best.cost - 1e-12);
      expect(new Set([...c.T, ...c.U]).size).toBe(2 * GRAPH_K);
    }
    const X = noisyWeights(GRAPH_W, 0.05, rng(4));
    for (let i = 0; i < 12; i++) {
      close(X[i]![i]!, 0, 1e-12);
      for (let j = 0; j < 12; j++) expect(X[i]![j]).toBe(X[j]![i]);
    }
  });
});

describe('M7: causality and MMD', () => {
  const ds = (id: string, a: string, b: string, z: string[]) => dSeparated(GRAPHS[id]!.g, a, b, z);

  it('d-separation reproduces the warm-up answers', () => {
    for (const id of ['chain', 'fork']) {
      expect(ds(id, 'A', 'C', [])).toBe(false);
      expect(ds(id, 'A', 'C', ['B'])).toBe(true);
    }
    expect(ds('collider', 'A', 'C', [])).toBe(true);
    expect(ds('collider', 'A', 'C', ['B'])).toBe(false);
    expect(ds('colliderChild', 'A', 'C', [])).toBe(true);
    expect(ds('colliderChild', 'A', 'C', ['B'])).toBe(false);
    expect(ds('colliderChild', 'A', 'C', ['D'])).toBe(false);
    expect(allPaths(GRAPHS.colliderChild!.g, 'A', 'C')).toEqual([['A', 'B', 'C']]);
    expect(ds('diamond', 'B', 'C', [])).toBe(false);
    expect(ds('diamond', 'B', 'C', ['A'])).toBe(true);
    expect(ds('diamond', 'B', 'C', ['A', 'D'])).toBe(false);
    expect(allPaths(GRAPHS.threePaths!.g, 'A', 'B')).toHaveLength(3);
    expect(ds('threePaths', 'A', 'B', [])).toBe(false);
    expect(ds('threePaths', 'A', 'B', ['U'])).toBe(true);
    expect(ds('threePaths', 'A', 'B', ['U', 'D'])).toBe(false);
    expect(ds('threePaths', 'A', 'B', ['U', 'E'])).toBe(false);
    expect(ds('descendant', 'A', 'D', [])).toBe(true);
    expect(ds('descendant', 'A', 'D', ['E'])).toBe(false);
  });

  it('pathStatus names the blocking triple and the descendant that opens a collider', () => {
    const g = GRAPHS.colliderChild!.g;
    const st = pathStatus(g, ['A', 'B', 'C'], new Set(['D']));
    expect(st.open).toBe(true);
    expect(st.triples[0]).toMatchObject({ node: 'B', kind: 'collider', openedBy: 'D' });
    expect(pathStatus(GRAPHS.fork!.g, ['A', 'B', 'C'], new Set(['B'])).triples[0]).toMatchObject({ kind: 'fork', blocked: true });
    expect([...descendants(GRAPHS.cancer!.g, 'City')].sort()).toEqual(['CO2', 'Cancer', 'Location']);
  });

  it('the invariance conditions: condition on Y when anti-causal, not when causal', () => {
    expect(ds('antiCausalUS', 'Xw', 'W', ['S'])).toBe(false);
    expect(ds('antiCausalUS', 'Xw', 'W', ['S', 'Y'])).toBe(true);
    expect(ds('causalU', 'Xw', 'W', [])).toBe(true);
    expect(ds('causalU', 'Xw', 'W', ['Y'])).toBe(false);
    expect(ds('sessionA', 'Xw', 'W', [])).toBe(true);
    expect(ds('sessionA', 'Xw', 'W', ['Y'])).toBe(true);
    expect(ds('recruitB', 'Xw', 'W', [])).toBe(true);
    expect(ds('recruitB', 'Xw', 'W', ['Y'])).toBe(false);
    expect(ds('e53', 'Y', 'W', [])).toBe(false);
    expect(ds('e53', 'Xw', 'W', [])).toBe(true);
    const noB = { ...GRAPHS.e53!.g, edges: GRAPHS.e53!.g.edges.filter(([a, b]) => !(a === 'Xwy' && b === 'Y')) };
    expect(dSeparated(noB, 'Y', 'W', [])).toBe(true);
  });

  it('MMD estimates: the linear-kernel example and identical samples', () => {
    close(mmd2Unbiased([0, 1], [2, 3], linearK1), 3.5, 1e-12);
    close(mmd2Biased([0, 1], [2, 3], linearK1), 4, 1e-12);
    close(mmd2Unbiased([0, 1], [0, 1], linearK1), -0.5, 1e-12);
  });

  it('what the kernel sees: weak kernels miss the preset differences, the Gaussian does not', () => {
    const [coin, moments] = MMD_PRESETS;
    close(mmd2Discrete(coin!.p, coin!.q, linearK1), 0, 1e-12);
    close(mmd2Discrete(moments!.p, moments!.q, quadFeatK1), 0, 1e-12);
    close(mmd2Discrete(coin!.p, coin!.q, gaussK1(1)), 0.3546, 1e-4);
    const m2 = mmd2Discrete(moments!.p, moments!.q, gaussK1(1));
    expect(m2).toBeGreaterThan(0.004);
    expect(m2).toBeLessThan(0.006);
  });

  it('permutation test: small p-value for shifted samples, uniform-ish for equal ones', () => {
    const r = rng(5);
    const xs = Array.from({ length: 30 }, () => r.normal());
    const ys = Array.from({ length: 30 }, () => 1 + r.normal());
    expect(permutationTest(xs, ys, gaussK1(1), 200, rng(6)).pValue).toBeLessThan(0.02);
    const zs = Array.from({ length: 30 }, () => r.normal());
    expect(permutationTest(xs, zs, gaussK1(1), 200, rng(7)).pValue).toBeGreaterThan(0.05);
  });

  it('the MMD penalty example: split vs naive penalties with the linear kernel', () => {
    const meanOf = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    const yawn = (y: number) => y;
    const phoneWed = (y: number) => y;
    const naive = (fw: number[], ff: number[]) => (meanOf(fw) - meanOf(ff)) ** 2;
    close(naive(PHOTOS.wed.map(yawn), PHOTOS.fri.map(yawn)), 0.36, 1e-12);
    close(naive(PHOTOS.wed.map(phoneWed), PHOTOS.fri.map(() => 1)), 0.64, 1e-12);
    close(0.5 / 0.36, 1.3889, 1e-4);
  });

  it('cows and camels: the shortcut boundary tilts, counterexamples straighten it', () => {
    const d0 = cowsCamels(40, 0, 3);
    const f0 = logisticFit2(d0.pts, d0.y, 0.1);
    expect(Math.abs(f0.w[1])).toBeGreaterThan(0.5 * Math.abs(f0.w[0]));
    const d1 = cowsCamels(40, 0.5, 3);
    const f1 = logisticFit2(d1.pts, d1.y, 0.1);
    expect(Math.abs(f1.w[1])).toBeLessThan(0.2 * Math.abs(f1.w[0]));
  });

  it('random walks correlate by chance; Bernstein and the smoothed indicator converge', () => {
    const w = randomWalks(60, 12, rng(11));
    expect(Math.abs(mostCorrelated(w).r)).toBeGreaterThan(0.9);
    const f = (t: number) => Math.abs(t - 0.4);
    expect(Math.abs(bernstein(f, 400, 0.4) - f(0.4))).toBeLessThan(Math.abs(bernstein(f, 4, 0.4) - f(0.4)));
    close(bernstein(f, 40, 0), f(0), 1e-12);
    const s = smoothIndicator(0.3, 0.6, 0.05);
    close(s(0.3), 0.5, 1e-12);
    close(s(0.45), 1, 1e-12);
    close(s(0.2), 0, 1e-12);
    close(s(0.275), 0.25, 1e-12);
  });
});

describe('M8: PAC learning', () => {
  it('sample sizes match the worked numbers', () => {
    expect(rectSampleSize(0.1, 0.05)).toBe(176);
    expect(rectSampleSize(0.01, 0.01)).toBe(2397);
    expect(4 * (1 - 0.025) ** 176).toBeLessThan(0.05);
    expect(Math.ceil(finiteSampleSize(20 * Math.LN2, 0.05, 0.01))).toBe(370);
    expect(Math.ceil(finiteSampleSize(40 * Math.LN2, 0.05, 0.01))).toBe(647);
    expect(Math.ceil(agnosticSampleSize(Math.log(1000), 0.1, 0.05))).toBe(2120);
    expect(Math.ceil((1 / (2 * 0.01)) * Math.log(40000))).toBe(530);
    const n = vcSampleSize(4, 0.1, 0.05);
    expect(n).toBeGreaterThan(165000);
    expect(n).toBeLessThan(175000);
  });

  it('strips have mass ε/4 and the tightest rectangle errs inside R', () => {
    close(Phi(0), 0.5, 1e-7);
    close(Phi(1.96), 0.975, 1e-4);
    for (const k of Object.keys(DISTS)) {
      const d = DISTS[k]!.d;
      const s = strips(d, TARGET, 0.1)!;
      for (const t of [s.upper, s.lower, s.left, s.right]) close(mass(d, t), 0.025, 1e-6);
      const pts = sample2(d, 200, rng(4));
      const hat = tightestRect(pts, TARGET)!;
      expect(hat.x0).toBeGreaterThanOrEqual(TARGET.x0);
      expect(hat.y1).toBeLessThanOrEqual(TARGET.y1);
      expect(rectError(d, TARGET, hat)).toBeGreaterThanOrEqual(0);
    }
    expect(strips(DISTS.uniform!.d, TARGET, 0.5)).toBeNull();
  });

  it('the counterexample to the course exponent in the finite ERM bound', () => {
    const p = binomTail(1000, 0.44975, 501);
    expect(p).toBeGreaterThan(5e-4);
    expect(p).toBeLessThan(8e-4);
    expect(p).toBeGreaterThan(4 * Math.exp(-20));
    expect(p).toBeLessThan(4 * Math.exp(-5));
  });

  it('majority votes of weak learners', () => {
    close(majorityError(5, 0.4), 0.317, 1e-3);
    close(majorityError(25, 0.4), 0.154, 1e-3);
    close(majorityError(101, 0.4), 0.021, 1e-3);
    close(majorityError(101, 0.4, 1), 0.4, 1e-12);
  });

  it('threshold errors agree with brute force', () => {
    const r = rng(12);
    const xs = Array.from({ length: 300 }, () => r.uniform());
    const ys = xs.map((x) => (r.uniform() < (x > 0.4 ? 0.8 : 0.2) ? 1 : 0));
    const grid = Array.from({ length: 41 }, (_, k) => k / 40);
    const fast = thresholdErrors(xs, ys, grid);
    grid.forEach((t, k) => close(fast[k]!, xs.reduce((s, x, i) => s + ((x >= t ? 1 : 0) !== ys[i] ? 1 : 0), 0) / xs.length, 1e-12));
  });

  it('VC dimensions of the four classes', () => {
    expect(shattered('threshold', [[0.5, 0]])).toBe(true);
    expect(shattered('threshold', [[0.3, 0], [0.7, 0]])).toBe(false);
    expect(shattered('interval', [[0.3, 0], [0.7, 0]])).toBe(true);
    expect(shattered('interval', [[0.2, 0], [0.5, 0], [0.8, 0]])).toBe(false);
    expect(shattered('rectangle', [[0.2, 0.5], [0.8, 0.5], [0.5, 0.82], [0.5, 0.18]])).toBe(true);
    expect(shattered('rectangle', [[0.2, 0.5], [0.8, 0.5], [0.5, 0.82], [0.5, 0.18], [0.55, 0.45]])).toBe(false);
    expect(shattered('rectangle', [[0.2, 0.5], [0.5, 0.5], [0.8, 0.5]])).toBe(false);
    expect(shattered('halfplane', [[0.2, 0.25], [0.8, 0.25], [0.5, 0.8]])).toBe(true);
    expect(shattered('halfplane', [[0.25, 0.25], [0.75, 0.75], [0.25, 0.75], [0.75, 0.25]])).toBe(false);
  });

  it('smallest enclosing circle', () => {
    const c = enclosingCircle([[0, 0], [2, 0], [1, 1], [1, 0.2]])!;
    close(c.r, 1, 1e-9);
    const d = enclosingCircle([[0, 0], [1, 0], [0.5, 0.8]])!;
    for (const p of [[0, 0], [1, 0], [0.5, 0.8]] as [number, number][]) expect(Math.hypot(p[0] - d.c[0], p[1] - d.c[1])).toBeLessThanOrEqual(d.r + 1e-9);
  });
});

describe('Ensembles: averaging, bagging, boosting', () => {
  it('variance of an average and the optimal weights of two estimators', () => {
    close(avgVariance(10, 0.5), 0.55, 1e-12);
    close(avgVariance(7, 0), 1 / 7, 1e-12);
    close(avgVariance(7, 1), 1, 1e-12);
    const o = optimalWeight(1, 4, 1.5);
    close(o.v, 1.25, 1e-12);
    close(o.V, 0.875, 1e-12);
    close(weightedVariance(0.5, 1, 4, 1.5), 2, 1e-12);
    close(weightedVariance(o.v, 1, 4, 1.5), 0.875, 1e-12);
    const sym = optimalWeight(2, 2, 0.6);
    close(sym.v, 0.5, 1e-12);
    close(sym.V, avgVariance(2, 0.3, 2), 1e-12);
  });

  it('bootstrap fractions and the majority vote with correlated errors', () => {
    const f = bootstrapFractions(1e6);
    close(f.never, Math.exp(-1), 1e-6);
    close(f.once, Math.exp(-1), 1e-6);
    const c = bootstrapCounts(5000, rng(2));
    close(c.reduce((a, b) => a + b, 0), 5000, 1e-12);
    close(c.filter((v) => v === 0).length / 5000, Math.exp(-1), 0.02);
    close(voteError(3, 0.2, 0), 0.104, 1e-12);
    close(voteError(3, 0.2, 0.25), 0.128, 1e-12);
    close(voteError(3, 0.2, 0.5), 0.152, 1e-12);
    close(voteError(201, 0.2, 0.25), 0.05, 1e-6);
  });

  it('a full-depth tree fits separable data; bagging and forests vote', () => {
    const d = moons(80, 0.03, 3);
    const t = growTree(d.x, d.y, null, { maxDepth: 30 });
    expect(d.x.every((p, i) => predictTree(t, p) === d.y[i])).toBe(true);
    const bg = bag(d.x, d.y, 5, { maxDepth: 30, mtry: 1 }, rng(1));
    expect(bg.trees).toHaveLength(5);
    expect(bg.counts[0]!.reduce((a, b) => a + b, 0)).toBe(80);
  });

  it('AdaBoost: the coin-flip property, Z, the training-error bound and label noise', () => {
    const d = discData(50, 0, 4);
    let w = d.x.map(() => 1 / 50);
    let prodZ = 1;
    const F = d.x.map(() => 0);
    for (let b = 0; b < 15; b++) {
      const r = adaRound(d.x, d.y, w);
      close(r.Z, 2 * Math.sqrt(r.eps * (1 - r.eps)), 1e-9);
      const half = d.x.reduce((s, p, i) => s + (stumpPredict(r.stump, p) !== d.y[i] ? r.w[i]! : 0), 0);
      close(half, 0.5, 1e-9);
      prodZ *= r.Z;
      d.x.forEach((p, i) => (F[i] = F[i]! + r.alpha * stumpPredict(r.stump, p)));
      const err = F.filter((v, i) => Math.sign(v) !== d.y[i]).length / 50;
      const expLoss = F.reduce((s, v, i) => s + Math.exp(-d.y[i]! * v), 0) / 50;
      close(expLoss, prodZ, 1e-9);
      expect(err).toBeLessThanOrEqual(prodZ + 1e-12);
      w = r.w;
    }
    // label noise: five rounds with ε = 0.2 give a weight ratio 2^10
    const a = 0.5 * Math.log(0.8 / 0.2);
    close(Math.exp(2 * 5 * a), 1024, 1e-9);
    // stump on a single threshold problem
    const st = fitStump([[0.1, 0], [0.2, 0], [0.8, 0], [0.9, 0]], [-1, -1, 1, 1], [0.25, 0.25, 0.25, 0.25]);
    close(st.err, 0, 1e-12);
  });
});

describe('M10: neural networks', () => {
  it('EN.6: one forward pass, backward pass and gradient step on the 2–2–1 ReLU network', () => {
    const { f, g, loss } = squaredStep(EN6.net, EN6.x, [EN6.y]);
    expect(f.alpha[0]).toEqual([-1, 1.5]);
    expect(f.z[1]).toEqual([0, 1.5]);
    close(f.z[2]![0]!, 2);
    close(loss, 0.5);
    expect(g.delta[1]).toEqual([1]);
    expect(g.gW[1]).toEqual([[0, 1.5]]);
    expect(g.gb[1]).toEqual([1]);
    expect(g.delta[0]).toEqual([0, 1]);
    expect(g.gW[0]).toEqual([
      [0, 0],
      [1, 2],
    ]);
    const next = sgdStep(EN6.net, g, EN6.eta);
    next.W[0]!.flat().forEach((v, i) => close(v, [1, -1, 0.4, 0.8][i]!, 1e-12));
    next.b[0]!.forEach((v, i) => close(v, [0, -1.1][i]!, 1e-12));
    next.W[1]![0]!.forEach((v, i) => close(v, [2, 0.85][i]!, 1e-12));
    close(next.b[1]![0]!, 0.4, 1e-12);
    const after = squaredStep(next, EN6.x, [EN6.y]);
    close(after.f.z[2]![0]!, 1.165, 1e-12);
    close(after.loss, 0.0136125, 1e-9);
  });

  it('backpropagation matches finite differences (E6.4: sigmoid network, cross-entropy, δ_L = z_L − y)', () => {
    const net = randomNet([3, 4, 3, 1], ['sigmoid', 'sigmoid', 'sigmoid'], 5, 0.5);
    const x = [0.3, -1.2, 0.8];
    const y = 1;
    const lossOf = (n: Net) => {
      const z = forward(n, x).z[3]![0]!;
      return -(y * Math.log(z) + (1 - y) * Math.log(1 - z));
    };
    const f = forward(net, x);
    const zL = f.z[3]![0]!;
    const g = backward(net, f, [(zL - y) / (zL * (1 - zL))]);
    close(g.delta[2]![0]!, zL - y, 1e-12);
    // recursion with σ′ written through z: δ_i = z_i ⊙ (1 − z_i) ⊙ (W_{i+1}ᵀδ_{i+1})
    const back = net.W[2]![0]!.map((w) => w * g.delta[2]![0]!);
    g.delta[1]!.forEach((d, k) => close(d, f.z[2]![k]! * (1 - f.z[2]![k]!) * back[k]!, 1e-12));
    const h = 1e-6;
    net.W.forEach((W, i) =>
      W.forEach((row, j) =>
        row.forEach((_, k) => {
          const up = structuredClone(net);
          const dn = structuredClone(net);
          up.W[i]![j]![k]! += h;
          dn.W[i]![j]![k]! -= h;
          close((lossOf(up) - lossOf(dn)) / (2 * h), g.gW[i]![j]![k]!, 1e-7);
        }),
      ),
    );
    net.b.forEach((b, i) =>
      b.forEach((_, j) => {
        const up = structuredClone(net);
        const dn = structuredClone(net);
        up.b[i]![j]! += h;
        dn.b[i]![j]! -= h;
        close((lossOf(up) - lossOf(dn)) / (2 * h), g.gb[i]![j]!, 1e-7);
      }),
    );
  });

  it('counts parameters and multiplications', () => {
    expect(nParams([2, 2, 1])).toBe(9);
    expect(mulCounts([2, 2, 1])).toEqual({ forward: 6, backward: 8, finiteDiff: 54 });
    const big = mulCounts([784, 100, 10]);
    expect(big.forward).toBe(79400);
    expect(big.backward).toBe(80400);
    expect(big.backward).toBeLessThanOrEqual(2 * big.forward);
  });

  it('linear layers collapse to one affine map of rank at most the narrowest width (M10.1)', () => {
    const net = randomNet([10, 3, 7, 10], ['id', 'id', 'id'], 2);
    const { W, b } = collapse(net);
    const x = Array.from({ length: 10 }, (_, i) => Math.sin(i + 1));
    const direct = forward(net, x).z[3]!;
    direct.forEach((v, j) => close(v, W[j]!.reduce((s, w, k) => s + w * x[k]!, 0) + b[j]!, 1e-10));
    expect(numRank(singularValues(W))).toBe(3);
    expect(numRank(singularValues(collapse(randomNet([100, 5, 100], ['id', 'id'], 4)).W))).toBe(5);
  });

  it('EN.7: with linear hidden units and no constants, the output for −2x equals the output for x when it is ½', () => {
    const net = randomNet([3, 4, 1], ['id', 'id'], 6, 0);
    const { W } = collapse(net);
    // choose x on the plane vᵀx = 0
    const v = W[0]!;
    const x = [v[1]!, -v[0]!, 0];
    const out = (u: number[]) => sigmoid(forward(net, u).z[2]![0]!);
    close(out(x), 0.5, 1e-12);
    close(out(x.map((t) => -2 * t)), 0.5, 1e-12);
  });

  it('EN.10: two hidden step units separate XOR, a single line cannot', () => {
    const net: Net = {
      W: [
        [
          [1, -1],
          [-1, 1],
        ],
        [[1, 1]],
      ],
      b: [[-1, -1], [-0.5]],
      acts: ['step', 'id'],
    };
    const table = XOR.map((p) => ({ z: forward(net, p.x).z[1], y: forward(net, p.x).z[2]![0]!, cls: p.cls }));
    expect(table.map((t) => t.z)).toEqual([
      [0, 0],
      [0, 0],
      [1, 0],
      [0, 1],
    ]);
    table.forEach((t) => expect(t.y >= 0 ? 'B' : 'A').toBe(t.cls));
    // no line: a grid search over directions and offsets never gets all four right
    let best = 0;
    for (let a = 0; a < 360; a += 1)
      for (let b = -2; b <= 2; b += 0.02) {
        const w = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
        best = Math.max(best, XOR.filter((p) => (w[0]! * p.x[0] + w[1]! * p.x[1] + b >= 0 ? 'B' : 'A') === p.cls).length);
      }
    expect(best).toBe(3);
  });

  it('E6.5: output units, losses and error signals', () => {
    // sigmoid + cross-entropy vs squared loss at α = −5, y = 1
    const z = sigmoid(-5);
    close(z, 0.0067, 1e-4);
    close(z - 1, -0.993, 1e-3);
    close((z - 1) * z * (1 - z), -0.0066, 1e-4);
    close(1 / (z * (1 - z)), 150, 1);
    // derivative of the stable BCE in α is z − y
    const h = 1e-6;
    for (const a of [-3, 0.4, 2])
      for (const y of [0, 1]) close((bceLogit(a + h, y) - bceLogit(a - h, y)) / (2 * h), sigmoid(a) - y, 1e-7);
    // softmax + cross-entropy: ∂ℒ/∂α = p − y
    const a = [1.2, -0.3, 0.5];
    const p = softmax(a);
    close(p.reduce((s, v) => s + v, 0), 1, 1e-12);
    a.forEach((_, j) => {
      const up = [...a];
      const dn = [...a];
      up[j]! += h;
      dn[j]! -= h;
      close((crossEntropy(up, 1) - crossEntropy(dn, 1)) / (2 * h), p[j]! - (j === 1 ? 1 : 0), 1e-7);
    });
    // labels ±1: h = tanh(α/2) = 2σ(α) − 1 and ∂ℒ/∂α = (h − y)/2 for one example
    for (const al of [-2, 0.3, 1.7]) {
      close(Math.tanh(al / 2), 2 * sigmoid(al) - 1, 1e-12);
      for (const y of [-1, 1]) {
        const L = (t: number) => {
          const hh = Math.tanh(t / 2);
          return -0.5 * ((1 + y) * Math.log(1 + hh) + (1 - y) * Math.log(1 - hh)) + Math.log(2);
        };
        close((L(al + h) - L(al - h)) / (2 * h), (Math.tanh(al / 2) - y) / 2, 1e-7);
      }
    }
  });

  it('E6.6: derivative maxima, the sigmoid chain and the residual chain', () => {
    const grid = Array.from({ length: 4001 }, (_, i) => -10 + i * 0.005);
    close(Math.max(...grid.map((a) => dact('sigmoid', a))), 0.25, 1e-9);
    close(Math.max(...grid.map((a) => dact('tanh', a))), 1, 1e-9);
    close(4 ** -10, 9.5e-7, 1e-8);
    close(4 ** -9, 3.8e-6, 1e-7);
    close(dact('sigmoid', 1), 0.2, 0.004);
    close(10 * dact('sigmoid', 10), 4.5e-4, 1e-5);
    const r = rng(3);
    const b = Array.from({ length: 12 }, () => r.normal());
    const { plain, res } = scalarChains(b);
    plain.forEach((v, i) => expect(v).toBeLessThanOrEqual(0.25 ** (i + 1) + 1e-15));
    res.forEach((v, i) => {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(1.25 ** (i + 1) + 1e-12);
    });
    expect([0, 1, 2, 3].map((k) => binom(3, k))).toEqual([1, 3, 3, 1]);
    for (let L = 1; L <= 8; L++) expect(Array.from({ length: L + 1 }, (_, k) => binom(L, k)).reduce((s, v) => s + v, 0)).toBe(2 ** L);
  });

  it('gradient flow at L = 10, width 64: about 0.0002 % (sigmoid), 26 % (tanh), 91 % (ReLU)', () => {
    const at1 = (act: 'sigmoid' | 'tanh' | 'relu') => gradientFlowStats({ act, depth: 10, width: 64, scale: 1, seed: FLOW_SEED, trials: 8 }).share[0]!;
    const s = at1('sigmoid');
    expect(s).toBeGreaterThan(1e-6);
    expect(s).toBeLessThan(3e-6);
    close(at1('tanh'), 0.26, 0.01);
    close(at1('relu'), 0.91, 0.01);
    // residual blocks keep the share from collapsing
    expect(gradientFlowStats({ act: 'sigmoid', depth: 10, width: 64, scale: 1, residual: true, seed: FLOW_SEED, trials: 8 }).share[0]!).toBeGreaterThan(1);
  });

  it('dead ReLUs: once inactive on every training point, a unit never changes; leaky ReLU keeps learning', () => {
    const D = deadReluSetup();
    expect(inactiveUnits(D.net, D.xs).filter(Boolean).length).toBe(3);
    const relu = trainShallow(D.net, 'relu', D.xs, D.ys, 0.4, 200);
    const leaky = trainShallow(D.net, 'leaky', D.xs, D.ys, 0.4, 200);
    for (let k = 1; k < relu.length; k++) {
      const before = inactiveUnits(relu[k - 1]!, D.xs);
      const now = inactiveUnits(relu[k]!, D.xs);
      before.forEach((dead, j) => {
        if (dead) {
          expect(now[j]).toBe(true);
          expect(relu[k]!.w[j]).toBe(relu[k - 1]!.w[j]);
          expect(relu[k]!.c[j]).toBe(relu[k - 1]!.c[j]);
          expect(relu[k]!.v[j]).toBe(relu[k - 1]!.v[j]);
        }
      });
    }
    const loss = (n: (typeof relu)[number], f: 'relu' | 'leaky') => D.xs.reduce((s, x, i) => s + (shallowOut(n, f, x) - D.ys[i]!) ** 2, 0) / (2 * D.xs.length);
    expect(inactiveUnits(relu[200]!, D.xs).filter(Boolean).length).toBeGreaterThanOrEqual(15);
    expect(loss(leaky[200]!, 'leaky')).toBeLessThan(loss(relu[200]!, 'relu'));
    // small steps kill no further unit; the largest slider value stays finite
    expect(inactiveUnits(trainShallow(D.net, 'relu', D.xs, D.ys, 0.05, 200)[200]!, D.xs).filter(Boolean).length).toBe(3);
    for (const f of ['relu', 'leaky'] as const) expect(Number.isFinite(loss(trainShallow(D.net, f, D.xs, D.ys, 0.5, 200)[200]!, f))).toBe(true);
  });

  it('M10.4: gradient descent stays in its valley, annealing usually finds the deepest', () => {
    close(gradientDescent1D(-4.6, 0.4, 60).at(-1)!, -3.58, 0.02);
    close(gradientDescent1D(4.5, 0.4, 60).at(-1)!, 3.26, 0.02);
    expect(landscape(3.26)).toBeLessThan(landscape(-0.39));
    expect(landscape(-0.39)).toBeLessThan(landscape(-3.58));
    let hits = 0;
    for (let seed = 1; seed <= 20; seed++) if (Math.abs(anneal1D(-4.6, 1, 400, seed).path.at(-1)! - 3.26) < 0.5) hits++;
    expect(hits).toBeGreaterThanOrEqual(14);
    close(anneal1D(-4.6, 1, 400, 1).path.at(-1)!, 3.26, 0.3);
  });
});

describe('M11: attention and transformers', () => {
  it('E8.1: copying, the average of two, and β growing like ln n', () => {
    // copy bound against the exact weight when one score leads by γ and all others tie
    for (const [n, g] of [[5, 1], [50, 3], [1000, 8]] as const) {
      const a = [g, ...new Array(n - 1).fill(0)];
      const S = attention([[1]], a.map((v) => [v]), a.map(() => [0]), false, false).S[0]!;
      close(S[0]!, copyBound(n, g), 1e-12);
    }
    close(betaMin(10), Math.log(396), 1e-12);
    close(betaMin(10), 5.98, 0.005);
    close(betaMin(1000), 10.81, 0.005);
    const w = avgTwo(betaMin(10), 1000);
    close(2 * w.ab, 792 / 1790, 1e-9);
    close(2 * w.ab, 0.44, 0.005);
    close(2 * avgTwo(betaMin(1000), 1000).ab, 0.99, 1e-9);
  });

  it('the toy-language check: scores 1, 1, 0, 0 with √d_k = 2, and 20 times longer queries', () => {
    const q = [[1, 1, 0, 0]];
    const K = [
      [1, 0, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1],
    ];
    const s = attention(q, K, K).S[0]!;
    s.forEach((v, i) => close(v, [0.311, 0.311, 0.189, 0.189][i]!, 0.001));
    const s20 = attention([q[0]!.map((v) => 20 * v)], K, K).S[0]!;
    s20.forEach((v, i) => close(v, [0.5, 0.5, 0, 0][i]!, 1e-4));
    // the weights' entropy falls from log n towards log 2
    expect(entropy(s20)).toBeLessThan(entropy(s));
    close(entropy([0.25, 0.25, 0.25, 0.25]), Math.log(4), 1e-12);
  });

  it('E8.2: one head jumps with λ, two heads stay at the average; 4d² weights for every h', () => {
    const one = [0.5, 1, 1.5].map((l) => oneHead(l, 10));
    one.forEach((r, i) => {
      close(r.a, [0.007, 0.5, 0.993][i]!, 0.0005);
      close(r.b, [0.993, 0.5, 0.007][i]!, 0.0005);
      close(r.a / r.b, Math.exp(10 * ([0.5, 1, 1.5][i]! - 1)), 1e-9);
    });
    const two = [0.5, 1, 1.5].map((l) => twoHeads(l, 10));
    two.forEach((r, i) => {
      close(r.a1, [0.943, 0.9996, 1.0][i]!, 0.0005);
      close(r.b2, 0.9996, 0.00005);
    });
    for (const h of [1, 2, 4, 8, 16]) expect(mhaWeights(512, h)).toBe(1048576);
    const m = mhaMults(100, 64);
    expect(m.total).toBe(4 * 100 * 64 * 64 + 2 * 100 * 100 * 64);
    // crossover of the n² part at n = 2d
    expect(mhaMults(1024, 512).scores + mhaMults(1024, 512).mix).toBe(mhaMults(1024, 512).proj + mhaMults(1024, 512).out);
  });

  it('E8.3: the mask makes row i depend on words 1..i only, through a stack of blocks', () => {
    const r = rng(4);
    const d = 8;
    const E = Array.from({ length: 6 }, () => Array.from({ length: d }, () => r.normal()));
    const blocks = [randomBlock(d, 2, 1), randomBlock(d, 2, 2), randomBlock(d, 2, 3)];
    const E2 = E.map((row, i) => (i === 3 ? row.map((v) => v + 1) : row));
    const a = stackForward(E, blocks, true);
    const b = stackForward(E2, blocks, true);
    for (let l = 1; l <= 3; l++)
      a[l]!.forEach((row, i) => {
        const diff = Math.max(...row.map((v, j) => Math.abs(v - b[l]![i]![j]!)));
        if (i < 3) expect(diff).toBe(0);
        else expect(diff).toBeGreaterThan(1e-6);
      });
    // without the mask an earlier row changes too
    const c = stackForward(E, blocks, false);
    const e = stackForward(E2, blocks, false);
    expect(Math.max(...c[1]![0]!.map((v, j) => Math.abs(v - e[1]![0]![j]!)))).toBeGreaterThan(1e-6);
    // weights stay fixed while the score blocks grow; image reading a prompt
    expect(4096 * 77).toBe(315392);
    expect(4096 * 4096).toBe(16777216);
    close(16777216 / 315392, 53.2, 0.05);
  });

  it('E8.3: the cost of writing n words, with and without the key–value cache', () => {
    const { recompute, cached } = generationCost(1024, 2, 32);
    expect(recompute / cached).toBeGreaterThan(100);
    // doubling n multiplies the recomputation by about 8 once n ≫ d, the cache by about 4
    const r1 = generationCost(2048, 1, 8);
    const r2 = generationCost(4096, 1, 8);
    close(r2.recompute / r1.recompute, 8, 0.2);
    close(r2.cached / r1.cached, 4, 0.15);
    expect(cacheSize(32, 4096, 4096)).toBe(2 ** 30);
    close((2 * cacheSize(32, 4096, 4096)) / 1e9, 2.1, 0.05);
    // model weights for comparison: 12d²L at 2 bytes
    close((12 * 4096 * 4096 * 32 * 2) / 1e9, 12.9, 0.05);
  });

  it('E8.4: permutation equivariance and sinusoidal positions', () => {
    const r = rng(9);
    const d = 6;
    const E = Array.from({ length: 5 }, () => Array.from({ length: d }, () => r.normal()));
    const W = [0, 1, 2].map(() => Array.from({ length: d }, () => Array.from({ length: 4 }, () => r.normal() / 2)));
    const attn = (X: number[][]) => attention(matMulT(X, W[0]!), matMulT(X, W[1]!), matMulT(X, W[2]!)).O;
    const perm = [2, 0, 4, 1, 3];
    const PE = perm.map((p) => E[p]!);
    const O = attn(E);
    const OP = attn(PE);
    perm.forEach((p, i) => O[p]!.forEach((v, j) => close(OP[i]![j]!, v, 1e-12)));
    // p_{i+k} = p_i R(k) and p_i p_{i+k}ᵀ = Σ cos(kω_j)
    const P = posEncoding(40, 16);
    const R = rotation(7, 16);
    const rot = transpose(R).map((col) => col.reduce((s, v, c) => s + v * P[5]![c]!, 0));
    rot.forEach((v, c) => close(v, P[12]![c]!, 1e-12));
    for (const [i, k] of [[0, 3], [10, 3], [4, 11]] as const) close(P[i]!.reduce((s, v, c) => s + v * P[i + k]![c]!, 0), posSim(k, 16), 1e-12);
    close(posSim(0, 64), 32, 1e-12);
    for (let k = 1; k < 200; k++) expect(posSim(k, 64)).toBeLessThan(32);
    close(posSim(5, 64), 23.5, 0.005);
    close(posSim(6, 64), 23.56, 0.005);
    expect(posSim(6, 64)).toBeGreaterThan(posSim(5, 64));
  });

  it('E8.5: bounded scores give weights of order 1/T and one word moves the output by O(1/T)', () => {
    const r = rng(12);
    const T = 400;
    const A = 1.5;
    const B = 2;
    const a = Array.from({ length: T }, () => A * (2 * r.uniform() - 1));
    const V = Array.from({ length: T }, () => {
      const t = 2 * Math.PI * r.uniform();
      const len = B * r.uniform();
      return [len * Math.cos(t), len * Math.sin(t)];
    });
    const run = (aa: number[], VV: number[][]) => attention([[1]], aa.map((v) => [v]), VV, false, false);
    const o = run(a, V);
    const band = weightBand(T, A);
    o.S[0]!.forEach((s) => {
      expect(s).toBeGreaterThanOrEqual(band.lo);
      expect(s).toBeLessThanOrEqual(band.hi);
    });
    const a2 = [...a];
    const V2 = V.map((v) => [...v]);
    a2[37] = -a[37]!;
    V2[37] = [-B, 0];
    const o2 = run(a2, V2);
    const move = Math.hypot(o.O[0]![0]! - o2.O[0]![0]!, o.O[0]![1]! - o2.O[0]![1]!);
    expect(move).toBeLessThanOrEqual(oneWordMove(T, A, B));
    // the unchanged weights all move by one common factor
    const ratio = o2.S[0]![0]! / o.S[0]![0]!;
    o.S[0]!.forEach((s, t) => t !== 37 && close(o2.S[0]![t]! / s, ratio, 1e-9));
  });
});

function matMulT(X: number[][], W: number[][]) {
  return X.map((row) => W[0]!.map((_, j) => row.reduce((s, v, k) => s + v * W[k]![j]!, 0)));
}

describe('M0: refreshers', () => {
  it('a hierarchy gives an ultrametric, and its triangles are isosceles with the two longest sides equal', () => {
    const D = LEAVES.map((a) => LEAVES.map((b) => treeDistance(MERGES, a, b)));
    expect(isMetric(D)).toBe(true);
    expect(isUltrametric(D)).toBe(true);
    for (let i = 0; i < 6; i++)
      for (let j = i + 1; j < 6; j++)
        for (let k = j + 1; k < 6; k++) {
          const s = [D[i]![j]!, D[j]![k]!, D[k]![i]!].sort((x, y) => x - y);
          expect(s[1]).toBe(s[2]);
        }
    // Euclidean distances of three points in general position are a metric but not an ultrametric
    const P = [[0, 0], [3, 0], [0, 4]];
    const E = P.map((a) => P.map((b) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!)));
    expect(isMetric(E)).toBe(true);
    expect(isUltrametric(E)).toBe(false);
    const t = triangleFromSides(5, 5, 3);
    close(Math.hypot(t[2]![0] - t[1]![0], t[2]![1] - t[1]![1]), 5, 1e-12);
    close(Math.hypot(t[2]![0], t[2]![1]), 5, 1e-12);
  });

  it('coin flips: 2ⁿ elementary events, event probabilities as sums of weights', () => {
    expect(sequences(6).length).toBe(64);
    const many = EVENTS.find((e) => e.id === 'many')!;
    // more than (n/2)(1 + ε) heads with n = 6, ε = 0.3: more than 3.9, i.e. 4, 5 or 6 heads: (15 + 6 + 1)/64
    close(eventProb(6, (s) => many.test(s, 6, 0.3)), 22 / 64, 1e-12);
    close(eventProb(5, (s) => s[0] === 1, 0.3), 0.3, 1e-12);
    // complement and union rules
    const A = (s: number[]) => heads(s) % 2 === 0;
    const B = (s: number[]) => s[0] === 1;
    close(eventProb(7, (s) => !A(s), 0.4), 1 - eventProb(7, A, 0.4), 1e-12);
    close(eventProb(7, (s) => A(s) || B(s), 0.4), eventProb(7, A, 0.4) + eventProb(7, B, 0.4) - eventProb(7, (s) => A(s) && B(s), 0.4), 1e-12);
    close(eventProb(10, () => true, 0.37), 1, 1e-12);
  });

  it('convexity: the three tests agree on the lab functions', () => {
    for (const g of FUNCS) {
      const [lo, hi] = g.dom;
      const grid = Array.from({ length: 21 }, (_, k) => lo + ((hi - lo) * k) / 20);
      const chordsOk = grid.every((a) => grid.every((b) => a >= b || chordGap(g.f, a, b, 60) <= 1e-9));
      const tangentsOk = grid.slice(1, -1).every((x) => tangentGap(g.f, x, lo, hi, 200) <= 1e-6);
      const curvOk = grid.every((x) => deriv2(g.f, x) >= -1e-4);
      expect([chordsOk, tangentsOk, curvOk]).toEqual([g.convex, g.convex, g.convex]);
    }
    // (t log t)'' = 1/t and (a²/x)'' = 2a²/x³
    close(deriv2((t) => t * Math.log(t), 0.5), 2, 1e-4);
    close(deriv2((x) => 9 / x, 1.5), (2 * 9) / 1.5 ** 3, 1e-3);
  });

  it('E1.1 part 1: gradients of aᵀx, xᵀAx and ‖y − Xβ‖² by finite differences', () => {
    const r = rng(3);
    const d = 4;
    const a = Array.from({ length: d }, () => r.normal());
    const A = Array.from({ length: d }, () => Array.from({ length: d }, () => r.normal()));
    const x = Array.from({ length: d }, () => r.normal());
    const X = Array.from({ length: 6 }, () => Array.from({ length: d }, () => r.normal()));
    const y = Array.from({ length: 6 }, () => r.normal());
    const quad = (v: number[]) => v.reduce((s, vi, i) => s + vi * A[i]!.reduce((t, aij, j) => t + aij * v[j]!, 0), 0);
    const rss = (b: number[]) => X.reduce((s, row, i) => s + (y[i]! - row.reduce((t, xij, j) => t + xij * b[j]!, 0)) ** 2, 0);
    const h = 1e-6;
    for (let k = 0; k < d; k++) {
      const up = [...x];
      const dn = [...x];
      up[k]! += h;
      dn[k]! -= h;
      close((up.reduce((s, v, i) => s + v * a[i]!, 0) - dn.reduce((s, v, i) => s + v * a[i]!, 0)) / (2 * h), a[k]!, 1e-7);
      const ApAT = A[k]!.reduce((s, akj, j) => s + akj * x[j]!, 0) + A.reduce((s, row, i) => s + row[k]! * x[i]!, 0);
      close((quad(up) - quad(dn)) / (2 * h), ApAT, 1e-6);
      const res = X.map((row, i) => row.reduce((t, xij, j) => t + xij * x[j]!, 0) - y[i]!);
      const grad = 2 * X.reduce((s, row, i) => s + row[k]! * res[i]!, 0);
      close((rss(up) - rss(dn)) / (2 * h), grad, 1e-5);
    }
    // XᵀX is symmetric and vᵀXᵀXv = ‖Xv‖² ≥ 0
    const XtX = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => X.reduce((s, row) => s + row[i]! * row[j]!, 0)));
    XtX.forEach((row, i) => row.forEach((v, j) => close(v, XtX[j]![i]!, 1e-12)));
    const v = a;
    const Xv = X.map((row) => row.reduce((s, xij, j) => s + xij * v[j]!, 0));
    close(v.reduce((s, vi, i) => s + vi * XtX[i]!.reduce((t, m, j) => t + m * v[j]!, 0), 0), Xv.reduce((s, t) => s + t * t, 0), 1e-9);
  });

  it('linear algebra: push-through identity and the cost of a product', () => {
    const r = rng(8);
    const A = new Matrix(Array.from({ length: 3 }, () => Array.from({ length: 5 }, () => r.normal())));
    const lam = 0.7;
    const left = A.transpose().mmul(inverse(A.mmul(A.transpose()).add(Matrix.eye(3).mul(lam))));
    const right = inverse(A.transpose().mmul(A).add(Matrix.eye(5).mul(lam))).mmul(A.transpose());
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) close(left.get(i, j), right.get(i, j), 1e-10);
  });

  it('Fourier: the characteristic function of a Gaussian, and the addition theorems', () => {
    for (const s of [0.5, 1, 2]) for (const w of [0, 0.7, 1.9]) close(gaussCharFnNumeric(w, s), gaussCharFn(w, s), 1e-6);
    for (const [a, b] of [[0.3, 1.1], [2.5, -0.8]]) {
      close(Math.sin(a + b), Math.sin(a) * Math.cos(b) + Math.cos(a) * Math.sin(b), 1e-12);
      close(Math.cos(a - b), Math.cos(a) * Math.cos(b) + Math.sin(a) * Math.sin(b), 1e-12);
    }
  });
});

