import { rng } from '../math/rng';
import type { P2 } from '../math/svm';

/** Seeded synthetic data for module M5 (convex optimisation and SVMs). */

/**
 * M5.0: island groups as (longitude, latitude) in degrees (west negative), rounded public coordinates.
 * Portugal's westernmost islands against the Caribbean islands Columbus had reached by 1494.
 */
export const ISLANDS: { name: string; p: P2; side: 1 | -1 }[] = [
  { name: 'Flores', p: [-31.2, 39.4], side: 1 },
  { name: 'Corvo', p: [-31.1, 39.7], side: 1 },
  { name: 'São Miguel', p: [-25.5, 37.8], side: 1 },
  { name: 'Madeira', p: [-17.0, 32.7], side: 1 },
  { name: 'Santo Antão', p: [-25.1, 17.1], side: 1 },
  { name: 'Brava', p: [-24.7, 14.85], side: 1 },
  { name: 'Santiago', p: [-23.6, 15.1], side: 1 },
  { name: 'Guadeloupe', p: [-61.6, 16.2], side: -1 },
  { name: 'Dominica', p: [-61.4, 15.4], side: -1 },
  { name: 'Antigua', p: [-61.8, 17.1], side: -1 },
  { name: 'Puerto Rico', p: [-66.5, 18.2], side: -1 },
  { name: 'Hispaniola', p: [-70.7, 19.0], side: -1 },
  { name: 'Cuba', p: [-77.8, 21.5], side: -1 },
];
/** the papal line of 1493 (100 leagues west of the Azores and Cape Verde) and the Tordesillas line of 1494 */
export const LINE_1493 = -38;
export const LINE_1494 = -46.6;

/** M5.1: patients – temperature (°C) and cough duration (weeks); sick = +1, healthy = −1; separable */
export function patients(seed = 3): { x: P2[]; y: number[] } {
  const g = rng(seed);
  const x: P2[] = [];
  const y: number[] = [];
  for (let i = 0; i < 12; i++) {
    x.push([38.3 + 0.55 * g.normal(), 1.9 + 0.45 * g.normal()]);
    y.push(1);
    x.push([36.9 + 0.35 * g.normal(), 0.7 + 0.4 * g.normal()]);
    y.push(-1);
  }
  // keep a clear gap: push points that fall on the wrong side of 37.6 + 0.5(1.3 − c) outwards
  x.forEach((p, i) => {
    const s = p[0] - 37.6 + 0.5 * (p[1] - 1.3);
    if (y[i]! * s < 0.25) p[0] += y[i]! * (0.25 - y[i]! * s);
  });
  return { x, y };
}

/** two Gaussian clouds; `gap` separates them (large gap → separable) */
export function twoClouds(n: number, gap: number, seed: number, sd = 0.7): { x: P2[]; y: number[] } {
  const g = rng(seed);
  const x: P2[] = [];
  const y: number[] = [];
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? 1 : -1;
    x.push([(c * gap) / 2 + sd * g.normal(), (c * gap) / 3 + sd * g.normal()]);
    y.push(c);
  }
  return { x, y };
}

/** M5.8: concentric circles and XOR, each with 60 points */
export function circles(seed = 9): { x: P2[]; y: number[] } {
  const g = rng(seed);
  const x: P2[] = [];
  const y: number[] = [];
  for (let i = 0; i < 60; i++) {
    const inner = i % 2 === 0;
    const r = inner ? 0.7 + 0.25 * g.uniform() : 1.6 + 0.35 * g.uniform();
    const t = 2 * Math.PI * g.uniform();
    x.push([r * Math.cos(t), r * Math.sin(t)]);
    y.push(inner ? 1 : -1);
  }
  return { x, y };
}
export function xor(seed = 10): { x: P2[]; y: number[] } {
  const g = rng(seed);
  const x: P2[] = [];
  const y: number[] = [];
  for (let i = 0; i < 60; i++) {
    const sx = g.uniform() < 0.5 ? -1 : 1;
    const sy = g.uniform() < 0.5 ? -1 : 1;
    x.push([sx * (0.35 + 1.4 * g.uniform()), sy * (0.35 + 1.4 * g.uniform())]);
    y.push(sx * sy);
  }
  return { x, y };
}
