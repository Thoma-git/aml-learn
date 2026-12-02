export interface Module {
  id: string;
  title: string;
  /** one or two sentences, our own words */
  intro: string;
  /** the story that opens the module, if any */
  hook?: string;
}

/** Modules in display order. M9 and M12 are reserved for lectures that have not happened yet. */
export const MODULES: Module[] = [
  {
    id: 'M0',
    title: 'Mathematical toolbox',
    intro:
      'The mathematics the rest of the course leans on: spaces and distances, probability spaces, and short refreshers on statistics, linear algebra, calculus and Fourier analysis. Open a card when a unit points to it – none of them is a gate.',
  },
  {
    id: 'M1',
    title: 'The learning problem',
    intro:
      'Data are random, so whatever an algorithm returns is random too. Learning means choosing a posterior over hypotheses and checking that it generalises – this module sets up that view and the pipeline every later page refers to. Its Gibbs distribution returns inside every attention layer.',
  },
  {
    id: 'M2',
    title: 'Density estimation and statistical inference',
    intro:
      'Three ways to learn from data – Bayesian, maximum likelihood and statistical learning – and how good an estimator can possibly be: bias, consistency, Fisher information and the Rao–Cramér bound, up to Stein’s surprise.',
    hook: 'Alan estimates the mean shoe size of his neighbours; Bob predicts his AML grade.',
  },
  {
    id: 'M3',
    title: 'Regression, bias–variance and regularisation',
    intro:
      'Least squares from two directions, why it is the best unbiased linear estimator, and why accepting a little bias – ridge, LASSO, ensembles – usually lowers the error on new data.',
  },
  {
    id: 'M4',
    title: 'Kernels, random features and Gaussian processes',
    intro:
      'Fit infinitely many features with an n × n matrix, make it cheap again with random cosines, and read the same algebra as Bayesian prediction with Gaussian processes. Softmax attention turns out to be a kernel-weighted average, and positional encodings are Fourier features.',
    hook: 'Poincaré’s four ideas about science frame the module.',
  },
  {
    id: 'M5',
    title: 'Convex optimisation and support vector machines',
    intro:
      'Constrained optimisation from a geometric picture – Lagrange multipliers, KKT conditions, weak and strong duality – and then the support vector machine derived step by step, up to kernels.',
    hook: 'The 1494 line of Tordesillas: a maximum-margin separator drawn across an ocean.',
  },
  {
    id: 'M6',
    title: 'Maximum entropy inference',
    intro:
      'Why the Gibbs distribution? Because it is the least committal distribution that matches what we measured. Gaussian, exponential and Laplace distributions fall out as special cases – and so does the softmax inside attention.',
  },
  {
    id: 'M7',
    title: 'Invariance, causality and maximum mean discrepancy',
    intro:
      'Models can be right for the wrong reasons. Counterfactual invariance says what “right” should mean, causal graphs say what can be checked, and the maximum mean discrepancy turns the check into a training penalty.',
    hook: 'Clever Hans, the horse that could count – as long as someone in the room knew the answer.',
  },
  {
    id: 'M8',
    title: 'PAC learning and generalisation bounds',
    intro:
      'Instead of describing what an algorithm returns, guarantee it: with high probability the learned hypothesis is approximately correct, for every data distribution. Rectangles, finite classes, noise and the VC dimension.',
    hook: 'Can machines learn everything? From Turing and Gödel to Vapnik and Chervonenkis.',
  },
  {
    id: 'M10',
    title: 'Neural networks',
    intro:
      'A network is a composition of affine maps and non-linear activations. Its loss follows from a likelihood, one backward pass computes every gradient, and the choice of activation and residual connections decides whether depth can be trained.',
  },
  {
    id: 'M11',
    title: 'Attention and transformers',
    intro:
      'Attention is a soft lookup: a query reads a weighted average of values whose keys match it. Stack it with positions, masks and feed-forward layers and you have a transformer – and a language model.',
  },
];

export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<string, Module>;

export const moduleOf = (unitId: string) => unitId.split('.')[0]!;
