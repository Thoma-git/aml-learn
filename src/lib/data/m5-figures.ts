import type { P2 } from '../math/svm';
import { circles, twoClouds, xor } from './m5';

/** Data shared by the M5 widgets and their figure questions (src/lib/checks/m5.ts). */

/** M5.5 / M5.6: the draggable points, five of each class */
export const STREET_POINTS: P2[] = [[4, 4.5], [5, 3.4], [4.6, 5.6], [5.6, 4.8], [3.3, 5.6], [1, 1.5], [2.1, 1], [1.5, 2.6], [2.7, 2.3], [0.8, 3.4]];
export const STREET_LABELS = [1, 1, 1, 1, 1, -1, -1, -1, -1, -1];
/** M5.7: overlapping classes */
export const SOFT_DATA = twoClouds(40, 2.2, 14, 0.8);
/** M5.8: data no line separates */
export const KERNEL_DATA = { circles: circles(), xor: xor(), clouds: twoClouds(60, 2.6, 21, 0.75) };
