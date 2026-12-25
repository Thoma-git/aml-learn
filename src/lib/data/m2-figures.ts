import { mean, variance, type Mix2 } from '../math/estimation';
import { rng } from '../math/rng';

/** M2.11: 60 points from two sources, shared by the widget and its figure question (src/lib/checks/m2.ts) */
const g = rng(29);
export const MIX_DATA = [...Array.from({ length: 24 }, () => -1.6 + 0.5 * g.normal()), ...Array.from({ length: 36 }, () => 1.2 + 0.9 * g.normal())];
/** component 1 sits on the first data point with width s1, component 2 covers all data */
const ALL_MU = mean(MIX_DATA);
const ALL_S = Math.sqrt(variance(MIX_DATA));
export const collapsedMix = (s1: number): Mix2 => ({ pi: 0.3, mu1: MIX_DATA[0]!, s1, mu2: ALL_MU, s2: ALL_S });
/** the smallest width the variance floor allows */
export const WIDTH_FLOOR = 0.1;
/** log-likelihood of the best fit EM finds (from start A) */
export const BEST_FIT_LL = -94.4;
