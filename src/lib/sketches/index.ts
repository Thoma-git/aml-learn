/**
 * Symbol-card pictures drawn from parts (src/lib/draw.ts), one file per module. Each is a function
 * returning SVG markup for a 220 × 90 box; names must be unique across modules.
 */
export const DRAWN = {} as const satisfies Record<string, () => string>;
