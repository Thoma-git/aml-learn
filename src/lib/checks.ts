import { gpKernel, gpPosterior, type KernelKind } from './math/gp';

/**
 * What counts as solved for each "Try it in the figure" question, on the state its widget publishes.
 * `start` (the widget's initial state) must fail and `solution` must pass: tests/unit/questions.test.ts.
 */
export interface FigureCheck<S = never> {
  figure: string;
  start: S;
  solution: S;
  ok: (s: S) => boolean;
}
const check = <S>(c: FigureCheck<S>) => c as unknown as FigureCheck;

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

export const CHECKS: Record<string, FigureCheck> = {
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
