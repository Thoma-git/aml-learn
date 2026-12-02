/** Path helpers for the static line drawings (sketches) in content components. */

const f = (v: number) => +v.toFixed(1);

/** straight arrow with an open head of size h */
export function arrow(x1: number, y1: number, x2: number, y2: number, h = 5): string {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const p = (da: number) => `${f(x2 - h * Math.cos(a + da))} ${f(y2 - h * Math.sin(a + da))}`;
  return `M${x1} ${y1} L${x2} ${y2} M${p(0.5)} L${x2} ${y2} L${p(-0.5)}`;
}

export type Mood = 'smile' | 'neutral' | 'frown';

/** eyes and mouth of a face of radius r centred at (cx, cy); draw the head circle separately */
export function faceFeatures(cx: number, cy: number, r: number, mood: Mood = 'smile'): string {
  const e = Math.max(1, r * 0.09);
  const eye = (x: number) => `M${f(x - e)} ${f(cy - 0.22 * r)} a${f(e)} ${f(e)} 0 1 0 ${f(2 * e)} 0 a${f(e)} ${f(e)} 0 1 0 ${f(-2 * e)} 0`;
  const my = cy + 0.38 * r;
  const bend = mood === 'smile' ? 0.22 * r : mood === 'frown' ? -0.18 * r : 0;
  const mouth = `M${f(cx - 0.36 * r)} ${f(my)} Q${f(cx)} ${f(my + bend)} ${f(cx + 0.36 * r)} ${f(my)}`;
  return `${eye(cx - 0.35 * r)} ${eye(cx + 0.35 * r)} ${mouth}`;
}

/**
 * A face as a camera sees it: an n × n grid of grey levels in [0, 1] (1 = dark), with optional
 * measurement noise from `noise()` (standard normal draws) scaled by `sigma`.
 */
export function pixelFace(n: number, noise?: () => number, sigma = 0): number[][] {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      const u = (2 * (j + 0.5)) / n - 1;
      const v = (2 * (i + 0.5)) / n - 1;
      let g = 0.06;
      if (u * u + v * v < 0.8) g = 0.28;
      if (Math.hypot(Math.abs(u) - 0.36, v + 0.22) < 0.2) g = 0.9;
      if (Math.abs(v - 0.42) < 0.14 && Math.abs(u) < 0.42) g = 0.7;
      if (noise) g += sigma * noise();
      return Math.min(1, Math.max(0, g));
    }),
  );
}

/** polyline through y = fn(x) for x from x0 to x1 in `n` steps, as an SVG path */
export function curve(fn: (x: number) => number, x0: number, x1: number, n = 60): string {
  return `M${Array.from({ length: n + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / n;
    return `${f(x)} ${f(fn(x))}`;
  }).join(' L')}`;
}

/** a bump exp(−((x − c)/s)²/2) of height h standing on y = base */
export const bump = (c: number, s: number, h: number, base: number) => (x: number) => base - h * Math.exp(-(((x - c) / s) ** 2) / 2);
