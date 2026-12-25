/**
 * Kernels, Gaussian-process regression and random Fourier features for module M4.
 * Small dense linear algebra (Cholesky, Jacobi eigenvalues) is done here directly: the matrices
 * in the widgets are at most a few hundred rows, and this keeps the widget bundles small.
 */
import { rng } from './rng';

export type Kernel = (x: number, z: number) => number;
export type Mat = number[][];

export const rbf = (ell = 1, sf2 = 1): Kernel => (x, z) => sf2 * Math.exp(-((x - z) ** 2) / (2 * ell * ell));
export const expKernel = (ell = 1, sf2 = 1): Kernel => (x, z) => sf2 * Math.exp(-Math.abs(x - z) / ell);
export const periodic = (ell = 1, T = 2, sf2 = 1): Kernel => (x, z) => sf2 * Math.exp((-2 / (ell * ell)) * Math.sin((Math.PI * Math.abs(x - z)) / T) ** 2);
export const ratQuad = (ell = 1, alpha = 1, sf2 = 1): Kernel => (x, z) => sf2 * (1 + (x - z) ** 2 / (2 * alpha * ell * ell)) ** -alpha;
export const linearK = (c = 0): Kernel => (x, z) => x * z + c;
export const polyK = (p = 2, c = 1): Kernel => (x, z) => (x * z + c) ** p;

export const gram = (k: Kernel, xs: number[], zs: number[] = xs): Mat => xs.map((x) => zs.map((z) => k(x, z)));

/** lower-triangular L with A = LLᵀ; adds `jitter` to the diagonal; null if A is not (numerically) positive definite */
export function cholesky(A: Mat, jitter = 0): Mat | null {
  const n = A.length;
  const L: Mat = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = A[i]![j]! + (i === j ? jitter : 0);
      for (let k = 0; k < j; k++) s -= L[i]![k]! * L[j]![k]!;
      if (i === j) {
        if (s <= 0) return null;
        L[i]![i] = Math.sqrt(s);
      } else L[i]![j] = s / L[j]![j]!;
    }
  }
  return L;
}

/** solve LLᵀx = b */
export function cholSolve(L: Mat, b: number[]): number[] {
  const n = L.length;
  const y = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    let s = b[i]!;
    for (let k = 0; k < i; k++) s -= L[i]![k]! * y[k];
    y[i] = s / L[i]![i]!;
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = y[i];
    for (let k = i + 1; k < n; k++) s -= L[k]![i]! * x[k];
    x[i] = s / L[i]![i]!;
  }
  return x;
}

/** eigenvalues of a symmetric matrix (cyclic Jacobi), ascending */
export function symEigenvalues(A: Mat, sweeps = 60): number[] {
  const n = A.length;
  const a = A.map((r) => [...r]);
  for (let s = 0; s < sweeps; s++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p]![q]! ** 2;
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        const apq = a[p]![q]!;
        if (Math.abs(apq) < 1e-300) continue;
        const theta = (a[q]![q]! - a[p]![p]!) / (2 * apq);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const sn = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k]![p]!;
          const akq = a[k]![q]!;
          a[k]![p] = c * akp - sn * akq;
          a[k]![q] = sn * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p]![k]!;
          const aqk = a[q]![k]!;
          a[p]![k] = c * apk - sn * aqk;
          a[q]![k] = sn * apk + c * aqk;
        }
      }
  }
  return a.map((r, i) => r[i]!).sort((u, v) => u - v);
}

/** kernel ridge regression / GP mean: α = (K + λI)⁻¹y, f̂(x*) = k*ᵀα */
export function kernelRidge(k: Kernel, xs: number[], ys: number[], lambda: number, grid: number[]): number[] {
  if (!xs.length) return grid.map(() => 0);
  const K = gram(k, xs);
  const L = cholesky(K, lambda + 1e-10)!;
  const alpha = cholSolve(L, ys);
  return grid.map((g) => xs.reduce((s, x, i) => s + alpha[i]! * k(g, x), 0));
}

export interface GPPost {
  mean: number[];
  /** variance of the latent f on the grid (add σ_n² for a new measurement) */
  varF: number[];
}

/** GP posterior on a grid: mean kᵀC⁻¹y and latent variance κ − kᵀC⁻¹k, C = K + σ_n²I */
/** the kernels of the GP figures, by name; the periodic one has period 2.5 */
export type KernelKind = 'rbf' | 'exp' | 'per';
export const gpKernel = (kind: KernelKind, ell: number, sf: number): Kernel =>
  kind === 'rbf' ? rbf(ell, sf * sf) : kind === 'exp' ? expKernel(ell, sf * sf) : periodic(ell, 2.5, sf * sf);

export function gpPosterior(k: Kernel, xs: number[], ys: number[], sn2: number, grid: number[]): GPPost {
  if (!xs.length) return { mean: grid.map(() => 0), varF: grid.map((g) => k(g, g)) };
  const L = cholesky(gram(k, xs), sn2 + 1e-10)!;
  const alpha = cholSolve(L, ys);
  const mean: number[] = [];
  const varF: number[] = [];
  for (const g of grid) {
    const kv = xs.map((x) => k(g, x));
    mean.push(kv.reduce((s, v, i) => s + v * alpha[i]!, 0));
    const w = cholSolve(L, kv);
    varF.push(Math.max(k(g, g) - kv.reduce((s, v, i) => s + v * w[i]!, 0), 0));
  }
  return { mean, varF };
}

