/**
 * Support vector machines for module M5: an SMO solver for the C-SVM dual (hard margin = large C), a
 * ν-SVM solver, the perceptron, convex hulls and a marching-squares contour for decision boundaries.
 * Problems in the widgets have at most a few hundred points, so plain arrays suffice.
 */
export type P2 = [number, number];
export type Kern = (a: P2, b: P2) => number;

export const linearKernel: Kern = (a, b) => a[0] * b[0] + a[1] * b[1];
export const rbfKernel = (gamma: number): Kern => (a, b) => Math.exp(-gamma * ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2));
export const polyKernel = (degree: number, gamma = 1, r = 1): Kern => (a, b) => (gamma * (a[0] * b[0] + a[1] * b[1]) + r) ** degree;

export interface SVMFit {
  alpha: number[];
  b: number;
  /** decision function f(x) = Σ αᵢyᵢK(xᵢ, x) + b */
  f: (x: P2) => number;
  /** w for the linear kernel (Σ αᵢyᵢxᵢ) */
  w: P2;
}

function finish(xs: P2[], ys: number[], k: Kern, alpha: number[], b: number): SVMFit {
  const sv = alpha.map((a, i) => [a, i] as const).filter(([a]) => a > 1e-9);
  const f = (x: P2) => sv.reduce((s, [a, i]) => s + a * ys[i]! * k(xs[i]!, x), b);
  const w: P2 = [0, 0];
  sv.forEach(([a, i]) => {
    w[0] += a * ys[i]! * xs[i]![0];
    w[1] += a * ys[i]! * xs[i]![1];
  });
  return { alpha, b, f, w };
}

/**
 * Sequential minimal optimisation for max Σαᵢ − ½ΣΣαᵢαⱼyᵢyⱼK(xᵢ, xⱼ) s.t. 0 ≤ αᵢ ≤ C, Σαᵢyᵢ = 0.
 * Working-set selection by maximal violating pair (first-order), deterministic.
 */
export function smo(xs: P2[], ys: number[], k: Kern, C: number, tol = 1e-6, maxIter = 20000): SVMFit {
  const n = xs.length;
  const K = xs.map((a) => xs.map((b) => k(a, b)));
  const alpha = new Array(n).fill(0);
  // gradient of the (minimised) objective ½αᵀQα − Σα: G = Qα − 1, initially −1
  const G = new Array(n).fill(-1);
  for (let it = 0; it < maxIter; it++) {
    // i: argmax over I_up of −yᵢGᵢ; j: argmin over I_low of −yⱼGⱼ
    let i = -1;
    let gmax = -Infinity;
    let j = -1;
    let gmin = Infinity;
    for (let t = 0; t < n; t++) {
      const yt = ys[t]!;
      const up = (yt > 0 && alpha[t] < C) || (yt < 0 && alpha[t] > 0);
      const low = (yt > 0 && alpha[t] > 0) || (yt < 0 && alpha[t] < C);
      const v = -yt * G[t];
      if (up && v > gmax) {
        gmax = v;
        i = t;
      }
      if (low && v < gmin) {
        gmin = v;
        j = t;
      }
    }
    if (i < 0 || j < 0 || gmax - gmin < tol) break;
    const yi = ys[i]!;
    const yj = ys[j]!;
    const eta = Math.max(K[i]![i]! + K[j]![j]! - 2 * K[i]![j]!, 1e-12);
    // move along the feasible direction: αᵢ += yᵢ·d, αⱼ −= yⱼ·d keeps Σαy fixed
    let d = (gmax - gmin) / eta;
    // box limits for d
    const ai = alpha[i];
    const aj = alpha[j];
    const maxI = yi > 0 ? C - ai : ai;
    const maxJ = yj > 0 ? aj : C - aj;
    d = Math.min(d, maxI, maxJ);
    alpha[i] = ai + yi * d;
    alpha[j] = aj - yj * d;
    const dai = alpha[i] - ai;
    const daj = alpha[j] - aj;
    for (let t = 0; t < n; t++) G[t] += ys[t]! * (K[t]![i]! * yi * dai + K[t]![j]! * yj * daj);
  }
  // intercept: average over free support vectors, else midpoint of the feasible interval
  let sum = 0;
  let cnt = 0;
  let lo = -Infinity;
  let hi = Infinity;
  for (let t = 0; t < n; t++) {
    const v = -ys[t]! * G[t];
    if (alpha[t] > 1e-9 && alpha[t] < C - 1e-9) {
      sum += v;
      cnt++;
    } else {
      const up = (ys[t]! > 0 && alpha[t] < C) || (ys[t]! < 0 && alpha[t] > 0);
      if (up) lo = Math.max(lo, v);
      else hi = Math.min(hi, v);
    }
  }
  const b = cnt ? sum / cnt : (Math.max(lo, -1e9) + Math.min(hi, 1e9)) / 2;
  return finish(xs, ys, k, alpha, b);
}

