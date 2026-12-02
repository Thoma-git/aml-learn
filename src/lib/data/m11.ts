import type { Mat } from '../math/nn';
import { rng } from '../math/rng';

/** a toy translation pair; each German word shares a meaning with an English one ("die" and "der" both mean "the") */
export const EN = ['the', 'cat', 'sat', 'on', 'the', 'mat'];
export const DE = ['die', 'Katze', 'saß', 'auf', 'der', 'Matte'];
const MEANING_EN = [0, 1, 2, 3, 0, 4];
const MEANING_DE = [0, 1, 2, 3, 0, 4];

const unit = (v: number[]) => {
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
};

/**
 * Embeddings in d = 12 built so that a word and its translation point in almost the same direction (five random
 * meaning directions plus a little noise per word). No positions: the two "the" rows of the English sentence are equal.
 */
export function translationEmbeddings(d = 12, seed = 21): { en: Mat; de: Mat } {
  const r = rng(seed);
  const meanings = Array.from({ length: 5 }, () => unit(Array.from({ length: d }, () => r.normal())));
  const word = (m: number) => unit(meanings[m]!.map((v) => v + 0.15 * r.normal()));
  const enCache = new Map<number, number[]>();
  const en = MEANING_EN.map((m) => {
    if (!enCache.has(m)) enCache.set(m, word(m));
    return enCache.get(m)!;
  });
  const de = MEANING_DE.map((m) => word(m));
  return { en, de };
}

/** random word rows for small sentences (seeded by the word, so equal words get equal rows) */
export function wordRows(words: string[], d: number, seed = 5): Mat {
  return words.map((w) => {
    let h = seed;
    for (const ch of w) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const r = rng(h);
    return Array.from({ length: d }, () => r.normal() / Math.sqrt(d) * 2);
  });
}

/** measured seconds to write n words with and without the key–value cache (2 blocks, d = 32; machine-dependent) */
export const CACHE_TIMES = {
  n: [64, 128, 256, 512, 1024],
  cached: [0.003, 0.007, 0.014, 0.03, 0.069],
  recompute: [0.011, 0.04, 0.19, 1.56, 13.7],
};
