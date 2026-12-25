import { KERNEL_DATA, SOFT_DATA, STREET_LABELS, STREET_POINTS } from '../data/m5-figures';
import { linearKernel, polyKernel, rbfKernel, smo, type P2, type SVMFit } from '../math/svm';
import { check, type Checks } from './types';

/** hard-margin fit of the draggable points; null when no line separates them */
function street(pts: P2[]): { width: number; support: number } | null {
  const fit = smo(pts, STREET_LABELS, linearKernel, 1e6, 1e-9);
  if (!pts.every((p, i) => STREET_LABELS[i]! * fit.f(p) > 1 - 1e-3)) return null;
  return { width: 2 / Math.hypot(...fit.w), support: fit.alpha.filter((a) => a > 1e-6).length };
}
const movePoint = (index: number, to: P2): P2[] => STREET_POINTS.map((p, i) => (i === index ? to : p));
const mistakes = (d: { x: P2[]; y: number[] }, fit: SVMFit) => d.x.filter((p, i) => d.y[i]! * fit.f(p) <= 0).length;

type KernelState = { set: keyof typeof KERNEL_DATA; kind: 'lin' | 'poly' | 'rbf'; logGamma: number; logC: number };

export const CHECKS: Checks = {
  // the floor is an equality (λ takes both signs), the edge an inequality (α ≥ 0): drone below and outside the disk
  'M5.2#q2': check<{ lambda: number; alpha: number }>({
    figure: 'drone-kkt',
    start: { lambda: 2.4, alpha: 0.6 },
    solution: { lambda: -2, alpha: 0.6 },
    ok: ({ lambda, alpha }) => lambda <= -0.5 && alpha >= 0.1,
  }),
  // θ(α) = −1/(4α): a gap of at most 0.02 needs α ≥ 12.5
  'M5.4#q1': check<{ key: string; a: number }>({
    figure: 'duality-gap',
    start: { key: 'sq', a: 0.73 },
    solution: { key: 'limit', a: 15 },
    ok: ({ key, a }) => key === 'limit' && 1 / (4 * a) <= 0.0201,
  }),
  // only point 9, alone on its edge of the street, gives that much room
  'M5.5#q1': check<{ pts: P2[] }>({
    figure: 'svm-street',
    start: { pts: STREET_POINTS },
    solution: { pts: movePoint(8, [1.75, 2.25]) },
    ok: ({ pts }) => {
      const moved = pts.filter((p, i) => Math.hypot(p[0] - STREET_POINTS[i]![0], p[1] - STREET_POINTS[i]![1]) > 0.1).length;
      return moved === 1 && (street(pts)?.width ?? 0) >= 2.9;
    },
  }),
  'M5.6#q3': check<{ pts: P2[] }>({
    figure: 'svm-dual',
    start: { pts: STREET_POINTS },
    solution: { pts: movePoint(1, [6.25, 6.25]) },
    ok: ({ pts }) => street(pts)?.support === 2,
  }),
  // the classes are separable after all, but only by a street less than a fifth as wide
  'M5.7#q1': check<{ view: string; logC: number }>({
    figure: 'soft-margin',
    start: { view: 'one', logC: 0 },
    solution: { view: 'one', logC: 2 },
    ok: ({ view, logC }) => view === 'one' && mistakes(SOFT_DATA, smo(SOFT_DATA.x, SOFT_DATA.y, linearKernel, 10 ** logC, 1e-6)) === 0,
  }),
  // no training mistake, but at least 90 % of the points are support vectors
  'M5.8#q2': check<KernelState>({
    figure: 'kernel-svm',
    start: { set: 'circles', kind: 'rbf', logGamma: 0, logC: 0 },
    solution: { set: 'circles', kind: 'rbf', logGamma: 2, logC: 0 },
    ok: ({ set, kind, logGamma, logC }) => {
      const d = KERNEL_DATA[set];
      const k = kind === 'lin' ? linearKernel : kind === 'poly' ? polyKernel(2, 1, 1) : rbfKernel(10 ** logGamma);
      const fit = smo(d.x, d.y, k, 10 ** logC, 1e-4, 8000);
      return mistakes(d, fit) === 0 && fit.alpha.filter((a) => a > 1e-7).length >= 0.9 * d.x.length;
    },
  }),
};
