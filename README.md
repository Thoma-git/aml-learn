# aml-learn

An interactive study aid for the Advanced Machine Learning course (ETH Zurich, HS 2026): every idea of the course as a unit you can open at several depths – a one-line summary, the intuition with a figure you can move, the formal statement, the derivation step by step, worked examples and connections – placed on a learning pipeline and a roadmap that shows what is ready to learn next.

**Unofficial.** Not affiliated with or endorsed by ETH Zurich or the course's lecturers. The explanations are our own summaries for study purposes; all rights to the original course material remain with its authors.

Live site: <https://thoma-git.github.io/aml-learn/>

## Develop

Requirements: Node.js 24 (or ≥ 22.23) with corepack, which provides the pnpm version pinned in `package.json`.

```sh
corepack enable          # once; or prefix commands with `corepack`
pnpm install
pnpm dev                 # http://localhost:4321/aml-learn/
```

| Command | What it does |
| --- | --- |
| `pnpm check` | Type-check Astro, Svelte and TypeScript files |
| `pnpm test` | Unit tests and content-graph checks (Vitest) |
| `pnpm build` | Static build into `dist/`, including the search index |
| `pnpm budget` | JavaScript budget: ≤ 60 KB gzipped on pages without widgets |
| `pnpm test:e2e` | Playwright smoke, link and accessibility tests against the build |

CI runs all of them on every pull request; pushes to `main` deploy to GitHub Pages.

## Structure

```
src/content/units/m3/m3-4.mdx   one file per unit: metadata in frontmatter, layers in MDX
src/data/                       stages, modules, roadmap tracks, glossary and notation
src/lib/                        graph, path, URLs, stores (framework-free, unit-tested)
src/components/                 pipeline bar, unit chrome, course map, content components
src/pages/                      home, module and unit pages, glossary, search, about
tests/                          Vitest (unit) and Playwright (e2e)
```

Contributor and agent conventions (content rules, design rules, workflow) are in [CLAUDE.md](CLAUDE.md).

## Licence

Code: [MIT](LICENSE). Fonts: Inter and Source Serif 4, SIL Open Font License.
