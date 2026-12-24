/**
 * Building blocks for the static drawings: symbol-card pictures (src/lib/symbol-sketches/) and the
 * explanatory figures (src/components/figures/). Every function returns SVG markup as a string, so a
 * drawing is a list of parts. Colours are the concept colours of design rule 1. Build time only.
 */
export type Ink = 'data' | 'truth' | 'est' | 'prior' | 'lik' | 'post' | 'constraint' | 'text' | 'muted' | 'bg' | 'surface';
export type Pt = readonly [number, number];
export type Fn = (x: number) => number;

const num = (v: number) => String(+v.toFixed(1));
export const color = (c: Ink) => (c === 'text' ? 'var(--text)' : c === 'muted' ? 'var(--text-muted)' : c === 'bg' ? 'var(--bg)' : c === 'surface' ? 'var(--surface)' : `var(--c-${c})`);
/** text shade of a colour (≥ 4.5:1) */
export const ink = (c: Ink) => (c === 'text' || c === 'muted' || c === 'bg' || c === 'surface' ? color(c) : `var(--c-${c}-ink)`);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export interface Stroke {
  c?: Ink;
  w?: number;
  /** true = "5 3" */
  dash?: boolean | string;
  fill?: Ink;
  /** opacity of the fill */
  fo?: number;
  o?: number;
}
const attrs = ({ c = 'muted', w = 1.5, dash, fill, fo = 1, o }: Stroke) =>
  `stroke="${w === 0 ? 'none' : color(c)}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash === true ? '5 3' : dash}"` : ''} fill="${fill ? color(fill) : 'none'}"${fill && fo !== 1 ? ` fill-opacity="${fo}"` : ''}${o === undefined ? '' : ` opacity="${o}"`}`;

export const path = (d: string, s: Stroke = {}) => `<path d="${d}" ${attrs(s)}/>`;
export const line = (x1: number, y1: number, x2: number, y2: number, s: Stroke = {}) => path(`M${num(x1)} ${num(y1)} L${num(x2)} ${num(y2)}`, s);
export const poly = (pts: readonly Pt[], s: Stroke = {}, closed = false) => path(`M${pts.map(([x, y]) => `${num(x)} ${num(y)}`).join(' L')}${closed ? ' Z' : ''}`, s);
export const sample = (f: Fn, a: number, b: number, n = 80): Pt[] => Array.from({ length: n + 1 }, (_, i) => [a + ((b - a) * i) / n, f(a + ((b - a) * i) / n)] as const);
/** y = f(x) in pixel coordinates */
export const curve = (f: Fn, a: number, b: number, s: Stroke = {}, n = 80) => poly(sample(f, a, b, n), { w: 2.2, ...s });
/** filled area between f and a horizontal base line */
export const area = (f: Fn, a: number, b: number, base: number, s: Stroke = {}, n = 80) => poly([[a, base], ...sample(f, a, b, n), [b, base]], { w: 0, fo: 0.25, ...s }, true);
export const dot = (x: number, y: number, s: Stroke & { r?: number } = {}) =>
  `<circle cx="${num(x)}" cy="${num(y)}" r="${s.r ?? 3.2}" ${attrs({ c: s.c ?? 'data', w: s.w ?? 1.2, fill: s.fill ?? s.c ?? 'data', ...(s.fo === undefined ? {} : { fo: s.fo }), ...(s.o === undefined ? {} : { o: s.o }), ...(s.dash ? { dash: s.dash } : {}) })}/>`;
export const dots = (pts: readonly Pt[], s: Stroke & { r?: number } = {}) => pts.map(([x, y]) => dot(x, y, s)).join('');
export const rect = (x: number, y: number, w: number, h: number, s: Stroke & { rx?: number } = {}) =>
  `<rect x="${num(x)}" y="${num(y)}" width="${num(Math.max(0, w))}" height="${num(Math.max(0, h))}" rx="${s.rx ?? 0}" ${attrs(s)}/>`;
export const ellipse = (cx: number, cy: number, rx: number, ry: number, s: Stroke & { rot?: number } = {}) =>
  `<ellipse cx="${num(cx)}" cy="${num(cy)}" rx="${num(rx)}" ry="${num(ry)}"${s.rot ? ` transform="rotate(${num(s.rot)} ${num(cx)} ${num(cy)})"` : ''} ${attrs(s)}/>`;
/** a cross of half-width r, the second class next to `dot` */
export const cross = (x: number, y: number, s: Stroke & { r?: number } = {}) => {
  const r = s.r ?? 3.4;
  return path(`M${num(x - r)} ${num(y - r)} L${num(x + r)} ${num(y + r)} M${num(x - r)} ${num(y + r)} L${num(x + r)} ${num(y - r)}`, { c: 'data', w: 1.8, ...s });
};
/** straight arrow with an open head of size h; `both` puts a head on either end */
export const arrow = (x1: number, y1: number, x2: number, y2: number, s: Stroke & { h?: number; both?: boolean } = {}) => {
  const h = s.h ?? 5;
  const head = (x: number, y: number, a: number) => `M${num(x - h * Math.cos(a + 0.5))} ${num(y - h * Math.sin(a + 0.5))} L${num(x)} ${num(y)} L${num(x - h * Math.cos(a - 0.5))} ${num(y - h * Math.sin(a - 0.5))}`;
  const a = Math.atan2(y2 - y1, x2 - x1);
  const { dash, ...solid } = s;
  return line(x1, y1, x2, y2, { ...solid, ...(dash ? { dash } : {}) }) + path(head(x2, y2, a) + (s.both ? ` ${head(x1, y1, a + Math.PI)}` : ''), solid);
};

export interface TextOpt {
  c?: Ink;
  at?: 'start' | 'middle' | 'end';
  /** font size in SVG units; the default depends on the frame (11 in cards, 12.5 in figures) */
  size?: number;
  b?: boolean;
  i?: boolean;
  mono?: boolean;
  rot?: number;
}
export const text = (x: number, y: number, s: string, { c = 'text', at = 'start', size, b, i, mono, rot }: TextOpt = {}) =>
  `<text x="${num(x)}" y="${num(y)}" text-anchor="${at}" class="ss-text" style="fill:${ink(c)}${c === 'bg' ? ';stroke:none' : ''}${size ? `;font-size:${size}px` : ''}${b ? ';font-weight:600' : ''}${i ? ';font-style:italic' : ''}${mono ? ';font-family:ui-monospace,SFMono-Regular,Menlo,monospace' : ''}"${rot ? ` transform="rotate(${rot} ${num(x)} ${num(y)})"` : ''}>${esc(s)}</text>`;
/** small muted remark */
export const note = (x: number, y: number, s: string, o: TextOpt = {}) => text(x, y, s, { c: 'muted', size: 9, ...o });

/** x and y axis with the corner at (x0, y0) */
export const axes = (x0: number, y0: number, x1: number, y1: number) => path(`M${x0} ${y1} L${x0} ${y0} L${x1} ${y0}`, { w: 1 });
export const base = (x0: number, x1: number, y: number) => line(x0, y, x1, y, { w: 1 });

/** bars of the given heights (pixels) standing on y = base; returns markup, `bx(i)` gives a bar's centre */
export const bars = (x0: number, w: number, gap: number, baseY: number, h: readonly number[], s: Stroke = {}) =>
  h.map((v, i) => rect(x0 + i * (w + gap), baseY - v, w, v, { w: 0, fill: s.c ?? 'muted', fo: 0.8, rx: 1, ...s })).join('');
/** Gaussian bump of height h standing on y = base */
export const bump = (c: number, s: number, h: number, baseY: number): Fn => (x) => baseY - h * Math.exp(-(((x - c) / s) ** 2) / 2);
/** linear scale */
export const scale = (d0: number, d1: number, r0: number, r1: number): Fn => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
/** matrix as a grid of grey (or concept-coloured) cells, values in [0, 1] */
export const grid = (x0: number, y0: number, cell: number, m: readonly (readonly number[])[], c: Ink = 'data') =>
  m.map((row, i) => row.map((v, j) => rect(x0 + j * cell, y0 + i * cell, cell, cell, { w: 0.5, c: 'muted', fill: c, fo: +Math.min(1, Math.max(0, v)).toFixed(2) })).join('')).join('');
/** rounded box with centred lines of text */
export const box = (x: number, y: number, w: number, h: number, lines: readonly string[], s: Stroke & TextOpt = {}) => {
  const size = s.size ?? 11;
  const top = y + h / 2 - ((lines.length - 1) * size * 1.25) / 2 + size * 0.36;
  return rect(x, y, w, h, { c: s.c ?? 'muted', w: s.w ?? 1.4, fill: s.fill ?? 'surface', rx: 6, ...(s.dash ? { dash: s.dash } : {}) }) + lines.map((l, i) => text(x + w / 2, top + i * size * 1.25, l, { at: 'middle', size, ...(s.b ? { b: true } : {}) })).join('');
};