export interface NuFit extends SVMFit {
  rho: number;
}

/**
 * ν-SVM dual: max −½ΣΣαᵢαⱼyᵢyⱼK s.t. 0 ≤ αᵢ ≤ 1/n, Σαᵢyᵢ = 0, Σαᵢ = ν (the case ρ* > 0).
 * Both equalities say each class carries ν/2; pairs from the same class keep them fixed.
 * Returns null if ν > 2 min(n₊, n₋)/n (dual infeasible).
 */
export function nuSvm(xs: P2[], ys: number[], k: Kern, nu: number, tol = 1e-7, maxIter = 40000): NuFit | null {
  const n = xs.length;
  const cap = 1 / n;
  const idx = { 1: [] as number[], [-1]: [] as number[] } as Record<number, number[]>;
  ys.forEach((y, i) => idx[y]!.push(i));
  if (nu > (2 * Math.min(idx[1]!.length, idx[-1]!.length)) / n + 1e-12) return null;
  const K = xs.map((a) => xs.map((b) => k(a, b)));
  const alpha = new Array(n).fill(0);
  for (const c of [1, -1]) {
    let left = nu / 2;
    for (const i of idx[c]!) {
      alpha[i] = Math.min(cap, left);
      left -= alpha[i];
    }
  }
  // gradient of ½αᵀQα: G = Qα
  const G = xs.map((_, t) => alpha.reduce((s, a, u) => s + a * ys[t]! * ys[u]! * K[t]![u]!, 0));
  for (let it = 0; it < maxIter; it++) {
    let best = 0;
    let bi = -1;
    let bj = -1;
    for (const c of [1, -1]) {
      // within a class: increase i (α < cap) with the smallest G, decrease j (α > 0) with the largest G
      let i = -1;
      let j = -1;
      for (const t of idx[c]!) {
        if (alpha[t] < cap - 1e-15 && (i < 0 || G[t] < G[i])) i = t;
        if (alpha[t] > 1e-15 && (j < 0 || G[t] > G[j])) j = t;
      }
      if (i >= 0 && j >= 0 && G[j] - G[i] > best) {
        best = G[j] - G[i];
        bi = i;
        bj = j;
      }
    }
    if (bi < 0 || best < tol) break;
    const eta = Math.max(K[bi]![bi]! + K[bj]![bj]! - 2 * K[bi]![bj]!, 1e-12);
    const d = Math.min(best / eta, cap - alpha[bi], alpha[bj]);
    alpha[bi] += d;
    alpha[bj] -= d;
    const y = ys[bi]!; // same class
    for (let t = 0; t < n; t++) G[t] += ys[t]! * y * d * (K[t]![bi]! - K[t]![bj]!);
  }
  // wᵀxᵢ = yᵢGᵢ; free SVs satisfy wᵀx + b = ±ρ
  const r: Record<number, number[]> = { 1: [], [-1]: [] };
  for (let t = 0; t < n; t++) if (alpha[t] > 1e-12 && alpha[t] < cap - 1e-12) r[ys[t]!]!.push(ys[t]! * G[t]);
  const avg = (v: number[]) => v.reduce((s, a) => s + a, 0) / v.length;
  const wx = (t: number) => ys[t]! * G[t];
  const fallback = (c: number) => {
    // no free SV in the class: midpoint between the bounded and the zero-α values
    const inner = idx[c]!.filter((t) => alpha[t] >= cap - 1e-12).map(wx);
    const outer = idx[c]!.filter((t) => alpha[t] <= 1e-12).map(wx);
    const a = c > 0 ? Math.max(...inner, -Infinity) : Math.min(...inner, Infinity);
    const bnd = c > 0 ? Math.min(...outer, Infinity) : Math.max(...outer, -Infinity);
    return Number.isFinite(a) && Number.isFinite(bnd) ? (a + bnd) / 2 : Number.isFinite(a) ? a : bnd;
  };
  const rp = r[1]!.length ? avg(r[1]!) : fallback(1);
  const rm = r[-1]!.length ? avg(r[-1]!) : fallback(-1);
  const b = -(rp + rm) / 2;
  const rho = (rp - rm) / 2;
  return { ...finish(xs, ys, k, alpha, b), rho };
}

