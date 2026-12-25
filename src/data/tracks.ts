import { compareIds, idKey, moduleOf } from '../lib/ids';

/**
 * The roadmap: a trunk everything builds on, and branches that can be learned on their own.
 * Single source for the home page, the recommended path and the "next up" suggestion.
 */
export interface Section {
  module: string;
  /** first and last unit number, when a module is split between tracks */
  from?: number;
  to?: number;
}
export interface Track {
  id: string;
  kind: 'trunk' | 'branch' | 'toolbox';
  title: string;
  /** one line: what you can do after it */
  goal: string;
  sections: Section[];
}

/** In recommended order. */
export const TRACKS: Track[] = [
  {
    id: 'learning-problem',
    kind: 'trunk',
    title: 'The learning problem',
    goal: 'Say what learning from random data means, and what a good hypothesis is.',
    sections: [{ module: 'M1' }],
  },
  {
    id: 'inference',
    kind: 'trunk',
    title: 'Statistical inference',
    goal: 'Estimate parameters in three ways and judge how good an estimator can be.',
    sections: [{ module: 'M2' }],
  },
  {
    id: 'regression',
    kind: 'trunk',
    title: 'Regression and regularisation',
    goal: 'Trade bias against variance with ridge and LASSO.',
    sections: [{ module: 'M3', to: 8 }],
  },
  {
    id: 'kernels',
    kind: 'branch',
    title: 'Kernels and Gaussian processes',
    goal: 'Fit infinitely many features, and predict with error bars.',
    sections: [{ module: 'M4' }],
  },
  {
    id: 'optimisation',
    kind: 'branch',
    title: 'Optimisation, SVMs and maximum entropy',
    goal: 'Solve constrained problems by duality; derive the SVM and the Gibbs distribution.',
    sections: [{ module: 'M5' }, { module: 'M6' }],
  },
  {
    id: 'causality',
    kind: 'branch',
    title: 'Invariance and causality',
    goal: 'Tell models that are right from models that are right for the wrong reason.',
    sections: [{ module: 'M7' }],
  },
  {
    id: 'learning-theory',
    kind: 'branch',
    title: 'Learning theory',
    goal: 'Prove how much data is enough, and what cannot be learned.',
    sections: [{ module: 'M8' }],
  },
  {
    id: 'ensembles',
    kind: 'branch',
    title: 'Ensembles',
    goal: 'Combine many weak models by bagging and boosting.',
    sections: [{ module: 'M3', from: 9 }],
  },
  {
    id: 'networks',
    kind: 'branch',
    title: 'Neural networks and attention',
    goal: 'Train deep networks and build a transformer from its parts.',
    sections: [{ module: 'M10' }, { module: 'M11' }],
  },
  {
    id: 'toolbox',
    kind: 'toolbox',
    title: 'Mathematical toolbox',
    goal: 'Refreshers to open when a unit points to one. They never hold you up.',
    sections: [{ module: 'M0' }],
  },
];

export function inSection(id: string, s: Section): boolean {
  const n = idKey(id)[1];
  return moduleOf(id) === s.module && n >= (s.from ?? 0) && n <= (s.to ?? Infinity);
}

/** The track a unit belongs to; undefined when a new module has no place on the roadmap yet. */
export const trackOf = (id: string) => TRACKS.find((t) => t.sections.some((s) => inSection(id, s)));

/** Unit IDs of a section in reading order: optional units come last. */
export function sectionIds(s: Section, ids: string[], optional: ReadonlySet<string> = new Set()): string[] {
  const own = ids.filter((id) => inSection(id, s)).sort(compareIds);
  return [...own.filter((id) => !optional.has(id)), ...own.filter((id) => optional.has(id))];
}
