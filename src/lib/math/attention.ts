import { act, matMul, softmax, type Mat, type Vec } from './nn';
import { rng } from './rng';

/**
 * Attention for M11. Rows are row vectors, as in the course: Q = EW_Q, A = QKᵀ/√d_k, S = softmax(A) in every row,
 * O = SV. Also the closed forms of the worked examples (copy bound, average of two, one head vs two heads), cost
 * counts, sinusoidal positions, stacks of transformer blocks with an optional causal mask, the cost of writing text
 * with and without a key–value cache, and the bounds of the counting argument.
 */

export const transpose = (M: Mat): Mat => M[0]!.map((_, j) => M.map((row) => row[j]!));
export const dotRow = (a: Vec, b: Vec) => a.reduce((s, v, i) => s + v * b[i]!, 0);
export const addRows = (A: Mat, B: Mat): Mat => A.map((row, i) => row.map((v, j) => v + B[i]![j]!));

/** natural-log entropy of a probability vector */
export const entropy = (p: Vec) => -p.reduce((s, v) => (v > 0 ? s + v * Math.log(v) : s), 0);

export interface AttnOut {
  A: Mat;
  S: Mat;
  O: Mat;
}

/** scaled dot-product attention; with `causal`, row i reads rows j ≤ i only (score −∞ above the diagonal) */
export function attention(Q: Mat, K: Mat, V: Mat, causal = false, scale = true): AttnOut {
  const dk = K[0]!.length;
  const c = scale ? 1 / Math.sqrt(dk) : 1;
  const A = Q.map((q) => K.map((k) => c * dotRow(q, k)));
  const S = A.map((row, i) => {
    if (!causal) return softmax(row);
    const head = softmax(row.slice(0, i + 1));
    return row.map((_, j) => (j <= i ? head[j]! : 0));
  });
  return { A, S, O: matMul(S, V) };
}

/* ---------- closed forms of the worked examples ---------- */

/** a score ahead of all others by γ: s_j ≥ 1/(1 + (n − 1)e^{−γ}) */
export const copyBound = (n: number, gamma: number) => 1 / (1 + (n - 1) * Math.exp(-gamma));

/** q = β(k_a + k_b), orthonormal keys: weight of a (= of b) and of every other word */
export function avgTwo(beta: number, n: number) {
  const Z = 2 * Math.exp(beta) + n - 2;
  return { ab: Math.exp(beta) / Z, other: 1 / Z };
}

/** smallest β with s_a + s_b ≥ share: e^β ≥ share/(2(1 − share))·(n − 2), i.e. ln(49.5(n − 2)) for 0.99 */
export const betaMin = (n: number, share = 0.99) => Math.log((share / (2 * (1 - share))) * (n - 2));

/** one head, q = β(u_a + u_b), k_a = λu_a: s_a/s_b = e^{β(λ−1)} */
export function oneHead(lambda: number, beta: number, n = 10) {
  const ea = Math.exp(beta * lambda);
  const eb = Math.exp(beta);
  const Z = ea + eb + n - 2;
  return { a: ea / Z, b: eb / Z, other: 1 / Z };
}

/** two heads, q⁽¹⁾ = βu_a and q⁽²⁾ = βu_b */
export function twoHeads(lambda: number, beta: number, n = 10) {
  const ea = Math.exp(beta * lambda);
  const eb = Math.exp(beta);
  return { a1: ea / (ea + n - 1), other1: 1 / (ea + n - 1), b2: eb / (eb + n - 1), other2: 1 / (eb + n - 1) };
}

/* ---------- cost ---------- */

/** weights of one multi-head attention layer with d_k = d_v = d/h (biases not counted): 4d² for every h */
export const mhaWeights = (d: number, h: number) => h * (2 * d * (d / h) + d * (d / h)) + h * (d / h) * d;

/** multiplications of one multi-head attention layer on n rows */
export function mhaMults(n: number, d: number) {
  const proj = 3 * n * d * d;
  const scores = n * n * d;
  const mix = n * n * d;
  const out = n * d * d;
  return { proj, scores, mix, out, total: proj + scores + mix + out };
}

/** multiplications to write n words: recompute all rows every time, or keep a key–value cache (FFN 8d² per row) */
export function generationCost(n: number, L: number, d: number) {
  let recompute = 0;
  let cached = 0;
  for (let t = 1; t <= n; t++) {
    // one block on t rows: 3td² (Q, K, V) + t²d (scores) + t²d (mix) + td² (W_O) + 8td² (FFN)
    recompute += L * (12 * t * d * d + 2 * t * t * d);
    // the new row only: 3d² + (t + 1)d + (t + 1)d + d² + 8d²
    cached += L * (12 * d * d + 2 * (t + 1) * d);
  }
  return { recompute, cached };
}

