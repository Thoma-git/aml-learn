/**
 * Symbol-card pictures drawn from parts (src/lib/draw.ts), one file per module. Each is a function
 * returning SVG markup for a 220 × 90 box; names must be unique across modules.
 */
import { M0 } from './m0';
import { M2 } from './m2';
import { M3 } from './m3';
import { M4 } from './m4';
import { M5 } from './m5';
import { M6 } from './m6';
import { M7 } from './m7';
import { M8 } from './m8';
import { M10 } from './m10';
import { M11 } from './m11';

export const DRAWN = { ...M0, ...M2, ...M3, ...M4, ...M5, ...M6, ...M7, ...M8, ...M10, ...M11 } as const satisfies Record<string, () => string>;
