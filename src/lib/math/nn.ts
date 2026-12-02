import { Matrix, SingularValueDecomposition } from 'ml-matrix';
import { rng } from './rng';

/**
 * Small dense networks for M10: forward pass, backpropagation, gradient steps, matched output/loss pairs,
 * gradient flow through depth, dead ReLU units and a 1-D non-convex landscape with gradient descent and
 * simulated annealing. Layers are numbered 1..L in the text and 0..L−1 in the arrays here.
 */

export type Act = 'id' | 'sigmoid' | 'tanh' | 'relu' | 'leaky' | 'step';
/** slope of the leaky ReLU for a < 0 */
export const LEAK = 0.05;

export const sigmoid = (a: number) => 1 / (1 + Math.exp(-a));

export function act(f: Act, a: number): number {
  switch (f) {
    case 'id':
      return a;
    case 'sigmoid':
      return sigmoid(a);
    case 'tanh':
      return Math.tanh(a);
    case 'relu':
      return a > 0 ? a : 0;
    case 'leaky':
      return a > 0 ? a : LEAK * a;
    case 'step':
      return a < 0 ? 0 : 1;
  }
}

/** φ′(a); ReLU′(0) = 0 as in implementations, step′ = 0 wherever it exists */
export function dact(f: Act, a: number): number {
  switch (f) {
    case 'id':
      return 1;
    case 'sigmoid': {
      const s = sigmoid(a);
      return s * (1 - s);
    }
    case 'tanh': {
      const t = Math.tanh(a);
      return 1 - t * t;
    }
    case 'relu':
      return a > 0 ? 1 : 0;
    case 'leaky':
      return a > 0 ? 1 : LEAK;
    case 'step':
      return 0;
  }
}

export type Vec = number[];
export type Mat = number[][];

export interface Net {
  /** W[i] has shape d_{i+1} × d_i */
  W: Mat[];
  b: Vec[];
  acts: Act[];
}

export interface Forward {
  /** alpha[i]: pre-activation of layer i+1 */
  alpha: Vec[];
  /** z[0] = x, z[i] = φ(alpha[i−1]) */
  z: Vec[];
}

export interface Backward {
  /** delta[i] = ∂ℒ/∂alpha[i] */
  delta: Vec[];
  gW: Mat[];
  gb: Vec[];
}

export const matVec = (W: Mat, x: Vec): Vec => W.map((row) => row.reduce((s, w, k) => s + w * x[k]!, 0));
export const matTVec = (W: Mat, d: Vec): Vec => W[0]!.map((_, k) => W.reduce((s, row, j) => s + row[k]! * d[j]!, 0));
export const norm = (v: Vec) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));

export const matMul = (A: Mat, B: Mat): Mat => A.map((row) => B[0]!.map((_, j) => row.reduce((s, a, k) => s + a * B[k]![j]!, 0)));
export const singularValues = (M: Mat): number[] =>
  new SingularValueDecomposition(new Matrix(M), { computeLeftSingularVectors: false, computeRightSingularVectors: false }).diagonal;
/** number of singular values above tol · the largest */
export const numRank = (s: number[], tol = 1e-9) => {
  const m = Math.max(...s, 0);
  return m === 0 ? 0 : s.filter((v) => v > tol * m).length;
};

/** random dense network with entries 𝒩(0, 1/d_in) and biases 𝒩(0, biasSd²) */
export function randomNet(widths: number[], acts: Act[], seed: number, biasSd = 0.3): Net {
  const r = rng(seed);
  return {
    W: widths.slice(1).map((d, i) => Array.from({ length: d }, () => Array.from({ length: widths[i]! }, () => r.normal() / Math.sqrt(widths[i]!)))),
    b: widths.slice(1).map((d) => Array.from({ length: d }, () => biasSd * r.normal())),
    acts,
  };
}

