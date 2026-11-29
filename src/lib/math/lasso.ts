import type { Mat, Vec } from './regression';

const soft = (z: number, g: number) => (z > g ? z - g : z < -g ? z + g : 0);

/**
 * LASSO by cyclic coordinate descent for standardised X (column means 0, column variances 1)
 * and centred y: minimises (1/2n)‖y − Xβ‖² + λ‖β‖₁. Warm start with `init` along a path.
 */
export function lassoCD(X: Mat, y: Vec, lambda: number, init?: Vec, tol = 1e-9, maxIter = 5000): Vec {
  const n = X.length;
  const p = X[0]!.length;
  const beta = init ? [...init] : new Array<number>(p).fill(0);
  const colSq = Array.from({ length: p }, (_, j) => X.reduce((s, r) => s + r[j]! * r[j]!, 0) / n);
  const resid = y.map((yi, i) => yi - X[i]!.reduce((s, xij, j) => s + xij * beta[j]!, 0));
  for (let it = 0; it < maxIter; it++) {
    let maxChange = 0;
    for (let j = 0; j < p; j++) {
      const old = beta[j]!;
      let rho = 0;
      for (let i = 0; i < n; i++) rho += X[i]![j]! * (resid[i]! + X[i]![j]! * old);
      rho /= n;
      const next = soft(rho, lambda) / colSq[j]!;
      if (next !== old) {
        for (let i = 0; i < n; i++) resid[i]! -= X[i]![j]! * (next - old);
        beta[j] = next;
        maxChange = Math.max(maxChange, Math.abs(next - old));
      }
    }
    if (maxChange < tol) break;
  }
  return beta;
}

/** Smallest λ with β = 0: max_j |x_jᵀy| / n. */
export const lambdaMax = (X: Mat, y: Vec) =>
  Math.max(...X[0]!.map((_, j) => Math.abs(X.reduce((s, r, i) => s + r[j]! * y[i]!, 0)) / X.length));

/** Path on a log grid from λmax down to λmax·ratio, warm-started. */
export function lassoPath(X: Mat, y: Vec, steps = 60, ratio = 1e-4): { lambda: number; beta: Vec }[] {
  const lmax = lambdaMax(X, y);
  const out: { lambda: number; beta: Vec }[] = [];
  let beta: Vec | undefined;
  for (let k = 0; k < steps; k++) {
    const lambda = lmax * ratio ** (k / (steps - 1));
    beta = lassoCD(X, y, lambda, beta);
    out.push({ lambda, beta: [...beta] });
  }
  return out;
}
