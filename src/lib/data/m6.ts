/**
 * Synthetic data for M6 (fixed seeds).
 * - GRAPH: twelve vertices in four groups of three at the corners of a square; edge weights fall with distance,
 *   so pulling T and U from opposite corners is cheap, and the two diagonals compete.
 * - costCurve: a one-dimensional cost r(x) with two wells of different depth for the Gibbs explorer.
 * - DICE: the dice of the entropy unit.
 */
import { rng } from '../math/rng';

export type P2 = [number, number];

export const GRAPH_K = 3;

export const GRAPH_POS: P2[] = (() => {
  const r = rng(61);
  const corners: P2[] = [
    [1, 1],
    [5, 1],
    [5, 5],
    [1, 5],
  ];
  const out: P2[] = [];
  for (const c of corners)
    for (let i = 0; i < 3; i++) {
      const a = (2 * Math.PI * i) / 3 + r.uniform();
      out.push([c[0] + 0.55 * Math.cos(a), c[1] + 0.55 * Math.sin(a)]);
    }
  return out;
})();

/** true edge weights W_ij = exp(−d_ij / 1.6) on the complete graph */
export const GRAPH_W: number[][] = GRAPH_POS.map((p, i) => GRAPH_POS.map((q, j) => (i === j ? 0 : Math.exp(-Math.hypot(p[0] - q[0], p[1] - q[1]) / 1.6))));

/** cost r(x) on [0, 4]: a deep well near x = 1, a shallower one near x = 3 */
export const costCurve = (x: number) => 0.35 * (x - 1) ** 2 * (x - 3.1) ** 2 + 0.25 * x + 0.2;

export const DICE: { name: string; p: number[] }[] = [
  { name: 'always six', p: [0, 0, 0, 0, 0, 1] },
  { name: 'loaded', p: [0.05, 0.05, 0.1, 0.1, 0.2, 0.5] },
  { name: 'one face 0.9', p: [0.9, 0.02, 0.02, 0.02, 0.02, 0.02] },
  { name: 'fair', p: [1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6] },
];
