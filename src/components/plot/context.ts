import { getContext, setContext } from 'svelte';
import type { ScaleContinuousNumeric } from 'd3-scale';

/** Concept colours (CLAUDE.md design rule 1). `muted` is for context lines that carry no concept. */
export type Concept = 'data' | 'truth' | 'est' | 'prior' | 'lik' | 'post' | 'constraint' | 'muted';

export const conceptColor = (c: Concept) => (c === 'muted' ? 'var(--text-muted)' : `var(--c-${c})`);
/** text shade of a concept colour (≥ 4.5:1 contrast) */
export const conceptInk = (c: Concept) => (c === 'muted' ? 'var(--text-muted)' : `var(--c-${c}-ink)`);

export interface PlotContext {
  x: ScaleContinuousNumeric<number, number>;
  y: ScaleContinuousNumeric<number, number>;
  innerWidth: number;
  innerHeight: number;
  clipId: string;
  /** SVG element, for converting pointer positions */
  svg: () => SVGSVGElement | undefined;
}

const KEY = Symbol('plot');
export const providePlot = (get: () => PlotContext) => setContext(KEY, get);
export const usePlot = () => getContext<() => PlotContext>(KEY);

let counter = 0;
export const uid = (prefix: string) => `${prefix}-${++counter}`;
