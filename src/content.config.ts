import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { STAGE_IDS } from './data/stages';

const unitId = z.string().regex(/^M\d+\.\d+$/, 'unit IDs look like M3.4');

/**
 * One file per unit: src/content/units/m3/m3-4.mdx. The frontmatter holds the metadata the app
 * chrome needs (map, pipeline bar, dependency strips); the MDX body holds the layers L1–L4.
 */
const units = defineCollection({
  loader: glob({
    pattern: '**/*.mdx',
    base: './src/content/units',
    generateId: ({ data }) => String(data.id),
  }),
  schema: z.object({
    id: unitId,
    title: z.string().min(1),
    /** lecture = from lecture slides; recap = built from exercises/tutorials only; refresher = background maths */
    kind: z.enum(['lecture', 'recap', 'refresher']),
    /** stub = metadata only; draft = written, awaiting review; reviewed = merged after review */
    status: z.enum(['stub', 'draft', 'reviewed']),
    prereqs: z.array(unitId),
    /** optional = side trip, off the main line; story = opens a branch, nothing to mark as understood */
    role: z.enum(['core', 'optional', 'story']).default('core'),
    stage: z.object({
      primary: z.enum(STAGE_IDS),
      secondary: z.enum(STAGE_IDS).optional(),
    }),
    /** what the unit contributes to its stage (the "where are we" line) */
    contribution: z.string().min(1),
    /** L0: one or two sentences, always visible */
    summary: z.string().min(1),
  }),
});

export const collections = { units };
