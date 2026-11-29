/** 2-D helpers for the ridge/LASSO geometry (M3.7) and covariance ellipses (M3.3). */
export type P2 = [number, number];
export type Sym2 = [[number, number], [number, number]];

/** quadratic form (b − c)ᵀ A (b − c) */
export function quad(A: Sym2, b: P2, c: P2): number {
  const u = b[0] - c[0];
  const v = b[1] - c[1];
  return A[0][0] * u * u + 2 * A[0][1] * u * v + A[1][1] * v * v;
}

/** eigen-decomposition of a symmetric 2×2 matrix: values (descending) and unit vectors */
export function eig2(A: Sym2): { values: P2; vectors: [P2, P2] } {
  const a = A[0][0];
  const b = A[0][1];
  const d = A[1][1];
  const tr = a + d;
  const disc = Math.sqrt(((a - d) / 2) ** 2 + b * b);
  const l1 = tr / 2 + disc;
  const l2 = tr / 2 - disc;
  let v1: P2 = Math.abs(b) > 1e-12 ? [l1 - d, b] : a >= d ? [1, 0] : [0, 1];
  const nrm = Math.hypot(v1[0], v1[1]);
  v1 = [v1[0] / nrm, v1[1] / nrm];
  return { values: [l1, l2], vectors: [v1, [-v1[1], v1[0]]] };
}

/** Points on the ellipse {b : (b − c)ᵀ A (b − c) = level}. */
export function ellipsePoints(A: Sym2, c: P2, level: number, steps = 96): P2[] {
  const { values, vectors } = eig2(A);
  const r1 = Math.sqrt(level / values[0]);
  const r2 = Math.sqrt(level / values[1]);
  return Array.from({ length: steps + 1 }, (_, k) => {
    const t = (2 * Math.PI * k) / steps;
    const p = r1 * Math.cos(t);
    const q = r2 * Math.sin(t);
    return [c[0] + p * vectors[0][0] + q * vectors[1][0], c[1] + p * vectors[0][1] + q * vectors[1][1]] as P2;
  });
}

/** Covariance ellipse {b : (b − c)ᵀ Σ⁻¹ (b − c) = k²} (k standard deviations). */
export function covarianceEllipse(S: Sym2, c: P2, k = 2, steps = 96): P2[] {
  const det = S[0][0] * S[1][1] - S[0][1] * S[0][1];
  const inv: Sym2 = [
    [S[1][1] / det, -S[0][1] / det],
    [-S[0][1] / det, S[0][0] / det],
  ];
  return ellipsePoints(inv, c, k * k, steps);
}

/** minimise (b − c)ᵀA(b − c) subject to |b₁| + |b₂| ≤ t */
export function minOnL1Ball(A: Sym2, c: P2, t: number): P2 {
  if (Math.abs(c[0]) + Math.abs(c[1]) <= t) return c;
  const V: P2[] = [
    [t, 0],
    [0, t],
    [-t, 0],
    [0, -t],
  ];
  let best: P2 = V[0]!;
  let bestVal = Infinity;
  for (let k = 0; k < 4; k++) {
    const p = V[k]!;
    const q = V[(k + 1) % 4]!;
    const dvec: P2 = [q[0] - p[0], q[1] - p[1]];
    const pc: P2 = [p[0] - c[0], p[1] - c[1]];
    const Ad: P2 = [A[0][0] * dvec[0] + A[0][1] * dvec[1], A[0][1] * dvec[0] + A[1][1] * dvec[1]];
    const dAd = dvec[0] * Ad[0] + dvec[1] * Ad[1];
    const s = Math.min(1, Math.max(0, -(pc[0] * Ad[0] + pc[1] * Ad[1]) / dAd));
    const cand: P2 = [p[0] + s * dvec[0], p[1] + s * dvec[1]];
    const val = quad(A, cand, c);
    if (val < bestVal) {
      bestVal = val;
      best = cand;
    }
  }
  return best;
}

/** minimise (b − c)ᵀA(b − c) subject to ‖b‖ ≤ t: solve (A + μI) b = A c with ‖b(μ)‖ = t by bisection on μ ≥ 0 */
export function minOnL2Ball(A: Sym2, c: P2, t: number): P2 {
  if (Math.hypot(c[0], c[1]) <= t) return c;
  const Ac: P2 = [A[0][0] * c[0] + A[0][1] * c[1], A[0][1] * c[0] + A[1][1] * c[1]];
  const solveFor = (mu: number): P2 => {
    const a = A[0][0] + mu;
    const b = A[0][1];
    const d = A[1][1] + mu;
    const det = a * d - b * b;
    return [(d * Ac[0] - b * Ac[1]) / det, (-b * Ac[0] + a * Ac[1]) / det];
  };
  let lo = 0;
  let hi = 1;
  while (Math.hypot(...solveFor(hi)) > t) hi *= 2;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (Math.hypot(...solveFor(mid)) > t) lo = mid;
    else hi = mid;
  }
  return solveFor(hi);
}

/** boundary of the unit ball of Σ|bⱼ|^q in 2-D (superellipse) */
export function lqBall(q: number, r = 1, steps = 240): P2[] {
  return Array.from({ length: steps + 1 }, (_, k) => {
    const th = (2 * Math.PI * k) / steps;
    const c = Math.cos(th);
    const s = Math.sin(th);
    return [r * Math.sign(c) * Math.abs(c) ** (2 / q), r * Math.sign(s) * Math.abs(s) ** (2 / q)] as P2;
  });
}
