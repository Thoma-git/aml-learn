/**
 * What counts as solved for a "Try it in the figure" question, on the state its widget publishes.
 * One file per module (m3.ts, m4.ts, …), loaded only on pages with such a question.
 * `start` (the widget's initial state) must fail and `solution` must pass: tests/unit/questions.test.ts.
 */
export interface FigureCheck<S = never> {
  figure: string;
  start: S;
  solution: S;
  ok: (s: S) => boolean;
}
export type Checks = Record<string, FigureCheck>;
export const check = <S>(c: FigureCheck<S>) => c as unknown as FigureCheck;
