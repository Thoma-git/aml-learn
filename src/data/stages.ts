/**
 * The fixed learning pipeline shown on every page. Stage colours are navigation-only tints
 * (CSS variables --stage-<id>-*), never used inside figures.
 */
export const STAGE_IDS = ['1', '2', '3', '4', '5', '6', 'F', 'O'] as const;
export type StageId = (typeof STAGE_IDS)[number];

export interface Stage {
  id: StageId;
  /** short label for the pipeline bar */
  short: string;
  name: string;
  /** the question the stage answers */
  question: string;
}

export const STAGES: Record<StageId, Stage> = {
  '1': {
    id: '1',
    short: 'Data',
    name: 'Data and representation',
    question: 'What do we observe, and how do we encode it as numbers?',
  },
  '2': {
    id: '2',
    short: 'Model',
    name: 'Model and assumptions',
    question: 'Which functions or distributions do we allow, and what do we assume about how the data arose?',
  },
  '3': {
    id: '3',
    short: 'Objective',
    name: 'Objective',
    question: 'What counts as a good hypothesis: risk, likelihood, posterior or penalty?',
  },
  '4': {
    id: '4',
    short: 'Optimisation',
    name: 'Optimisation and computation',
    question: 'How do we actually find the best hypothesis, and at what cost?',
  },
  '5': {
    id: '5',
    short: 'Validation',
    name: 'Validation and generalisation',
    question: 'Will it work on new data, and how sure are we?',
  },
  '6': {
    id: '6',
    short: 'Robustness',
    name: 'Robustness under shift',
    question: 'Does it still work when the environment changes?',
  },
  F: {
    id: 'F',
    short: 'Foundations',
    name: 'Foundations',
    question: 'Which mathematics does every stage rely on?',
  },
  O: {
    id: 'O',
    short: 'Overview',
    name: 'Overview',
    question: 'How do the stages fit together from end to end?',
  },
};

/** The six pipeline stages in order (F and O are drawn separately). */
export const PIPELINE: StageId[] = ['1', '2', '3', '4', '5', '6'];