/**
 * perceptron with the given visiting order; returns (w, b) after convergence or maxEpochs. The inputs are
 * centred internally (and the bias converted back), so far-off coordinates do not slow it down.
 */
export function perceptron(xs: P2[], ys: number[], order: number[], maxEpochs = 1000): { w: P2; b: number } {
  const m: P2 = [xs.reduce((s, x) => s + x[0], 0) / xs.length, xs.reduce((s, x) => s + x[1], 0) / xs.length];
  const c = xs.map((x) => [x[0] - m[0], x[1] - m[1]] as P2);
  let w: P2 = [0, 0];
  let b = 0;
  for (let e = 0; e < maxEpochs; e++) {
    let mistakes = 0;
    for (const i of order) {
      const x = c[i]!;
      if (ys[i]! * (w[0] * x[0] + w[1] * x[1] + b) <= 0) {
        w = [w[0] + ys[i]! * x[0], w[1] + ys[i]! * x[1]];
        b += ys[i]!;
        mistakes++;
      }
    }
    if (!mistakes) break;
  }
  return { w, b: b - w[0] * m[0] - w[1] * m[1] };
}

/** convex hull (Andrew's monotone chain), counter-clockwise, without repeating the first point */
export function convexHull(pts: P2[]): P2[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: P2[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: P2[] = [];
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** distance between two convex polygons (2-D), brute force over point–segment pairs */
export function hullDistance(A: P2[], B: P2[]): number {
  const segDist = (p: P2, a: P2, b: P2) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const L = dx * dx + dy * dy;
    const t = L ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  };
  const edges = (H: P2[]) => (H.length === 1 ? [[H[0]!, H[0]!]] : H.map((p, i) => [p, H[(i + 1) % H.length]!])) as [P2, P2][];
  let best = Infinity;
  for (const p of A) for (const [a, b] of edges(B)) best = Math.min(best, segDist(p, a, b));
  for (const p of B) for (const [a, b] of edges(A)) best = Math.min(best, segDist(p, a, b));
  return best;
}

/**
 * Marching squares: line segments of {f = level} for a function sampled on a grid
 * (values[j][i] at x = xs[i], y = ys[j]).
 */
export function contour(values: number[][], xs: number[], ys: number[], level: number): [P2, P2][] {
  const segs: [P2, P2][] = [];
  const interp = (p: P2, q: P2, a: number, b: number): P2 => {
    const t = (level - a) / (b - a);
    return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
  };
  for (let j = 0; j + 1 < ys.length; j++)
    for (let i = 0; i + 1 < xs.length; i++) {
      const c: [P2, number][] = [
        [[xs[i]!, ys[j]!], values[j]![i]!],
        [[xs[i + 1]!, ys[j]!], values[j]![i + 1]!],
        [[xs[i + 1]!, ys[j + 1]!], values[j + 1]![i + 1]!],
        [[xs[i]!, ys[j + 1]!], values[j + 1]![i]!],
      ];
      const pts: P2[] = [];
      for (let e = 0; e < 4; e++) {
        const [p, a] = c[e]!;
        const [q, b] = c[(e + 1) % 4]!;
        if ((a > level) !== (b > level)) pts.push(interp(p, q, a, b));
      }
      if (pts.length === 2) segs.push([pts[0]!, pts[1]!]);
      else if (pts.length === 4) {
        segs.push([pts[0]!, pts[1]!]);
        segs.push([pts[2]!, pts[3]!]);
      }
    }
  return segs;
}

/** two points of the line {x : wᵀx + b = level}, spanning the given plot box */
export function levelLine(w: P2, b: number, level: number, xd: [number, number], yd: [number, number]): [P2, P2] | null {
  if (Math.abs(w[0]) < 1e-12 && Math.abs(w[1]) < 1e-12) return null;
  if (Math.abs(w[1]) >= Math.abs(w[0])) {
    const y = (x: number) => (level - b - w[0] * x) / w[1];
    return [
      [xd[0], y(xd[0])],
      [xd[1], y(xd[1])],
    ];
  }
  const x = (y: number) => (level - b - w[1] * y) / w[0];
  return [
    [x(yd[0]), yd[0]],
    [x(yd[1]), yd[1]],
  ];
}
