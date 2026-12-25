import { biasVariance } from '../math/biasvar';
import { adaRound, type Round } from '../math/ensembles';
import { lqBall, quad, type P2, type Sym2 } from '../math/geometry2d';
import { RidgeSVD, dot, polyDesign, polyRow, ridgeSolve } from '../math/regression';
import { discData, fStar, sineSample } from './m3';

/** The models behind the M3 figures, shared by the widgets and the figure questions (src/lib/checks/m3.ts). */

/** M3.1: a cubic fitted to 30 noisy samples of f* */
export function noisySample(sigma: number) {
  const { xs, eps } = sineSample(30, 11);
  const ys = xs.map((x, i) => fStar(x) + sigma * eps[i]!);
  const w = ridgeSolve(polyDesign(xs, 3, [0, 1]), ys, 0);
  return { xs, ys, fhat: (x: number) => dot(polyRow(x, 3, [0, 1]), w) };
}

/** M3.4: polynomials of degree 0–10 on 120 resampled training sets, and the degree with the lowest total error */
export const DEGREES = Array.from({ length: 11 }, (_, k) => k);
export function polynomialErrors(n: number, sigma: number) {
  const sim = biasVariance({ f: fStar, sigma, n, degrees: DEGREES, R: 120, seed: 4, gridSize: 81 });
  return { ...sim, best: sim.results.reduce((b, r) => (r.bias2 + r.variance < b.bias2 + b.variance ? r : b)) };
}

/** M3.6: degree-9 polynomial features on 15 points */
export const RIDGE_DEGREE = 9;
export function ridgeExample() {
  const { xs, eps } = sineSample(15, 21);
  const ys = xs.map((x, i) => fStar(x) + 0.25 * eps[i]!);
  return { xs, ys, ridge: new RidgeSVD(polyDesign(xs, RIDGE_DEGREE, [0, 1]), ys) };
}

/** M3.7 and M3.8: shape of the squared-error contours */
export const CONTOUR: Sym2 = [
  [1.6, 0.6],
  [0.6, 1],
];
/** M3.8: size of the ball Σ|βⱼ|^q ≤ t^q */
export const BRIDGE_T = 1.2;
/** M3.8: where growing contours around c first touch the ball */
export function bridgeContact(q: number, c: P2): P2 {
  if (Math.abs(c[0]) ** q + Math.abs(c[1]) ** q <= BRIDGE_T ** q) return c;
  return lqBall(q, BRIDGE_T, 1440).reduce((b, p) => (quad(CONTOUR, p, c) < quad(CONTOUR, b, c) ? p : b));
}

/** M3.11: AdaBoost with stumps on a disc; `flip` gives the most central point the wrong label */
export const ADA_ROUNDS = 40;
export const ADA_DATA = discData(50, 0, 4);
const centreDist = (p: P2) => Math.hypot(p[0] - 0.5, p[1] - 0.5);
export const ADA_FLIPPED = ADA_DATA.x.reduce((b, p, i) => (centreDist(p) < centreDist(ADA_DATA.x[b]!) ? i : b), 0);
export const adaLabels = (flip: boolean) => ADA_DATA.y.map((v, i) => (flip && i === ADA_FLIPPED ? -v : v));
export function adaRounds(flip: boolean, nu: number, count = ADA_ROUNDS): Round[] {
  const y = adaLabels(flip);
  const out: Round[] = [];
  let w = ADA_DATA.x.map(() => 1 / ADA_DATA.x.length);
  for (let k = 0; k < count; k++) {
    const r = adaRound(ADA_DATA.x, y, w, nu);
    out.push(r);
    w = r.w;
  }
  return out;
}
