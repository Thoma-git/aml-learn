/** Questions and worked examples, read from a unit's MDX source (review page, tests). */
export const QUESTION_KINDS = {
  think: 'Think',
  calculate: 'Calculate',
  figure: 'Try it in the figure',
  example: 'Work it out',
} as const;
export type QuestionKind = keyof typeof QUESTION_KINDS;

export interface QuestionInfo {
  id: string;
  kind: QuestionKind;
  text: string;
  figure?: string | undefined;
}

/** Marks are stored per question under this key. */
export const questionKey = (unitId: string, questionId: string) => `${unitId}#${questionId}`;

export function questionsIn(mdx: string): QuestionInfo[] {
  return [...mdx.matchAll(/<(Question|WorkedExample)\s([^>]*)>/g)].map((m) => {
    const attr = (name: string) => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(m[2]!)?.[1];
    const example = m[1] === 'WorkedExample';
    return {
      id: attr('id') ?? '',
      kind: example ? 'example' : ((attr('kind') ?? 'think') as QuestionKind),
      text: (example ? attr('title') : attr('q')) ?? '',
      figure: attr('figure'),
    };
  });
}
