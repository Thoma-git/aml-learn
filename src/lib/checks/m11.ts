import { FREE_KEYS, FREE_QUERY, FREE_WORDS, planeScores } from '../data/m11-figures';
import { oneHead } from '../math/attention';
import { softmax } from '../math/nn';
import type { P2 } from '../math/svm';
import { check, type Checks } from './types';

export const CHECKS: Checks = {
  'M11.1#q4': check<{ tab: string; preset: string; keys: P2[]; q: P2; beta: number }>({
    figure: 'attention-lab',
    start: { tab: 'lookup', preset: 'free', keys: FREE_KEYS, q: FREE_QUERY, beta: 1 },
    solution: { tab: 'lookup', preset: 'free', keys: FREE_KEYS, q: [1.9, -1.3], beta: 3 },
    ok: ({ tab, preset, keys, q, beta }) => {
      if (tab !== 'lookup' || preset !== 'free' || !FREE_KEYS.every((k, i) => Math.hypot(k[0] - keys[i]![0], k[1] - keys[i]![1]) < 0.01)) return false;
      const w = softmax(planeScores(q, keys, beta));
      return w[FREE_WORDS.indexOf('cat')]! >= 0.445 && w[FREE_WORDS.indexOf('on')]! >= 0.445;
    },
  }),
  // a single head reaches 37 % at best for λ = 0.9, near β = 4.5
  'M11.3#q4': check<{ tab: string; lambda: number; beta: number }>({
    figure: 'heads',
    start: { tab: 'heads', lambda: 0.8, beta: 10 },
    solution: { tab: 'heads', lambda: 0.9, beta: 4.5 },
    ok: ({ tab, lambda, beta }) => tab === 'heads' && Math.abs(lambda - 0.9) < 0.006 && oneHead(lambda, beta).a >= 0.3595,
  }),
};
