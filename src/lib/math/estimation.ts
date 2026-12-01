import { rng, type Rng } from './rng';

/** Helpers for module M2: estimators, conjugate updates, logistic regression, EM. */

export const mean = (v: number[]) => v.reduce((s, a) => s + a, 0) / v.length;
export const variance = (v: number[], ddof = 0) => {
  const m = mean(v);
  return v.reduce((s, a) => s + (a - m) ** 2, 0) / (v.length - ddof);
};
export function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const k = s.length >> 1;
  return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
}
export const normalPdf = (x: number, m: number, s2: number) => Math.exp(-((x - m) ** 2) / (2 * s2)) / Math.sqrt(2 * Math.PI * s2);

/** Gaussian prior 𝒩(μ₀, τ²), known noise σ²: posterior of the mean after observing ys. */
export function gaussianPosterior(ys: number[], mu0: number, tau2: number, sigma2 = 1): { mean: number; var: number } {
  const prec = ys.length / sigma2 + 1 / tau2;
  const m = (ys.reduce((s, y) => s + y, 0) / sigma2 + mu0 / tau2) / prec;
  return { mean: m, var: 1 / prec };
}

/** R repetitions of n draws from 𝒩(θ₀, 1): sample mean, median and first observation. */
export function estimatorRace(n: number, R: number, seed: number, theta0 = 0): { mean: number[]; median: number[]; first: number[] } {
  const g = rng(seed);
  const out = { mean: [] as number[], median: [] as number[], first: [] as number[] };
  for (let r = 0; r < R; r++) {
    const ys = Array.from({ length: n }, () => theta0 + g.normal());
    out.mean.push(mean(ys));
    out.median.push(median(ys));
    out.first.push(ys[0]!);
  }
  return out;
}

/** James–Stein shrinkage of a single observation y ~ 𝒩(θ₀, σ²I) in ℝ^d. */
export function jamesStein(y: number[], sigma2 = 1): number[] {
  const d = y.length;
  const n2 = y.reduce((s, v) => s + v * v, 0);
  const f = 1 - ((d - 2) * sigma2) / n2;
  return y.map((v) => f * v);
}

/** Monte-Carlo mean squared errors of y (the MLE) and of James–Stein, for θ₀ = (r, 0, …, 0). */
export function steinMSE(d: number, r: number, R: number, seed: number): { mle: number; js: number } {
  const g = rng(seed);
  let mle = 0;
  let js = 0;
  for (let k = 0; k < R; k++) {
    const theta = Array.from({ length: d }, (_, j) => (j === 0 ? r : 0));
    const y = theta.map((t) => t + g.normal());
    const s = jamesStein(y);
    mle += y.reduce((acc, v, j) => acc + (v - theta[j]!) ** 2, 0);
    js += s.reduce((acc, v, j) => acc + (v - theta[j]!) ** 2, 0);
  }
  return { mle: mle / R, js: js / R };
}

/** Bayesian linear regression y = w₀ + w₁x + ε, prior w ~ 𝒩(0, α⁻¹I), noise σ²: posterior mean m and covariance S (2×2). */
export function blrPosterior(xs: number[], ys: number[], alpha: number, sigma2: number): { m: [number, number]; S: [[number, number], [number, number]] } {
  let a = alpha;
  let b = 0;
  let d = alpha;
  let r0 = 0;
  let r1 = 0;
  xs.forEach((x, i) => {
    a += 1 / sigma2;
    b += x / sigma2;
    d += (x * x) / sigma2;
    r0 += ys[i]! / sigma2;
    r1 += (x * ys[i]!) / sigma2;
  });
  const det = a * d - b * b;
  const S: [[number, number], [number, number]] = [
    [d / det, -b / det],
    [-b / det, a / det],
  ];
  return { m: [S[0][0] * r0 + S[0][1] * r1, S[1][0] * r0 + S[1][1] * r1], S };
}

/** Draw from 𝒩(m, S) in 2-D with a fixed standard-normal pair z (so samples morph as m, S change). */
export function gauss2(m: [number, number], S: [[number, number], [number, number]], z: [number, number]): [number, number] {
  const l11 = Math.sqrt(S[0][0]);
  const l21 = S[1][0] / l11;
  const l22 = Math.sqrt(Math.max(S[1][1] - l21 * l21, 0));
  return [m[0] + l11 * z[0], m[1] + l21 * z[0] + l22 * z[1]];
}

export const sigmoid = (t: number) => 1 / (1 + Math.exp(-t));

/** negative log-likelihood (cross-entropy) of 1-D logistic regression P(y = 1 | x) = σ(w x + b), plus (λ/2)w² */
export function logisticLoss(xs: number[], ys: number[], w: number, b: number, lambda = 0): number {
  let L = 0;
  xs.forEach((x, i) => {
    const t = w * x + b;
    // −log σ(t) = log(1 + e^{−t}); −log(1 − σ(t)) = log(1 + e^{t}), computed stably
    const softplus = (u: number) => (u > 30 ? u : u < -30 ? Math.exp(u) : Math.log1p(Math.exp(u)));
    L += ys[i] ? softplus(-t) : softplus(t);
  });
  return L + (lambda / 2) * w * w;
}

