import { FLOW_SEED } from '../data/m10';
import { gradientDescent1D, gradientFlowStats, type Act } from '../math/nn';
import { check, type Checks } from './types';

export const CHECKS: Checks = {
  // the ridge between the middle and the deepest valley is at θ ≈ 1.6
  'M10.4#q5': check<{ mode: 'gd' | 'anneal'; t0: number; eta: number }>({
    figure: 'loss-landscape',
    start: { mode: 'gd', t0: -4.6, eta: 0.4 },
    solution: { mode: 'gd', t0: 1.7, eta: 0.4 },
    ok: ({ mode, t0, eta }) => mode === 'gd' && Math.abs(eta - 0.4) < 0.011 && t0 <= 1.875 && Math.abs(gradientDescent1D(t0, eta, 60).at(-1)! - 3.26) < 0.2,
  }),
  // the share grows like c^19: a scale of about 1.17 is enough
  'M10.5#q5': check<{ act: Act; depth: number; width: number; scale: number; residual: boolean }>({
    figure: 'gradient-flow',
    start: { act: 'sigmoid', depth: 10, width: 64, scale: 1, residual: false },
    solution: { act: 'relu', depth: 20, width: 64, scale: 1.2, residual: false },
    ok: (s) => s.act === 'relu' && s.depth === 20 && !s.residual && s.scale <= 1.3 && gradientFlowStats({ ...s, seed: FLOW_SEED, trials: 8 }).share[0]! >= 10,
  }),
};