/** numbers in the cache after n words: n keys and n values of total width d in each of L blocks */
export const cacheSize = (L: number, n: number, d: number) => 2 * L * n * d;

/* ---------- positions ---------- */

export const omega = (j: number, d: number) => 10000 ** ((-2 * j) / d);

/** sinusoidal encoding: P[i][2j] = sin(iω_j), P[i][2j+1] = cos(iω_j) */
export function posEncoding(n: number, d: number): Mat {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: d }, (_, c) => {
      const j = Math.floor(c / 2);
      return c % 2 === 0 ? Math.sin(i * omega(j, d)) : Math.cos(i * omega(j, d));
    }),
  );
}

/** p_i p_{i+k}ᵀ = Σ_j cos(kω_j) */
export const posSim = (k: number, d: number) => Array.from({ length: d / 2 }, (_, j) => Math.cos(k * omega(j, d))).reduce((s, v) => s + v, 0);

/** block-diagonal rotation R(k) with p_{i+k} = p_i R(k) */
export function rotation(k: number, d: number): Mat {
  const R = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  for (let j = 0; j < d / 2; j++) {
    const c = Math.cos(k * omega(j, d));
    const s = Math.sin(k * omega(j, d));
    R[2 * j]![2 * j] = c;
    R[2 * j]![2 * j + 1] = -s;
    R[2 * j + 1]![2 * j] = s;
    R[2 * j + 1]![2 * j + 1] = c;
  }
  return R;
}

/* ---------- transformer blocks ---------- */

export interface Head {
  WQ: Mat;
  WK: Mat;
  WV: Mat;
}
export interface Block {
  heads: Head[];
  WO: Mat;
  /** feed-forward network, hidden width 4d, ReLU */
  W1: Mat;
  W2: Mat;
}

const randMat = (r: ReturnType<typeof rng>, a: number, b: number, sd: number): Mat => Array.from({ length: a }, () => Array.from({ length: b }, () => sd * r.normal()));

export function randomBlock(d: number, h: number, seed: number): Block {
  const r = rng(seed);
  const dk = d / h;
  return {
    heads: Array.from({ length: h }, () => ({ WQ: randMat(r, d, dk, 1 / Math.sqrt(d)), WK: randMat(r, d, dk, 1 / Math.sqrt(d)), WV: randMat(r, d, dk, 1 / Math.sqrt(d)) })),
    WO: randMat(r, d, d, 1 / Math.sqrt(d)),
    W1: randMat(r, d, 4 * d, 1 / Math.sqrt(d)),
    W2: randMat(r, 4 * d, d, 1 / Math.sqrt(4 * d)),
  };
}

export function multiHead(E: Mat, heads: Head[], WO: Mat, causal = false): { O: Mat; S: Mat[] } {
  const outs = heads.map((hd) => attention(matMul(E, hd.WQ), matMul(E, hd.WK), matMul(E, hd.WV), causal));
  const cat = E.map((_, i) => outs.flatMap((o) => o.O[i]!));
  return { O: matMul(cat, WO), S: outs.map((o) => o.S) };
}

/** H = X + MHA(X), X' = H + FFN(H), the FFN acting on every row on its own */
export function blockForward(X: Mat, b: Block, causal = true): { X: Mat; S: Mat[] } {
  const m = multiHead(X, b.heads, b.WO, causal);
  const H = addRows(X, m.O);
  const F = matMul(
    matMul(H, b.W1).map((row) => row.map((v) => act('relu', v))),
    b.W2,
  );
  return { X: addRows(H, F), S: m.S };
}

/** outputs of every block of a stack (index 0: the input) */
export function stackForward(E: Mat, blocks: Block[], causal = true): Mat[] {
  const out = [E];
  for (const b of blocks) out.push(blockForward(out.at(-1)!, b, causal).X);
  return out;
}

/* ---------- counting (M11.7) ---------- */

/** weight band of bounded scores and the largest move of the output when one word changes */
export const weightBand = (T: number, A: number) => ({ lo: Math.exp(-2 * A) / T, hi: Math.exp(2 * A) / T });
export const oneWordMove = (T: number, A: number, B: number) => (3 * B * Math.exp(2 * A)) / T;
