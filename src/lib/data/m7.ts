/**
 * Data for M7: Clever Hans's test results, the kidney-stone table, the cows-and-camels toy (synthetic, fixed
 * seeds), the selected classroom photos of the MMD-penalty example, and causal graphs with drawing positions.
 */
import type { DAG } from '../math/causal';
import type { Atom } from '../math/mmd';
import { rng } from '../math/rng';

/** Pfungst's tests: percentage of correct answers (number of tests) */
export const HANS = {
  knows: { correct: 98, tests: 42 },
  unknown: { correct: 8, tests: 49 },
  visible: { correct: 89 },
  blinders: { correct: 6 },
};

/** Kidney stones: successes / patients, by treatment and stone size */
export const KIDNEY = {
  A: { small: [81, 87], large: [192, 263] },
  B: { small: [234, 270], large: [55, 80] },
} as const;

/**
 * Cows and camels: x₁ = animal shape (cow −1, camel +1), x₂ = background (grass −1, desert +1), both with noise.
 * A fraction `off` of each class is photographed against the other background.
 */
export function cowsCamels(nPerClass: number, off: number, seed: number): { pts: [number, number][]; y: number[] } {
  const r = rng(seed);
  const pts: [number, number][] = [];
  const y: number[] = [];
  for (const label of [0, 1]) {
    const s = label === 1 ? 1 : -1;
    const nOff = Math.round(off * nPerClass);
    for (let i = 0; i < nPerClass; i++) {
      const bg = i < nOff ? -s : s;
      pts.push([s + 0.32 * r.normal(), bg + 0.32 * r.normal()]);
      y.push(label);
    }
  }
  return { pts, y };
}

