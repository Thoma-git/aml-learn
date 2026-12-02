/** Names of the symbol-card pictures, by group (one component per group in src/components/content/symbol-sketches/). */
export const SKETCH_GROUPS = {
  noise: ['measurements', 'signal', 'noise-level', 'std-normal', 'drift', 'spread', 'increment', 'experiment', 'two-draws', 'three-draws'],
  inference: ['hyp-space', 'algorithm', 'posterior', 'risk', 'gibbs-beta', 'normaliser', 'free-energy', 'overlap'],
  learning: [
    'function-class',
    'noisy-function',
    'label-spaces',
    'tensor',
    'residuals',
    'expected-risk',
    'empirical-risk',
    'split',
    'paired',
    'diff-hist',
    'meas-spaces',
    'scale-shift',
    'discriminative',
    'generative',
  ],
  pca: ['cloud', 'projection', 'eigen', 'spectrum', 'reconstruction'],
} as const;

export type SketchGroup = keyof typeof SKETCH_GROUPS;
export type SymbolSketchName = (typeof SKETCH_GROUPS)[SketchGroup][number];

export function groupOf(name: SymbolSketchName): SketchGroup {
  for (const [g, names] of Object.entries(SKETCH_GROUPS) as [SketchGroup, readonly string[]][]) if (names.includes(name)) return g;
  throw new Error(`unknown symbol sketch ${name}`);
}