/** posterior covariance k_post(a, b) = k(a, b) − k(a, X) C⁻¹ k(X, b) for all grid pairs */
export function gpPosteriorCov(k: Kernel, xs: number[], sn2: number, grid: number[]): Mat {
  const prior = gram(k, grid);
  if (!xs.length) return prior;
  const L = cholesky(gram(k, xs), sn2 + 1e-10)!;
  const KX = grid.map((g) => xs.map((x) => k(g, x)));
  const W = KX.map((kv) => cholSolve(L, kv));
  return grid.map((_, a) => grid.map((__, b) => prior[a]![b]! - KX[a]!.reduce((s, v, i) => s + v * W[b]![i]!, 0)));
}

/** fixed standard-normal vectors, so samples morph when hyperparameters change */
export function normals(count: number, dim: number, seed: number): number[][] {
  const g = rng(seed);
  return Array.from({ length: count }, () => Array.from({ length: dim }, () => g.normal()));
}

/** samples m + Lz from 𝒩(m, S); null if S is not positive semi-definite even with jitter */
export function gaussSamples(mean: number[], S: Mat, zs: number[][], jitter = 1e-8): number[][] | null {
  const scale = Math.max(1e-12, ...S.map((r, i) => Math.abs(r[i]!)));
  const L = cholesky(S, jitter * scale) ?? cholesky(S, 1e-5 * scale);
  if (!L) return null;
  return zs.map((z) => mean.map((m, i) => m + L[i]!.reduce((s, v, j) => (j <= i ? s + v * z[j]! : s), 0)));
}

/** log evidence log p(y | X, θ) = −½ yᵀC⁻¹y − ½ log det C − (n/2) log 2π */
export function logEvidence(k: Kernel, xs: number[], ys: number[], sn2: number): number {
  const L = cholesky(gram(k, xs), sn2 + 1e-10)!;
  const a = cholSolve(L, ys);
  const fit = ys.reduce((s, y, i) => s + y * a[i]!, 0);
  const logdet = 2 * L.reduce((s, r, i) => s + Math.log(r[i]!), 0);
  return -0.5 * fit - 0.5 * logdet - (xs.length / 2) * Math.log(2 * Math.PI);
}

/** information gain ½ log det(I + σ_n⁻² K_A) of noisy evaluations at the inputs A */
export function infoGain(k: Kernel, A: number[], sn2: number): number {
  if (!A.length) return 0;
  const M = gram(k, A).map((r, i) => r.map((v, j) => v / sn2 + (i === j ? 1 : 0)));
  const L = cholesky(M)!;
  return L.reduce((s, r, i) => s + Math.log(r[i]!), 0);
}

/** random Fourier features ψ(x) = (1/√Q)(cos ωx, sin ωx, …) for the unit RBF kernel exp(−(x − z)²/(2ℓ²)) */
export function rffMap(omegas: number[], ell = 1): (x: number) => number[] {
  const Q = omegas.length;
  return (x) => omegas.flatMap((w) => [Math.cos((w * x) / ell) / Math.sqrt(Q), Math.sin((w * x) / ell) / Math.sqrt(Q)]);
}

/** ridge regression in random-feature space: ψ(x*)ᵀ(ΨᵀΨ + λI)⁻¹Ψᵀy */
export function rffRidge(psi: (x: number) => number[], xs: number[], ys: number[], lambda: number, grid: number[]): number[] {
  const P = xs.map(psi);
  const m = P[0]?.length ?? 0;
  const A: Mat = Array.from({ length: m }, (_, a) => Array.from({ length: m }, (__, b) => P.reduce((s, r) => s + r[a]! * r[b]!, 0)));
  const rhs = Array.from({ length: m }, (_, a) => P.reduce((s, r, i) => s + r[a]! * ys[i]!, 0));
  const L = cholesky(A, lambda)!;
  const w = cholSolve(L, rhs);
  return grid.map((g) => psi(g).reduce((s, v, i) => s + v * w[i]!, 0));
}

/**
 * Least-squares polynomial of degree `deg` on [a, b], in the Chebyshev basis (the same function space as
 * the monomials, but well conditioned up to high degrees). Returns the fitted function.
 */
export function chebFit(xs: number[], ys: number[], deg: number, a = -1, b = 1): (x: number) => number {
  const t = (x: number) => (2 * x - a - b) / (b - a);
  const row = (x: number) => {
    const u = t(x);
    const r = [1, u];
    for (let k = 2; k <= deg; k++) r.push(2 * u * r[k - 1]! - r[k - 2]!);
    return r.slice(0, deg + 1);
  };
  const R = xs.map(row);
  const m = deg + 1;
  const A: Mat = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (__, j) => R.reduce((s, r) => s + r[i]! * r[j]!, 0)));
  const rhs = Array.from({ length: m }, (_, i) => R.reduce((s, r, k) => s + r[i]! * ys[k]!, 0));
  const c = cholSolve(cholesky(A, 1e-12)!, rhs);
  return (x) => row(x).reduce((s, v, i) => s + v * c[i]!, 0);
}
