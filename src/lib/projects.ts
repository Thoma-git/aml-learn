import { getCollection, type CollectionEntry } from 'astro:content';
import { TRACKS } from '../data/tracks';

export type Project = CollectionEntry<'projects'>;

/** All project briefs, in roadmap order. */
export async function allProjects(): Promise<Project[]> {
  const place = (p: Project) => {
    const i = TRACKS.findIndex((t) => t.id === p.data.track);
    if (i < 0) throw new Error(`project ${p.id}: no track "${p.data.track}"`);
    return i * 100 + p.data.order;
  };
  return (await getCollection('projects')).sort((a, b) => place(a) - place(b));
}