/** W̃ = W_L⋯W_1 and b̃ = Σ_i W_L⋯W_{i+1} b_i: the affine map a linear network collapses to */
export function collapse(net: Net): { W: Mat; b: Vec } {
  let W = net.W[0]!;
  let b = net.b[0]!;
  for (let i = 1; i < net.W.length; i++) {
    b = matVec(net.W[i]!, b).map((v, j) => v + net.b[i]![j]!);
    W = matMul(net.W[i]!, W);
  }
  return { W, b };
}

export function forward(net: Net, x: Vec): Forward {
  const z: Vec[] = [x];
  const alpha: Vec[] = [];
  net.W.forEach((W, i) => {
    const a = matVec(W, z[i]!).map((v, j) => v + net.b[i]![j]!);
    alpha.push(a);
    z.push(a.map((v) => act(net.acts[i]!, v)));
  });
  return { alpha, z };
}

/** Backpropagation from ∇_{z_L}ℒ: δ_L = φ′(α_L) ⊙ ∇ℒ, δ_i = φ′(α_i) ⊙ (W_{i+1}ᵀδ_{i+1}), ∂ℒ/∂W_i = δ_i z_{i−1}ᵀ. */
export function backward(net: Net, f: Forward, gradOut: Vec): Backward {
  const L = net.W.length;
  const delta: Vec[] = new Array(L);
  delta[L - 1] = f.alpha[L - 1]!.map((a, j) => dact(net.acts[L - 1]!, a) * gradOut[j]!);
  for (let i = L - 2; i >= 0; i--) {
    const back = matTVec(net.W[i + 1]!, delta[i + 1]!);
    delta[i] = f.alpha[i]!.map((a, k) => dact(net.acts[i]!, a) * back[k]!);
  }
  const gW = delta.map((d, i) => d.map((dj) => f.z[i]!.map((zk) => dj * zk)));
  const gb = delta.map((d) => [...d]);
  return { delta, gW, gb };
}

export function sgdStep(net: Net, g: Backward, eta: number): Net {
  return {
    W: net.W.map((W, i) => W.map((row, j) => row.map((w, k) => w - eta * g.gW[i]![j]![k]!))),
    b: net.b.map((b, i) => b.map((v, j) => v - eta * g.gb[i]![j]!)),
    acts: net.acts,
  };
}

/** one example, squared loss ½‖z_L − y‖²: loss, forward and backward pass */
export function squaredStep(net: Net, x: Vec, y: Vec) {
  const f = forward(net, x);
  const out = f.z.at(-1)!;
  const loss = 0.5 * out.reduce((s, v, j) => s + (v - y[j]!) ** 2, 0);
  const g = backward(net, f, out.map((v, j) => v - y[j]!));
  return { f, g, loss };
}

/** |θ| = Σ d_i (d_{i−1} + 1) */
export const nParams = (widths: number[]) => widths.slice(1).reduce((s, d, i) => s + d * (widths[i]! + 1), 0);

/** Multiplications: forward Σ d_i d_{i−1}; backward Σ d_i d_{i−1} (outer products) + Σ_{i≥2} d_i d_{i−1} (W_iᵀδ_i); finite differences one forward pass per parameter */
export function mulCounts(widths: number[]) {
  const per = widths.slice(1).map((d, i) => d * widths[i]!);
  const fwd = per.reduce((s, v) => s + v, 0);
  const bwd = fwd + per.slice(1).reduce((s, v) => s + v, 0);
  return { forward: fwd, backward: bwd, finiteDiff: nParams(widths) * fwd };
}

/* ---------- output units and losses (M10.2) ---------- */

export const bce = (z: number, y: number) => -(y * Math.log(z) + (1 - y) * Math.log(1 - z));
/** binary cross-entropy as a function of the pre-activation, stable for large |α| */
export const bceLogit = (a: number, y: number) => Math.max(a, 0) - a * y + Math.log1p(Math.exp(-Math.abs(a)));

export function softmax(a: Vec): Vec {
  const m = Math.max(...a);
  const e = a.map((v) => Math.exp(v - m));
  const s = e.reduce((t, v) => t + v, 0);
  return e.map((v) => v / s);
}

