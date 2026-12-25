import { moduleOf, moduleSlug, unitSlug } from './ids';

/** Every internal link goes through these helpers: GitHub Pages serves the site under /aml-learn/. */
const rawBase = import.meta.env.BASE_URL ?? '/';
const BASE = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export const url = (path = '') => BASE + path.replace(/^\/+/, '');
export const moduleUrl = (moduleId: string) => url(`${moduleSlug(moduleId)}/`);
export const projectUrl = (slug: string) => url(`projects/${slug}/`);
export const unitUrl = (unitId: string) => url(`${moduleSlug(moduleOf(unitId))}/${unitSlug(unitId)}/`);
