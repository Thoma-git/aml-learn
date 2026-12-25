import { LAB_INPUTS, LAB_KERNELS, PAIR_KERNELS, combine, isPsd, pairCorrelation, type LabOp } from '../data/m4-figures';
import { gpKernel, gpPosterior, gram, symEigenvalues, type KernelKind } from '../math/gp';
import { check, type Checks } from './types';

interface GPState {
  kind: KernelKind;
  ell: number;
  sf: number;
  sn: number;
  pts: [number, number][];
}
const GP_START: GPState = {
  kind: 'rbf',
  ell: 0.8,
  sf: 1,
  sn: 0.1,
  pts: [
    [-2.4, -0.5],
    [-1.3, 0.8],
    [-0.4, 0.3],
    [1.1, 1.1],
    [2.2, -0.4],
  ],
};

/** bytes of the n × n Gram matrix, 8 per entry */
const gramBytes = (logn: number) => 8 * Math.round(10 ** logn) ** 2;

export const CHECKS: Checks = {
  // the angle depends on the distance only: 60° at |x − x′| = √(2 ln 2) ≈ 1.18, wherever x is
  'M4.3#q1': check<{ x: number; xp: number }>({
    figure: 'feature-scaling',
    start: { x: 2, xp: 0.5 },
    solution: { x: 2.6, xp: 1.42 },
    ok: ({ x, xp }) => x >= 2.5 && Math.abs(Math.exp(-((x - xp) ** 2) / 2) - 0.5) <= 0.015,
  }),
  // the largest slider step (0.1) whose Gram matrix still fits into 16 GB
  'M4.4#q4': check<{ logn: number }>({
    figure: 'kernel-ridge',
    start: { logn: 4 },
    solution: { logn: 4.6 },
    ok: ({ logn }) => gramBytes(logn) <= 16e9 && gramBytes(logn + 0.1) > 16e9,
  }),
  // among the lab's kernels only polynomial − linear works
  'M4.7#q7': check<{ k1: string; k2: string; op: LabOp }>({
    figure: 'kernel-lab',
    start: { k1: 'rbf', k2: 'per', op: 'one' },
    solution: { k1: 'poly', k2: 'lin', op: 'diff' },
    ok: ({ k1, k2, op }) => {
      const a = LAB_KERNELS[k1]!;
      const b = LAB_KERNELS[k2]!;
      return op === 'diff' && k1 !== k2 && a.valid && b.valid && isPsd(symEigenvalues(gram(combine(a.k, b.k, op), LAB_INPUTS)));
    },
  }),
  // only the linear kernel can do it: inputs on opposite sides of 0
  'M4.8#q1': check<{ kind: string; ell: number; sn: number; x1: number; x2: number }>({
    figure: 'two-outputs',
    start: { kind: 'rbf', ell: 1, sn: 0.2, x1: -0.6, x2: 0.4 },
    solution: { kind: 'lin', ell: 1, sn: 0.2, x1: -2, x2: 2 },
    ok: ({ kind, ell, sn, x1, x2 }) => pairCorrelation(PAIR_KERNELS[kind]!.k(ell), x1, x2, sn) <= -0.5,
  }),
  // the band pinches at every observation, but midway between neighbours the prior is back
  'M4.9#q4': check<GPState>({
    figure: 'gp-regression',
    start: GP_START,
    solution: { ...GP_START, ell: 0.15 },
    ok: ({ kind, ell, sf, sn, pts }) => {
      if (pts.length < 3) return false;
      const xs = pts.map((p) => p[0]).sort((a, b) => a - b);
      const mids = xs.slice(1).map((x, i) => (x + xs[i]!) / 2);
      const post = (at: number[]) => gpPosterior(gpKernel(kind, ell, sf), pts.map((p) => p[0]), pts.map((p) => p[1]), sn * sn, at);
      const between = post(mids);
      return (
        post(xs).varF.every((v) => Math.sqrt(v) <= 0.25 * sf) &&
        between.varF.every((v) => Math.sqrt(v) >= 0.95 * sf) &&
        between.mean.every((m) => Math.abs(m) <= 0.15)
      );
    },
  }),
};