/** −log p_c = −α_c + log Σ e^{α_m} */
export const crossEntropy = (a: Vec, c: number) => {
  const m = Math.max(...a);
  return -a[c]! + m + Math.log(a.reduce((s, v) => s + Math.exp(v - m), 0));
};

/* ---------- gradient flow through depth (M10.5, M10.6) ---------- */

export interface FlowOpts {
  act: Act;
  depth: number;
  width: number;
  /** multiplies the standard deviation √(g/d), g = 2 for ReLU-type units and 1 otherwise */
  scale: number;
  residual?: boolean;
  seed?: number;
  trials?: number;
}

export const gain = (f: Act) => (f === 'relu' || f === 'leaky' ? 2 : 1);

/**
 * Random networks z_i = φ(W_i z_{i−1}) (or z_{i−1} + φ(W_i z_{i−1}) with residual), W entries 𝒩(0, scale²·g/d),
 * input 𝒩(0, I), random output gradient. share[i] = ‖δ_{i+1}‖/‖δ_L‖ (geometric mean over trials); saturated = share
 * of units over all layers and trials whose φ′ is below 1 % of its maximum.
 */
export function gradientFlowStats(o: FlowOpts): { share: number[]; saturated: number } {
  const { act: f, depth: L, width: d, scale, residual = false, seed = 7, trials = 6 } = o;
  const sd = scale * Math.sqrt(gain(f) / d);
  const dmax = f === 'sigmoid' ? 0.25 : 1;
  const logs = new Array(L).fill(0);
  let sat = 0;
  for (let t = 0; t < trials; t++) {
    const r = rng(seed + 101 * t);
    const W: Mat[] = Array.from({ length: L }, () => Array.from({ length: d }, () => Array.from({ length: d }, () => sd * r.normal())));
    const alpha: Vec[] = [];
    let z: Vec = Array.from({ length: d }, () => r.normal());
    for (let i = 0; i < L; i++) {
      const a = matVec(W[i]!, z);
      alpha.push(a);
      const phi = a.map((v) => act(f, v));
      z = residual ? z.map((v, k) => v + phi[k]!) : phi;
    }
    // gradient with respect to z_L, then δ_i = φ′(α_i) ⊙ ∂ℒ/∂z_i and ∂ℒ/∂z_{i−1} = W_iᵀδ_i (+ ∂ℒ/∂z_i if residual)
    let gz: Vec = Array.from({ length: d }, () => r.normal());
    const norms: number[] = new Array(L);
    for (let i = L - 1; i >= 0; i--) {
      const dp = alpha[i]!.map((v) => dact(f, v));
      sat += dp.filter((v) => v < 0.01 * dmax).length;
      const delta = dp.map((v, k) => v * gz[k]!);
      norms[i] = norm(delta);
      const back = matTVec(W[i]!, delta);
      gz = residual ? gz.map((v, k) => v + back[k]!) : back;
    }
    const top = norms[L - 1]! || 1e-300;
    for (let i = 0; i < L; i++) logs[i] += Math.log(Math.max(norms[i]!, 1e-300) / top);
  }
  return { share: logs.map((s) => Math.exp(s / trials)), saturated: sat / (trials * L * d) };
}

export const gradientFlow = (o: FlowOpts) => gradientFlowStats(o).share;

/** scalar chains of E6.6: plain z_i = σ(w z_{i−1} + b_i) and residual z_i = z_{i−1} + σ(z_{i−1} + b_i); ∂z_L/∂z_0 for L = 1..maxL */
export function scalarChains(b: number[], w = 1, z0 = 0) {
  const plain: number[] = [];
  const res: number[] = [];
  let zp = z0;
  let zr = z0;
  let gp = 1;
  let gr = 1;
  for (const bi of b) {
    const ap = w * zp + bi;
    gp *= w * dact('sigmoid', ap);
    zp = sigmoid(ap);
    const ar = zr + bi;
    gr *= 1 + dact('sigmoid', ar);
    zr = zr + sigmoid(ar);
    plain.push(gp);
    res.push(gr);
  }
  return { plain, res };
}

