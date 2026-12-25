/**
 * Questions that were removed. Their numbers are never used again (marks are stored under them),
 * and marks that learners left on them are dropped when read (stores.ts).
 */
export const RETIRED: ReadonlySet<string> = new Set([
  'M3.9#q3', 'M3.9#q4',
  'M3.10#q1', 'M3.10#q2',
  'M3.11#q1', 'M3.11#q2', 'M3.11#q3', 'M3.11#q4',
  'M4.7#q1', 'M4.7#q2', 'M4.7#q3', 'M4.7#q5',
  'M4.10#q1', 'M4.10#q2',
  'M4.12#q2', 'M4.12#q7',
]);
