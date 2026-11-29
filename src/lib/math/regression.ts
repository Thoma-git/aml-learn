import { Matrix, SingularValueDecomposition, solve } from 'ml-matrix';

export type Vec = number[];
export type Mat = number[][];

/** Rows [1, t, t², …, t^k] with t = 2(x − a)/(b − a) − 1 ∈ [−1, 1] for numerical stability. */
export function polyRow(x: number, degree: number, domain: [number, number] = [-1, 1]): Vec {
  const t = (2 * (x - domain[0])) / (domain[1] - domain[0]) - 1;
  const row = [1];
  for (let k = 1; k <= degree; k++) row.push(row[k - 1]! * t);
  return row;
}

export const polyDesign = (xs: Vec, degree: number, domain?: [number, number]): Mat => xs.map((x) => polyRow(x, degree, domain));

export const dot = (a: Vec, b: Vec) => a.reduce((s, ai, i) => s + ai * b[i]!, 0);

/**
 * Least squares with an optional ridge penalty λ‖w‖²: solves (XᵀX + λI) w = Xᵀy.
 * `jitter` adds a tiny λ so that rank-deficient designs still return the minimum-norm-like answer.
 */
export function ridgeSolve(X: Mat, y: Vec, lambda = 0, jitter = 1e-10): Vec {
  const A = new Matrix(X);
  const At = A.transpose();
  const lhs = At.mmul(A);
  const d = lhs.rows;
  for (let i = 0; i < d; i++) lhs.set(i, i, lhs.get(i, i) + lambda + jitter);
  const rhs = At.mmul(Matrix.columnVector(y));
  return solve(lhs, rhs).getColumn(0);
}

export const leastSquares = (X: Mat, y: Vec) => ridgeSolve(X, y, 0);

export const predict = (X: Mat, w: Vec) => X.map((row) => dot(row, w));

export const rss = (X: Mat, y: Vec, w: Vec) => predict(X, w).reduce((s, p, i) => s + (y[i]! - p) ** 2, 0);

/**
 * Ridge through the SVD X = UDVᵀ: ŵ(λ) = V diag(dⱼ/(dⱼ² + λ)) Uᵀy, fitted values Σ uⱼ dⱼ²/(dⱼ² + λ) uⱼᵀy,
 * effective degrees of freedom df(λ) = Σ dⱼ²/(dⱼ² + λ).
 */
export class RidgeSVD {
  readonly d: Vec;
  private readonly V: Matrix;
  private readonly Uty: Vec;
  readonly n: number;
  private readonly y: Vec;
  private readonly X: Mat;

  constructor(X: Mat, y: Vec) {
    const svd = new SingularValueDecomposition(new Matrix(X), { autoTranspose: true });
    this.d = svd.diagonal;
    this.V = svd.rightSingularVectors;
    this.Uty = svd.leftSingularVectors.transpose().mmul(Matrix.columnVector(y)).getColumn(0);
    this.n = X.length;
    this.y = y;
    this.X = X;
  }

  shrinkage(lambda: number): Vec {
    return this.d.map((dj) => (dj * dj) / (dj * dj + lambda));
  }

  df(lambda: number): number {
    return this.shrinkage(lambda).reduce((s, v) => s + v, 0);
  }

  coef(lambda: number): Vec {
    const scaled = this.d.map((dj, j) => (dj / (dj * dj + lambda)) * this.Uty[j]!);
    return this.V.mmul(Matrix.columnVector(scaled)).getColumn(0);
  }

  /** generalised cross-validation: (RSS/n) / (1 − df/n)², a closed-form stand-in for leave-one-out CV */
  gcv(lambda: number): number {
    const r = rss(this.X, this.y, this.coef(lambda));
    return r / this.n / (1 - this.df(lambda) / this.n) ** 2;
  }
}

/** Centre each column of X (and y) and scale columns to unit variance; returns the transformed data. */
export function standardize(X: Mat, y: Vec): { X: Mat; y: Vec } {
  const n = X.length;
  const p = X[0]!.length;
  const means = Array.from({ length: p }, (_, j) => X.reduce((s, r) => s + r[j]!, 0) / n);
  const sds = Array.from({ length: p }, (_, j) => Math.sqrt(X.reduce((s, r) => s + (r[j]! - means[j]!) ** 2, 0) / n) || 1);
  const ym = y.reduce((s, v) => s + v, 0) / n;
  return { X: X.map((r) => r.map((v, j) => (v - means[j]!) / sds[j]!)), y: y.map((v) => v - ym) };
}
