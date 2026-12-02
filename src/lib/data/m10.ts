import type { Net, Shallow } from '../math/nn';
import { rng } from '../math/rng';

/** EN.6: the 2–2–1 network with a ReLU hidden layer and identity output, trained by hand */
export const EN6 = {
  net: {
    W: [
      [
        [1, -1],
        [0.5, 1],
      ],
      [[2, 1]],
    ],
    b: [[0, -1], [0.5]],
    acts: ['relu', 'id'],
  } satisfies Net as Net,
  x: [1, 2],
  y: 1,
  eta: 0.1,
};

/** EN.10: XOR points and their classes (A: output < 0, B: output ≥ 0) */
export const XOR: { x: [number, number]; cls: 'A' | 'B' }[] = [
  { x: [1, 1], cls: 'A' },
  { x: [-1, -1], cls: 'A' },
  { x: [1, -1], cls: 'B' },
  { x: [-1, 1], cls: 'B' },
];

/** seed of the gradient-flow simulation: about 0.0002 % / 26 % / 91 % at L = 10, width 64 */
export const FLOW_SEED = 49;

/** dead ReLUs: 40 points of sin 3x + noise on [−1, 1] and a 24-unit hidden layer (3 units start inactive) */
export function deadReluSetup() {
  const r = rng(5);
  const N = 40;
  const H = 24;
  const xs = Array.from({ length: N }, (_, i) => -1 + (2 * i) / (N - 1));
  const ys = xs.map((x) => Math.sin(3 * x) + 0.1 * r.normal());
  const net: Shallow = {
    w: Array.from({ length: H }, () => r.normal() * 2),
    c: Array.from({ length: H }, () => r.normal() * 0.8),
    v: Array.from({ length: H }, () => r.normal() * 0.25),
    b0: 0,
  };
  return { xs, ys, net };
}
