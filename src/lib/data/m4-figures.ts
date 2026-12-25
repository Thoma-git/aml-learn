import { expKernel, linearK, periodic, polyK, rbf, type Kernel } from '../math/gp';

/** Models shared by the M4 widgets and their figure questions (src/lib/checks/m4.ts). */

/** M4.7 kernel lab: the kernels to combine, and the inputs of the Gram matrix; `valid: false` = not a kernel */
export const LAB_KERNELS: Record<string, { label: string; k: Kernel; valid: boolean }> = {
  lin: { label: 'linear xz', k: linearK(0), valid: true },
  poly: { label: 'polynomial (1 + xz)²', k: polyK(2, 1), valid: true },
  rbf: { label: 'RBF exp(−(x − z)²/2)', k: rbf(1), valid: true },
  exp: { label: 'exponential exp(−|x − z|)', k: expKernel(1), valid: true },
  per: { label: 'periodic, period 2', k: periodic(1, 2), valid: true },
  cos: { label: 'cos(x − z)', k: (x, z) => Math.cos(x - z), valid: true },
  quart: { label: 'exp(−(x − z)⁴)', k: (x, z) => Math.exp(-((x - z) ** 4)), valid: false },
};
export const LAB_INPUTS = Array.from({ length: 61 }, (_, i) => -3 + i / 10);
export type LabOp = 'one' | 'sum' | 'prod' | 'diff';
export const combine = (a: Kernel, b: Kernel, op: LabOp): Kernel =>
  op === 'sum' ? (x, z) => a(x, z) + b(x, z) : op === 'prod' ? (x, z) => a(x, z) * b(x, z) : op === 'diff' ? (x, z) => a(x, z) - b(x, z) : a;
/** smallest eigenvalue within rounding error of 0 or above (eigenvalues sorted ascending) */
export const isPsd = (eigs: number[]) => eigs[0]! >= -1e-9 * Math.max(...eigs.map(Math.abs));

/** M4.8: kernels of the two-output figure */
export const PAIR_KERNELS: Record<string, { label: string; k: (ell: number) => Kernel }> = {
  rbf: { label: 'RBF', k: (l) => rbf(l) },
  exp: { label: 'exponential', k: (l) => expKernel(l) },
  lin: { label: 'linear 1 + xz', k: () => linearK(1) },
};
/** correlation of the two noisy outputs */
export const pairCorrelation = (k: Kernel, x1: number, x2: number, sn: number) =>
  k(x1, x2) / Math.sqrt((k(x1, x1) + sn * sn) * (k(x2, x2) + sn * sn));