export const binom = (n: number, k: number) => {
  let c = 1;
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
  return Math.round(c);
};

/* ---------- dead ReLU units (M10.5) ---------- */

export interface Shallow {
  w: Vec;
  c: Vec;
  v: Vec;
  b0: number;
}

/** f(x) = Σ_k v_k φ(w_k x + c_k) + b0 */
export const shallowOut = (n: Shallow, f: Act, x: number) => n.w.reduce((s, wk, k) => s + n.v[k]! * act(f, wk * x + n.c[k]!), n.b0);

/** a unit is inactive if its pre-activation is ≤ 0 on every training input */
export const inactiveUnits = (n: Shallow, xs: Vec) => n.w.map((wk, k) => xs.every((x) => wk * x + n.c[k]! <= 0));

/** full-batch gradient descent on ½·mean (f(x) − y)², returning the network after every step */
export function trainShallow(n0: Shallow, f: Act, xs: Vec, ys: Vec, eta: number, steps: number): Shallow[] {
  const out: Shallow[] = [n0];
  let n = n0;
  const N = xs.length;
  for (let s = 0; s < steps; s++) {
    const gw = n.w.map(() => 0);
    const gc = n.w.map(() => 0);
    const gv = n.w.map(() => 0);
    let gb = 0;
    xs.forEach((x, i) => {
      const r = (shallowOut(n, f, x) - ys[i]!) / N;
      gb += r;
      n.w.forEach((wk, k) => {
        const a = wk * x + n.c[k]!;
        gv[k]! += r * act(f, a);
        const d = r * n.v[k]! * dact(f, a);
        gw[k]! += d * x;
        gc[k]! += d;
      });
    });
    n = {
      w: n.w.map((v, k) => v - eta * gw[k]!),
      c: n.c.map((v, k) => v - eta * gc[k]!),
      v: n.v.map((v, k) => v - eta * gv[k]!),
      b0: n.b0 - eta * gb,
    };
    out.push(n);
  }
  return out;
}

/* ---------- a non-convex 1-D loss (M10.4) ---------- */

const well = (t: number, c: number, w: number) => Math.exp(-((t - c) ** 2) / w);
/** three valleys of different depth on [−6, 6]: minima near −3.58 (−0.37), −0.39 (−1.00) and 3.26 (−1.33, global) */
export const landscape = (t: number) => 0.025 * t * t - 0.7 * well(t, -3.7, 0.9) - 1.0 * well(t, -0.4, 0.9) - 1.6 * well(t, 3.3, 0.7);
export const landscapeGrad = (t: number, h = 1e-5) => (landscape(t + h) - landscape(t - h)) / (2 * h);

export function gradientDescent1D(t0: number, eta: number, steps: number, lo = -6, hi = 6): number[] {
  const out = [t0];
  let t = t0;
  for (let s = 0; s < steps; s++) {
    t = Math.min(hi, Math.max(lo, t - eta * landscapeGrad(t)));
    out.push(t);
  }
  return out;
}

/** Metropolis moves θ' = θ + 𝒩(0, s²), accepted with min(1, e^{−Δℒ/T}), T_k = T0·cool^k */
export function anneal1D(t0: number, T0: number, steps: number, seed: number, s = 1.2, cool = 0.99, lo = -6, hi = 6) {
  const r = rng(seed);
  const path = [t0];
  let t = t0;
  let T = T0;
  const uphillAt: number[] = [];
  for (let k = 0; k < steps; k++) {
    const prop = Math.min(hi, Math.max(lo, t + s * r.normal()));
    const dl = landscape(prop) - landscape(t);
    const u = r.uniform();
    if (dl <= 0 || u < Math.exp(-dl / T)) {
      if (dl > 0) uphillAt.push(k);
      t = prop;
    }
    path.push(t);
    T *= cool;
  }
  return { path, uphillAt };
}