/** Newton's method (IRLS) for 1-D logistic regression with bias and optional L2 penalty on w. */
export function logisticFit(xs: number[], ys: number[], lambda = 0, iters = 50): { w: number; b: number; converged: boolean } {
  let w = 0;
  let b = 0;
  for (let it = 0; it < iters; it++) {
    let gw = lambda * w;
    let gb = 0;
    let hww = lambda + 1e-12;
    let hwb = 0;
    let hbb = 1e-12;
    xs.forEach((x, i) => {
      const mu = sigmoid(w * x + b);
      const r = mu - ys[i]!;
      const s = mu * (1 - mu);
      gw += r * x;
      gb += r;
      hww += s * x * x;
      hwb += s * x;
      hbb += s;
    });
    const det = hww * hbb - hwb * hwb;
    const dw = (hbb * gw - hwb * gb) / det;
    const db = (-hwb * gw + hww * gb) / det;
    w -= dw;
    b -= db;
    if (Math.abs(dw) + Math.abs(db) < 1e-10) return { w, b, converged: true };
    if (!Number.isFinite(w) || Math.abs(w) > 1e6) return { w, b, converged: false };
  }
  return { w, b, converged: false };
}

/**
 * Two-feature logistic regression P(y = 1 | x) = σ(w₁x₁ + w₂x₂ + b) with ridge penalty (λ/2)‖w‖², by Newton's
 * method. The penalty keeps the weights finite when the classes are separable.
 */
export function logisticFit2(pts: [number, number][], ys: number[], lambda = 0.1, iters = 60): { w: [number, number]; b: number } {
  let th = [0, 0, 0];
  for (let it = 0; it < iters; it++) {
    const g = [lambda * th[0]!, lambda * th[1]!, 0];
    const H = [
      [lambda, 0, 0],
      [0, lambda, 0],
      [0, 0, 1e-9],
    ];
    pts.forEach((p, i) => {
      const f = [p[0], p[1], 1];
      const mu = sigmoid(th[0]! * p[0] + th[1]! * p[1] + th[2]!);
      const s = mu * (1 - mu);
      for (let a = 0; a < 3; a++) {
        g[a]! += (mu - ys[i]!) * f[a]!;
        for (let c = 0; c < 3; c++) H[a]![c]! += s * f[a]! * f[c]!;
      }
    });
    const step = solve3(H, g);
    th = th.map((v, a) => v - step[a]!);
    if (Math.abs(step[0]!) + Math.abs(step[1]!) + Math.abs(step[2]!) < 1e-10) break;
  }
  return { w: [th[0]!, th[1]!], b: th[2]! };
}

function solve3(A: number[][], b: number[]): number[] {
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < 3; c++) {
    let piv = c;
    for (let r = c + 1; r < 3; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[piv]![c]!)) piv = r;
    [M[c], M[piv]] = [M[piv]!, M[c]!];
    for (let r = 0; r < 3; r++) {
      if (r === c) continue;
      const f = M[r]![c]! / M[c]![c]!;
      for (let k = c; k < 4; k++) M[r]![k]! -= f * M[c]![k]!;
    }
  }
  return [0, 1, 2].map((i) => M[i]![3]! / M[i]![i]!);
}

export interface Mix2 {
  pi: number;
  mu1: number;
  s1: number;
  mu2: number;
  s2: number;
}

export const mixLogLik = (xs: number[], p: Mix2) =>
  xs.reduce((s, x) => s + Math.log(p.pi * normalPdf(x, p.mu1, p.s1 ** 2) + (1 - p.pi) * normalPdf(x, p.mu2, p.s2 ** 2) + 1e-300), 0);

/** responsibilities γᵢ₁ = π𝒩(xᵢ | μ₁, σ₁²) / p(xᵢ) */
export const responsibilities = (xs: number[], p: Mix2) =>
  xs.map((x) => {
    const a = p.pi * normalPdf(x, p.mu1, p.s1 ** 2);
    const b = (1 - p.pi) * normalPdf(x, p.mu2, p.s2 ** 2);
    return a / (a + b + 1e-300);
  });

/** one EM step (E: responsibilities, M: weighted means, standard deviations and weight); minSd is a variance floor */
export function emStep(xs: number[], p: Mix2, minSd = 0.05): Mix2 {
  const g = responsibilities(xs, p);
  const n1 = g.reduce((s, v) => s + v, 0);
  const n2 = xs.length - n1;
  const mu1 = g.reduce((s, v, i) => s + v * xs[i]!, 0) / n1;
  const mu2 = g.reduce((s, v, i) => s + (1 - v) * xs[i]!, 0) / n2;
  const s1 = Math.max(minSd, Math.sqrt(g.reduce((s, v, i) => s + v * (xs[i]! - mu1) ** 2, 0) / n1));
  const s2 = Math.max(minSd, Math.sqrt(g.reduce((s, v, i) => s + (1 - v) * (xs[i]! - mu2) ** 2, 0) / n2));
  return { pi: n1 / xs.length, mu1, s1, mu2, s2 };
}

export const seeded = (seed: number): Rng => rng(seed);
