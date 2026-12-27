import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { graphProblems, isEntryPoint } from '../../src/lib/graph';
import { moduleOf, moduleSlug, unitSlug } from '../../src/lib/ids';
import { recommendedPath } from '../../src/lib/path';
import { TRACKS, trackOf } from '../../src/data/tracks';
import { MODULES } from '../../src/data/modules';
import { STAGE_IDS } from '../../src/data/stages';
import glossary from '../../src/data/glossary.json';
import notation from '../../src/data/notation.json';

/** Content-graph checks that must hold for every PR (CLAUDE.md, quality gates). */
const ROOT = fileURLToPath(new URL('../../src/content/units', import.meta.url));

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.mdx') ? [join(dir, e.name)] : [],
  );
}

const files = walk(ROOT);
const units = files.map((file) => {
  const fm = /^---\n([\s\S]*?)\n---/.exec(readFileSync(file, 'utf8'));
  if (!fm) throw new Error(`${file}: no frontmatter`);
  return { file: relative(ROOT, file), ...(parse(fm[1]!) as { id: string; prereqs: string[]; role?: 'core' | 'optional' | 'story'; stage: { primary: string; secondary?: string }; title: string; summary: string }) };
});
const ids = new Set(units.map((u) => u.id));

describe('unit files', () => {
  it('exist', () => {
    expect(units.length).toBeGreaterThan(0);
  });
  it('have unique IDs that match their file path', () => {
    expect(ids.size).toBe(units.length);
    for (const u of units) expect(u.file).toBe(`${moduleSlug(moduleOf(u.id))}/${unitSlug(u.id)}.mdx`);
  });
  it('form a valid prerequisite graph (known IDs, no cycles)', () => {
    expect(graphProblems(units)).toEqual([]);
  });
  it('have valid stages, a title and a summary', () => {
    for (const u of units) {
      expect(STAGE_IDS, u.id).toContain(u.stage.primary);
      if (u.stage.secondary) expect(STAGE_IDS, u.id).toContain(u.stage.secondary);
      expect(u.title.trim().length, u.id).toBeGreaterThan(0);
      expect(u.summary.trim().length, u.id).toBeGreaterThan(0);
    }
  });
  it('belong to known modules, and every module has units', () => {
    const known = new Set(MODULES.map((m) => m.id));
    for (const u of units) expect(known, u.id).toContain(moduleOf(u.id));
    for (const m of MODULES) expect(units.some((u) => moduleOf(u.id) === m.id), m.id).toBe(true);
  });
  it('offer entry points that need no other unit', () => {
    expect(units.filter((u) => moduleOf(u.id) !== 'M0' && isEntryPoint(u)).length).toBeGreaterThan(0);
  });
  it('are all on the recommended path exactly once (except M0)', () => {
    const path = recommendedPath([...ids]);
    expect(new Set(path).size).toBe(path.length);
    expect(path.length).toBe(units.filter((u) => moduleOf(u.id) !== 'M0').length);
  });
  it('have a place on the roadmap, and every track has core units', () => {
    for (const u of units) expect(trackOf(u.id), u.id).toBeDefined();
    for (const t of TRACKS) expect(units.some((u) => trackOf(u.id) === t && !u.role), t.id).toBe(true);
  });
  it('come after everything they build on along the recommended path', () => {
    const optional = new Set(units.filter((u) => u.role === 'optional').map((u) => u.id));
    const path = recommendedPath([...ids], optional);
    for (const u of units.filter((x) => moduleOf(x.id) !== 'M0'))
      for (const p of u.prereqs.filter((x) => moduleOf(x) !== 'M0')) expect(path.indexOf(p), `${p} before ${u.id}`).toBeLessThan(path.indexOf(u.id));
  });
  it('never need an optional unit or a story', () => {
    const side = new Set(units.filter((u) => u.role && u.role !== 'core').map((u) => u.id));
    for (const u of units) for (const p of u.prereqs) expect(side.has(p), `${u.id} needs ${p}`).toBe(false);
  });
  it('link every \\sym{id}{…} in a formula to a symbol card of the same unit', () => {
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      const used = new Set([...text.matchAll(/\\sym\{([^}]+)\}/g)].map((m) => m[1]!));
      const defined = new Set([...text.matchAll(/\bid: '([^']+)'/g)].map((m) => m[1]!));
      for (const id of used) expect(defined, `${relative(ROOT, f)}: \\sym{${id}} has no card`).toContain(id);
    }
  });
  it('never cite slides or exercise sheets', () => {
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/\bslides? \d|\bSeries \d|\bS\d Problem|exercise sheet/i);
    }
  });
});

describe('glossary and notation', () => {
  it('link only existing units', () => {
    for (const g of glossary) for (const id of g.units) expect(ids, g.term).toContain(id);
  });
  it('contain no internal worked-example or card IDs and no exercise-series references', () => {
    const texts = [...glossary.map((g) => g.definition), ...notation.map((n) => n.meanings)];
    for (const t of texts) expect(t).not.toMatch(/\b(?:E\d+|ET|EN|QG|QE)\.\d+\b|exercise series|\bslide/i);
  });
});

describe('project briefs', () => {
  const DIR = fileURLToPath(new URL('../../src/content/projects', import.meta.url));
  const projects = readdirSync(DIR).map((f) => {
    const text = readFileSync(join(DIR, f), 'utf8');
    return { f, text, ...(parse(/^---\n([\s\S]*?)\n---/.exec(text)![1]!) as { track: string; order: number; uses: string[] }) };
  });
  it('exist for every branch, one or two each', () => {
    for (const t of TRACKS.filter((x) => x.kind === 'branch')) {
      const n = projects.filter((p) => p.track === t.id).length;
      expect(n >= 1 && n <= 2, t.id).toBe(true);
    }
  });
  it('belong to a track and use known units', () => {
    for (const p of projects) {
      expect(TRACKS.map((t) => t.id), p.f).toContain(p.track);
      for (const id of p.uses) expect(ids.has(id), `${p.f} ${id}`).toBe(true);
    }
  });
  it('have 3 to 6 milestones in order, each saying what the learner should see', () => {
    for (const p of projects) {
      const ns = [...p.text.matchAll(/<Milestone n=\{(\d+)\}/g)].map((m) => Number(m[1]));
      expect(ns, p.f).toEqual(ns.map((_, i) => i + 1));
      expect(ns.length >= 3 && ns.length <= 6, p.f).toBe(true);
      expect(p.text.match(/slot="expect"/g)?.length, p.f).toBe(ns.length);
    }
  });
});
