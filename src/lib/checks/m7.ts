import { GRAPHS } from '../data/m7';
import { dSeparated } from '../math/causal';
import { check, type Checks } from './types';

type Test = { mode: string; kern: string; bw: number; mp: number; mq: number; sp: number; sq: number; pValue: number };

export const CHECKS: Checks = {
  // three of 40 photos per class do it; one more is accepted
  'M7.2#q2': check<{ off: number; swapped: number }>({
    figure: 'shortcut-toy',
    start: { off: 0, swapped: 0.475 },
    solution: { off: 0.075, swapped: 0.975 },
    ok: ({ off, swapped }) => swapped >= 0.95 && off <= 0.101,
  }),
  // E keeps the collider at B open, so only the fork at C can block the path
  'M7.5#q3': check<{ id: string; a: string; b: string; Z: string[] }>({
    figure: 'd-separation',
    start: { id: 'chain', a: 'A', b: 'C', Z: [] },
    solution: { id: 'descendant', a: 'A', b: 'D', Z: ['E', 'C'] },
    ok: ({ id, a, b, Z }) => id === 'descendant' && [a, b].sort().join() === 'A,D' && Z.includes('E') && dSeparated(GRAPHS.descendant!.g, a, b, Z),
  }),
  // the p-value is the widget's own result: tests/unit/questions.test.ts confirms that the means get there
  'M7.7#q3': check<Test>({
    figure: 'mmd',
    start: { mode: 'gauss', kern: 'gauss', bw: 1, mp: -0.5, mq: 0.5, sp: 1, sq: 1, pValue: 0.005 },
    solution: { mode: 'gauss', kern: 'gauss', bw: 1, mp: -0.2, mq: 0.2, sp: 1, sq: 1, pValue: 0.085 },
    ok: ({ mode, kern, bw, mp, mq, sp, sq, pValue }) =>
      mode === 'gauss' && kern === 'gauss' && Math.abs(mq - mp) >= 0.29 && pValue > 0.05 && [bw, sp, sq].every((v) => v >= 0.7 && v <= 1.4),
  }),
};
