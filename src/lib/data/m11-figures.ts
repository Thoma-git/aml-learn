/** Shared by the M11 widgets and their figure questions (src/lib/checks/m11.ts). */
import type { P2 } from '../math/svm';

/** M11.1, preset "free": the words with their keys, and the query */
export const FREE_WORDS = ['cat', 'dog', 'sat', 'mat', 'on'];
export const FREE_KEYS: P2[] = [[1.6, 0.4], [1.2, 1.1], [-0.8, 1.3], [-1.3, -0.6], [0.3, -1.5]];
export const FREE_QUERY: P2 = [1.2, 0.6];

/** scores βqkᵀ/√d_k for keys in the plane */
export const planeScores = (q: P2, keys: P2[], beta: number) => keys.map((k) => (beta * (q[0] * k[0] + q[1] * k[1])) / Math.SQRT2);
