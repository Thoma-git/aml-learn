import type { Merge } from '../math/foundations';

/** a small hierarchy of animals; the distance of two leaves is the height at which they first meet */
export const LEAVES = ['cat', 'lion', 'dog', 'wolf', 'trout', 'salmon'];
export const MERGES: Merge[] = [
  { left: ['cat'], right: ['lion'], height: 1 },
  { left: ['dog'], right: ['wolf'], height: 1.5 },
  { left: ['trout'], right: ['salmon'], height: 2 },
  { left: ['cat', 'lion'], right: ['dog', 'wolf'], height: 3 },
  { left: ['cat', 'lion', 'dog', 'wolf'], right: ['trout', 'salmon'], height: 5 },
];

/** events on n coin flips (1 = head) */
export const EVENTS: { id: string; label: string; test: (s: number[], n: number, eps: number) => boolean }[] = [
  { id: 'many', label: 'more than (n/2)(1 + ε) heads', test: (s, n, eps) => s.reduce((a, b) => a + b, 0) > (n / 2) * (1 + eps) },
  { id: 'first', label: 'the first flip is a head', test: (s) => s[0] === 1 },
  { id: 'even', label: 'an even number of heads', test: (s) => s.reduce((a, b) => a + b, 0) % 2 === 0 },
  { id: 'run', label: 'no two tails in a row', test: (s) => !s.some((v, i) => i > 0 && v === 0 && s[i - 1] === 0) },
];

/** functions for the convexity lab, with their domains */
export const FUNCS: { id: string; label: string; f: (x: number) => number; dom: [number, number]; y: [number, number]; convex: boolean }[] = [
  { id: 'sq', label: 'x²', f: (x) => x * x, dom: [-2, 2], y: [-1, 4.5], convex: true },
  { id: 'exp', label: 'eˣ', f: (x) => Math.exp(x), dom: [-2, 1.5], y: [-1, 4.5], convex: true },
  { id: 'tlogt', label: 't log t', f: (x) => x * Math.log(x), dom: [0.02, 3], y: [-0.6, 3.4], convex: true },
  { id: 'softplus', label: 'log(1 + eˣ)', f: (x) => Math.log1p(Math.exp(x)), dom: [-3, 3], y: [-0.5, 3.5], convex: true },
  { id: 'dip', label: 'x⁴ − 2x²', f: (x) => x ** 4 - 2 * x * x, dom: [-1.8, 1.8], y: [-1.5, 4] , convex: false },
  { id: 'sin', label: 'sin x', f: (x) => Math.sin(x), dom: [-3, 3], y: [-1.5, 1.5], convex: false },
];