/** classroom photos: on Wednesday 2 of 10 sessions boring, on Friday (photos only when bored) 8 of 10 */
export const PHOTOS = {
  wed: [1, 1, 0, 0, 0, 0, 0, 0, 0, 0],
  fri: [1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
};

export const MMD_PRESETS: { name: string; p: Atom[]; q: Atom[] }[] = [
  {
    name: 'fair coin on ±1 vs point mass at 0',
    p: [
      { x: -1, w: 0.5 },
      { x: 1, w: 0.5 },
    ],
    q: [{ x: 0, w: 1 }],
  },
  {
    name: 'equal mean and variance',
    p: [
      { x: -1, w: 0.25 },
      { x: 0, w: 0.5 },
      { x: 1, w: 0.25 },
    ],
    q: [
      { x: -Math.SQRT1_2, w: 0.5 },
      { x: Math.SQRT1_2, w: 0.5 },
    ],
  },
];

export interface GraphPreset {
  id: string;
  name: string;
  g: DAG;
  /** node positions in [0, 1]², y pointing down */
  pos: Record<string, [number, number]>;
  /** display labels: "X^⊥_W" draws X with superscript ⊥ and subscript W */
  labels?: Record<string, string>;
  hidden?: string[];
  edgeLabels?: Record<string, string>;
  /** the questions of a worked example: is a ⊥⊥ b given z? */
  questions?: { a: string; b: string; z: string[] }[];
  aspect?: number;
}

const XL = { Xw: 'X^⊥_W', Xy: 'X^⊥_Y', Xwy: 'X_W&Y' };

export const GRAPHS: Record<string, GraphPreset> = {
  chain: {
    id: 'chain',
    name: '(i) chain',
    g: { nodes: ['A', 'B', 'C'], edges: [['A', 'B'], ['B', 'C']] },
    pos: { A: [0.12, 0.5], B: [0.5, 0.5], C: [0.88, 0.5] },
    questions: [
      { a: 'A', b: 'C', z: [] },
      { a: 'A', b: 'C', z: ['B'] },
    ],
    aspect: 0.4,
  },
  fork: {
    id: 'fork',
    name: '(ii) fork',
    g: { nodes: ['A', 'B', 'C'], edges: [['B', 'A'], ['B', 'C']] },
    pos: { A: [0.15, 0.8], B: [0.5, 0.2], C: [0.85, 0.8] },
    questions: [
      { a: 'A', b: 'C', z: [] },
      { a: 'A', b: 'C', z: ['B'] },
    ],
    aspect: 0.5,
  },
  collider: {
    id: 'collider',
    name: '(iii) collider',
    g: { nodes: ['A', 'B', 'C'], edges: [['A', 'B'], ['C', 'B']] },
    pos: { A: [0.15, 0.2], B: [0.5, 0.8], C: [0.85, 0.2] },
    questions: [
      { a: 'A', b: 'C', z: [] },
      { a: 'A', b: 'C', z: ['B'] },
    ],
    aspect: 0.5,
  },
  colliderChild: {
    id: 'colliderChild',
    name: '(iv) collider with a child',
    g: { nodes: ['A', 'B', 'C', 'D'], edges: [['A', 'B'], ['C', 'B'], ['B', 'D']] },
    pos: { A: [0.15, 0.12], B: [0.5, 0.5], C: [0.85, 0.12], D: [0.5, 0.88] },
    questions: [
      { a: 'A', b: 'C', z: [] },
      { a: 'A', b: 'C', z: ['B'] },
      { a: 'A', b: 'C', z: ['D'] },
    ],
    aspect: 0.62,
  },
  diamond: {
    id: 'diamond',
    name: 'diamond',
    g: { nodes: ['A', 'B', 'C', 'D'], edges: [['A', 'B'], ['A', 'C'], ['B', 'D'], ['C', 'D']] },
    pos: { A: [0.5, 0.1], B: [0.15, 0.5], C: [0.85, 0.5], D: [0.5, 0.9] },
    questions: [
      { a: 'B', b: 'C', z: [] },
      { a: 'B', b: 'C', z: ['A'] },
      { a: 'B', b: 'C', z: ['A', 'D'] },
    ],
    aspect: 0.7,
  },
  threePaths: {
    id: 'threePaths',
    name: 'three paths',
    g: {
      nodes: ['U', 'A', 'B', 'E', 'C', 'D'],
      edges: [['U', 'A'], ['U', 'B'], ['A', 'E'], ['B', 'E'], ['A', 'C'], ['B', 'C'], ['C', 'D']],
    },
    pos: { U: [0.5, 0.08], A: [0.15, 0.38], B: [0.85, 0.38], E: [0.32, 0.72], C: [0.68, 0.72], D: [0.68, 0.95] },
    questions: [
      { a: 'A', b: 'B', z: [] },
      { a: 'A', b: 'B', z: ['U'] },
      { a: 'A', b: 'B', z: ['U', 'D'] },
      { a: 'A', b: 'B', z: ['U', 'E'] },
    ],
    aspect: 0.8,
  },
  descendant: {
    id: 'descendant',
    name: 'observed descendant',
    g: { nodes: ['A', 'B', 'C', 'D', 'E'], edges: [['A', 'B'], ['C', 'B'], ['C', 'D'], ['B', 'E']] },
    pos: { A: [0.1, 0.15], B: [0.38, 0.55], C: [0.65, 0.15], D: [0.92, 0.55], E: [0.38, 0.92] },
    questions: [
      { a: 'A', b: 'D', z: [] },
      { a: 'A', b: 'D', z: ['E'] },
    ],
    aspect: 0.6,
  },
  cancer: {
    id: 'cancer',
    name: 'causal: cancer',
    g: {
      nodes: ['City', 'Location', 'CO2', 'Smoking', 'Cancer'],
      edges: [['City', 'Location'], ['City', 'CO2'], ['Location', 'CO2'], ['Smoking', 'CO2'], ['CO2', 'Cancer'], ['Smoking', 'Cancer']],
    },
    pos: { City: [0.3, 0.1], Location: [0.1, 0.5], CO2: [0.5, 0.5], Smoking: [0.88, 0.5], Cancer: [0.68, 0.9] },
    labels: { City: 'city W', Location: 'location', CO2: 'CO₂ in lungs', Smoking: 'smoking', Cancer: 'cancer Y' },
    aspect: 0.62,
  },
  celiac: {
    id: 'celiac',
    name: 'anti-causal: celiac disease',
    g: {
      nodes: ['Job', 'Income', 'Fatigue', 'Stomach', 'Disease'],
      edges: [['Job', 'Income'], ['Job', 'Fatigue'], ['Income', 'Fatigue'], ['Stomach', 'Fatigue'], ['Disease', 'Fatigue'], ['Disease', 'Stomach']],
    },
    pos: { Job: [0.3, 0.1], Income: [0.1, 0.5], Fatigue: [0.5, 0.5], Stomach: [0.88, 0.5], Disease: [0.68, 0.9] },
    labels: { Job: 'job W', Income: 'income', Fatigue: 'fatigue', Stomach: 'stomachache', Disease: 'disease Y' },
    aspect: 0.62,
  },
  antiCausalUS: {
    id: 'antiCausalUS',
    name: 'anti-causal with confounder U and selection S',
    g: {
      nodes: ['W', 'U', 'Y', 'S', 'Xw', 'Xwy', 'Xy'],
      edges: [['U', 'W'], ['U', 'Y'], ['W', 'S'], ['Y', 'S'], ['W', 'Xy'], ['W', 'Xwy'], ['Y', 'Xwy'], ['Y', 'Xw'], ['Xw', 'Xwy']],
    },
    pos: { W: [0.18, 0.1], U: [0.6, 0.1], Xy: [0.06, 0.52], Xwy: [0.4, 0.52], Xw: [0.86, 0.52], Y: [0.66, 0.9], S: [0.3, 0.92] },
    labels: XL,
    hidden: ['U'],
    questions: [
      { a: 'Xw', b: 'W', z: ['S'] },
      { a: 'Xw', b: 'W', z: ['S', 'Y'] },
    ],
    aspect: 0.66,
  },
  causalU: {
    id: 'causalU',
    name: 'causal with confounder U',
    g: {
      nodes: ['W', 'U', 'Y', 'Xw', 'Xwy', 'Xy'],
      edges: [['U', 'W'], ['U', 'Y'], ['W', 'Xy'], ['W', 'Xwy'], ['Xwy', 'Y'], ['Xw', 'Y'], ['Xw', 'Xwy']],
    },
    pos: { W: [0.18, 0.1], U: [0.6, 0.1], Xy: [0.06, 0.52], Xwy: [0.4, 0.52], Xw: [0.86, 0.52], Y: [0.66, 0.9] },
    labels: XL,
    hidden: ['U'],
    questions: [
      { a: 'Xw', b: 'W', z: [] },
      { a: 'Xw', b: 'W', z: ['Y'] },
    ],
    aspect: 0.66,
  },
  causalS: {
    id: 'causalS',
    name: 'causal with selection S',
    g: {
      nodes: ['W', 'Y', 'S', 'Xw', 'Xwy', 'Xy'],
      edges: [['W', 'S'], ['Y', 'S'], ['W', 'Xy'], ['W', 'Xwy'], ['Xwy', 'Y'], ['Xw', 'Y'], ['Xw', 'Xwy']],
    },
    pos: { W: [0.18, 0.1], Xy: [0.06, 0.52], Xwy: [0.4, 0.52], Xw: [0.86, 0.52], Y: [0.66, 0.9], S: [0.3, 0.92] },
    labels: XL,
    questions: [
      { a: 'Xw', b: 'W', z: ['S'] },
      { a: 'Xw', b: 'W', z: ['S', 'Y'] },
    ],
    aspect: 0.66,
  },
  sessionA: {
    id: 'sessionA',
    name: 'scenario A: a boring session?',
    g: { nodes: ['W', 'Y', 'Xw', 'Xwy', 'Xy'], edges: [['W', 'Xy'], ['W', 'Xwy'], ['Y', 'Xwy'], ['Y', 'Xw']] },
    pos: { W: [0.25, 0.12], Y: [0.72, 0.12], Xy: [0.08, 0.85], Xwy: [0.48, 0.85], Xw: [0.9, 0.85] },
    labels: { W: 'session W', Y: 'boring Y', Xw: 'yawns', Xwy: 'phones', Xy: 'room' },
    aspect: 0.5,
  },
  recruitB: {
    id: 'recruitB',
    name: 'scenario B: does the recruit pass?',
    g: { nodes: ['W', 'Y', 'Xw', 'Xwy', 'Xy'], edges: [['W', 'Xy'], ['W', 'Xwy'], ['Xwy', 'Y'], ['Xw', 'Y']] },
    pos: { W: [0.25, 0.12], Xy: [0.08, 0.55], Xwy: [0.45, 0.55], Xw: [0.9, 0.55], Y: [0.68, 0.92] },
    labels: { W: 'trainer W', Y: 'passes Y', Xw: 'clumsiness', Xwy: 'briefings', Xy: '“oyah” count' },
    aspect: 0.6,
  },
  e53: {
    id: 'e53',
    name: 'causal graph with a hidden confounder',
    g: {
      nodes: ['U', 'W', 'Xw', 'Xwy', 'Xy', 'Y'],
      edges: [['U', 'Xw'], ['U', 'Xwy'], ['W', 'Xwy'], ['W', 'Xy'], ['Xw', 'Y'], ['Xwy', 'Y']],
    },
    pos: { U: [0.3, 0.1], W: [0.7, 0.1], Xw: [0.12, 0.5], Xwy: [0.5, 0.5], Xy: [0.88, 0.5], Y: [0.3, 0.9] },
    labels: XL,
    hidden: ['U'],
    edgeLabels: { 'Xw>Y': 'a', 'Xwy>Y': 'b', 'U>Xwy': 'c', 'W>Xy': 'd' },
    questions: [
      { a: 'Y', b: 'W', z: [] },
      { a: 'Xw', b: 'W', z: [] },
    ],
    aspect: 0.62,
  },
};

/** presets of the d-separation explorer, in menu order */
export const DSEP_PRESETS = ['chain', 'fork', 'collider', 'colliderChild', 'diamond', 'threePaths', 'descendant'];
export const INVARIANCE_PRESETS = ['antiCausalUS', 'causalU', 'causalS', 'e53'];
