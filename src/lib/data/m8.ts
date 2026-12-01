/**
 * Data for M8: distributions on the unit square (exact rectangle masses), the default target rectangle, and the
 * accuracy of protein-structure prediction at CASP (approximate, as published in the CASP summaries).
 */
import type { Dist2, Rect } from '../math/pac';

export const DISTS: Record<string, { name: string; d: Dist2 }> = {
  uniform: { name: 'uniform', d: { kind: 'uniform' } },
  blob: { name: 'Gaussian blob', d: { kind: 'mix', blobs: [{ w: 1, mx: 0.5, my: 0.5, sx: 0.18, sy: 0.18 }] } },
  skewed: { name: 'skewed', d: { kind: 'mix', blobs: [{ w: 1, mx: 0.72, my: 0.38, sx: 0.12, sy: 0.24 }] } },
  clusters: {
    name: 'two clusters',
    d: {
      kind: 'mix',
      blobs: [
        { w: 0.5, mx: 0.32, my: 0.66, sx: 0.09, sy: 0.09 },
        { w: 0.5, mx: 0.68, my: 0.36, sx: 0.11, sy: 0.08 },
      ],
    },
  },
};

export const TARGET: Rect = { x0: 0.25, x1: 0.78, y0: 0.28, y1: 0.72 };

/** median accuracy (GDT) of the best method on the hardest targets, approximate */
export const CASP: { year: string; gdt: number; who: string }[] = [
  { year: '2006–2016', gdt: 35, who: 'best methods, CASP7–12 (range ≈ 30–40)' },
  { year: '2018', gdt: 58, who: 'AlphaFold, CASP13' },
  { year: '2020', gdt: 87, who: 'AlphaFold 2, CASP14' },
];
