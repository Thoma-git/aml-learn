# aml-learn – project guide

Interactive learning app for the Advanced Machine Learning course (ETH Zurich, HS 2026). Unofficial study aid, not affiliated with or endorsed by ETH Zurich or the course's lecturers. Static site on GitHub Pages: https://thoma-git.github.io/aml-learn/

Audience: the repo owner first, polished enough to share with classmates. English, British spelling (optimisation, regularisation).

## Sources and content

- `references/` is private input and git-ignored: slides, exercise series, tutorials, and the content spec `references/AML Master Curriculum – Content Spec for the Learning App.md`. Never commit anything from it, never copy files out of it into the repo.
- The spec lists every unit (ID, prerequisites, stage, L0–L4, interactive, checks), the worked examples (§13) and key-insight cards (§14). **§0.5 overrides the rest of the spec.** Its `Source:` lines are private traceability only.
- In the repo, one content file per unit is the source of truth (`src/content/units/m<k>/m<k>-<n>.mdx`, slug `m3-4` for unit M3.4). Unit IDs never change; new units take the next free number.
- New course material: the owner drops PDFs into `references/`; Claude extends the spec (units, worked examples, cards, stage table, threads, notation, glossary), then the unit files.

### Content rules (public repo)
- No citations of slides, pages or exercise series anywhere in the app or repo. The About page names the course only inside the "unofficial, not affiliated" notice.
- No PDFs, slide screenshots or copied figures. Every figure is drawn in code. Photos only public-domain or CC-licensed, credited. Data synthetic with fixed seeds; well-known public datasets allowed with their origin credited.
- Prose in our own words; formulas exactly as in the course. Anything not from the course is marked *(added)* in the spec and shows a "supplementary" badge in the app.
- No names or emails of teaching assistants.
- Content notice (README and About): the explanations are our own summaries for study purposes; all rights to the original course material remain with its authors. MIT covers the code.
- Voice: second person and "we", short paragraphs, one idea each, every symbol defined where it first appears.
- **Errors in course material:** show the correct version with a small "Correction" note saying what the course material states and why it differs (no slide or page reference). Where a constant or claim cannot be verified, keep the course's form and add an "unverified" note. The spec's section I notes and *(added)* markers say where this applies (e.g. the finite-class ERM bound in M8.9).
- **Literature:** published papers may be named in L4 (Connections) as supplementary material; the no-citation rule covers slides and exercise series only.
- **Names in exercise stories:** replace film-franchise or brand names with neutral invented ones; the mathematics stays the same.

### Explanation standard (every unit, new ones included)
A unit passes when a reader can say, **without leaving the page**: what each symbol means, why the formula has this shape, what each parameter is for, and what happens with concrete numbers. Close a gap with the smallest thing that does it; a clear unit needs symbol cards only. M1.4 is the benchmark for hard units, M1.2 for conceptual ones.
- **Picture for a claim:** what the text states but a reader cannot see gets a drawing (`src/components/figures/m<k>/`, framed by `Fig`, drawn from the parts in `src/lib/draw.ts`, numbers computed at build time).
- **Symbol cards:** every symbol of a unit's formulas has a card (`Symbols` item with `id`, `detail`, optional `example` and `sketch`; `strip: false` = card only) and is marked `\sym{id}{…}` in the formulas. Card pictures: `src/lib/sketches/`. A recurring symbol keeps its wording across units unless its meaning changes.
- **Formula built from its need:** say what is wanted, build it in steps, label the parts (`\underbrace`), then why this shape, why this parameter, why this name, and one small example with numbers. A widget only when moving something explains more than a still picture.
- **Why at all:** say what a concept is for before using it. In derivations, no step without its reason.
- Length: Intuition may grow to about 500 words in short paragraphs with bold lead-ins. Explanations beyond the course carry the "supplementary" badge; course formulas stay as they are.

### Questions (replaces the old "no quizzing" rule, agreed 25 Dec 2026)
The app may ask; it never scores, says "wrong", offers answer options or holds up progress. Questions help understanding first, the exam second.
- **Format:** `<Question id="q1" kind="think|calculate|figure" q="…?">`, collapsed, with the answer collapsed again inside (default slot). Slots: `setup`, `hint`, `hint2`, `trap` (the tempting wrong answer and why it fails; shown with the answer). Exercises and old exam questions are `<WorkedExample id="e1" title="…">`: statement, try it yourself, optional hints, hidden solution step by step.
- **IDs never change** (marks are stored as `M4.9#q1`); a new question takes the next free number, wherever it stands on the page. A removed question goes on the list in `src/lib/retired.ts`; its number is never used again.
- **Where:** next to the text or figure it belongs to; questions about the whole unit, and those whose answer the text has just given (recall after a gap), go into "Check yourself" at the bottom. 2–4 per unit (M0 and stories exempt), at least one "why" or "what if", none that only asks for a definition.
- **Figure questions** ("Try it in the figure"): only where finding the setting teaches something, at most two per figure. The widget passes `name` and `state` to `Widget`; the rule goes into `src/lib/checks/m<k>.ts` (loaded only on that module's pages) with the widget's start state and a solution (both tested). Accept a sensible range, computed from the mathematics rather than from slider values where possible. The app reacts only to a right setting held for a second, while the question is open and its answer closed.
- **Sources:** exercises may be reworded with new numbers, never cited. Check every calculated answer numerically. "Supplementary" badge only when a question goes beyond the course.
- **Looking things up** stays easy: "Show all answers" is remembered, answers are searchable and open without JavaScript.
- Trainers are explorers, galleries are pre-sorted.

### Project briefs
- One or two per branch of the roadmap, some for the trunk: `src/content/projects/<slug>.mdx`, listed on `/projects/`, on the module pages and in the roadmap. Written briefs only, done in the learner's own editor; extra, never a prerequisite, no progress to tick off.
- Frontmatter: `title, track, order, question, data, tools, uses`. Body: introduction, 3–6 `<Milestone n={1} title="…">` (task; slots `hint`, `hint2`, `expect` = "What you should see", required), "Going further". `Milestone` and `UnitLink` need no import.
- Carry the project out before writing it: every number under `expect` comes from a real run. Data simulated, or public and freely licensed with its origin credited.
- Stay clear of the graded course projects: no similar task, data type or pipeline.

## Stack (all OSI open source; verified Nov 2026)

| Layer | Choice |
|---|---|
| Site | Astro 7 static output, ClientRouter for transitions, `transition:persist` for the pipeline bar; content collections with Zod schemas |
| Markdown / maths | Astro's `unified()` pipeline with remark-math + rehype-katex (Astro 7's default Sätteri engine mishandles display maths); KaTeX 0.19 at build time; `trust` for `\htmlClass`/`\htmlData` only |
| Widgets | Svelte 5 islands (`client:visible`), `Tween`/`Spring`, `prefersReducedMotion` |
| Plots | Own Svelte SVG kit on D3 modules (scale, shape, contour, zoom, interpolate); Canvas for large heatmaps |
| 3-D | Threlte + three.js, lazy-loaded, render on demand (M4.2 lift, M5.2 drone) |
| Course map | Custom SVG; ELK layered layout computed at build time; d3-zoom camera |
| Numerics | ml-matrix (Cholesky, SVD, eig) in `src/lib/math/`; own SMO solver for SVMs; seeded RNG `src/lib/math/rng.ts` (mulberry32 + Box–Muller); Web Workers for Monte Carlo when a widget gets slow |
| UI | Tailwind CSS 4 (tokens via `@theme`), Bits UI, Floating UI, nanostores (+ persistent) for progress and theme |
| Search | Pagefind (astro-pagefind) |
| Tooling | TypeScript strict, pnpm, Vitest, Playwright + axe |

Excluded on licence or maintenance grounds: GSAP, Motion+, xyflow Pro, Highcharts, Theatre.js, MathBox, the JS `quadprog` port.

GitHub Pages gotchas: set `site` and `base: '/aml-learn'`, `trailingSlash: 'always'`; build every internal link from `import.meta.env.BASE_URL` (cross-links via a `<UnitLink id="M3.4">` component that validates the ID); Astro does not prefix links inside Markdown.

## Design rules

1. **One colour per concept, everywhere** – a single tokens file feeds CSS, SVG and KaTeX classes (`\htmlClass{c-post}{…}`), light and dark. Each concept has a graphics shade `--c-*` (≥ 3:1, for lines and fills via `conceptColor()`) and a text shade `--c-*-ink` (≥ 4.5:1, used by KaTeX classes, `text-c-*` utilities, plot labels and slider labels via `conceptInk()`). Okabe–Ito based: data = neutral ink, truth f\* = green, estimate/prediction = blue, prior = orange, likelihood = pink, posterior = vermilion, constraints/feasible sets = sky blue, uncertainty bands = concept colour translucent; heatmaps viridis/cividis, signed matrices RdBu centred at 0.
2. Stage colours only in navigation chrome (pipeline bar, map, breadcrumb), as muted tints – never inside figures.
3. Never colour alone: pair it with line style, shape or a direct label. Labels on curves, no legends. Non-text contrast ≥ 3:1.
4. Formula next to its plot; hovering or focusing a term highlights its plot element and vice versa.
5. Symbol strip before each widget: the unit's key symbols in their colours.
6. Animate the mathematics, not decoration: tween parameters and let geometry follow; 200–500 ms, one change at a time; fixed seeds so resampled data morphs instead of jumping.
7. Learner-paced: derivations one step per click or → key, never auto-advancing; "show all" always available.
8. Direct manipulation of the mathematical object; sliders only for hyperparameters, values shown.
9. Every draggable handle is focusable, moves with arrow keys (Shift ×10), has `aria-valuetext` and a click or number-input alternative.
10. Respect `prefers-reduced-motion` (instant or crossfade, same end state).
11. No layout shift: maths rendered at build time, space reserved for widgets and hidden steps.
12. 3-D only where the idea is 3-D.
13. Fonts (OFL, self-hosted): Source Serif 4 for prose, Inter for UI, KaTeX for maths.
14. Light and dark themes following the system, with a toggle.

## App structure

- **Pages:** Projects (`/projects/`, the briefs), Review (`/review/`: questions marked "review again", grouped or shuffled), Home (continue and one suggested next unit, roadmap), all connections (`/map/`, the full prerequisite graph), module pages (story hook, stages touched, units), unit pages, glossary and notation, search, About (notice, content notice, export/import progress).
- **Unit page order:** pipeline bar + breadcrumb → title, L0, "where are we", builds-on / leads-to strip → symbol strip → L1 + widget → L2 → Recipe box → L3 stepper → worked examples → "Check yourself" questions → L4 + transition card → previous / next on the recommended path, "I understand this". Questions also stand inside L1–L3 where they fit. Depth switch Intuition / Standard (default: all but L3 open) / Everything, and "Show all answers", both remembered.
- **Roadmap:** `src/data/tracks.ts` is the single source: a trunk (M1 → M2 → M3.1–M3.8), branches that can be learned one at a time, and the M0 toolbox. It also defines the recommended path. A new module needs a place in a track (a test checks this). Links between branches show as a note on the unit, not as lines.
- **Unit states:** done / ready now / needs X first, from "I understand this" alone (`src/lib/progress.ts`). Un-marking a unit leaves later finished units done. **Prerequisites never lock**; M0 refreshers never block. Every state change can be undone: toggle, and reset with undo for a unit, a track or everything.
- **Unit roles** (frontmatter `role`): `core` (default), `optional` (side trip: last in its section, not counted, skipped by previous/next) and `story` (opens a branch, nothing to tick off). No unit may need an optional unit or a story.
- **State:** localStorage only (progress, last unit, question marks, theme, depth, show answers); export/import as JSON. No accounts, no backend.
- **Privacy:** no analytics, cookies or third-party requests; everything self-hosted.
- **Browsers:** current and previous versions of Chrome/Edge, Firefox, Safari, desktop and mobile. Desktop-first; tablets fully usable including touch drag; phones readable, widgets may simplify.
- **Later, not now:** offline/PWA mode.

## Quality gates (GitHub Actions on every PR)

- Vitest: maths modules (GP posterior, SMO against hand-solvable cases, ridge/SVD identities, …) and the content graph (every prerequisite and cross-link ID exists, no cycles, every unit has a stage row, every worked example has a host unit).
- Playwright smoke tests, base-path link check, axe accessibility.
- Performance budget: a page without widgets ships ≤ 60 KB JS gzipped (CI fails above); widgets load on scroll; three.js only on 3-D pages.
- Deploy to GitHub Pages only from `main`.

## Working in this repo

- Tooling: Node 24, pnpm via corepack (`corepack pnpm …` if `corepack enable` is not active). Commands: `pnpm dev | check | test | build | budget | test:e2e` (see README).
- Unit files: `src/content/units/m<k>/m<k>-<n>.mdx`. Frontmatter: `id, title, kind (lecture|recap|refresher), status (stub|draft|reviewed), prereqs, role? (core|optional|story), stage {primary, secondary?}, contribution, summary`. The body uses `Layer` (L1, L2, recipe, L3, examples, insights, L4), `Recipe`, `Question`, `WorkedExample` and `UnitLink` from `src/components/content/`.
- When the spec changes: `python3 -I scripts/sync-stubs-from-spec.py "references/AML Master Curriculum – Content Spec for the Learning App.md" .` – creates missing stubs and refreshes stub metadata; never touches units whose status is draft or reviewed.
- Every internal link goes through `src/lib/urls.ts` (`url`, `unitUrl`, `moduleUrl`) or `<UnitLink>`; never hard-code `/aml-learn/`.
- Mark pages that host an interactive widget with a `data-widget` element; the JS budget applies to all other pages. The `Widget` frame sets it.
- Content components (`src/components/content/`): `Layer`, `Symbols` (symbol strip, KaTeX at build time), `Derivation` + `Step` (one step per click), `WorkedExample` (named slots via `<Fragment slot="statement">` / `"takeaway"`), `Question`, `Recipe`, `UnitLink`, `Supplementary` (badge for *(added)* material). Layers render open in their Standard-depth state, so the default view has no layout shift.
- Plot kit (`src/components/plot/`): `Plot` (scales via context), `Line`, `Dots`, `Area`, `Region`, `Handle` (pointer + arrow keys, Shift ×10), `Slider`, `Segmented`, `StackBars`, `Widget`. Widgets live in `src/components/widgets/m<k>/`, their seeded synthetic data in `src/lib/data/m<k>.ts`; maths they rely on gets a Vitest test in `tests/unit/math.test.ts`.
- MDX: LaTeX (braces included) is fine inside `$…$`; outside maths avoid `{`, `}` and `<` (write comparisons as `$q<1$`). Load widgets with `client:visible`.
- KaTeX: `pnpm-workspace.yaml` makes rehype-katex use the same version as `package.json`; change both together, or exponents lose their size. Inline formulas break only at relations and operators: put `\allowbreak` into long lists, so that they fit a phone.
- Astro 7 specifics checked against the installed package: Markdown uses `unified()` from `@astrojs/markdown-remark` (MDX inherits its plugins); persisted islands only receive new props when `transition:persist` sits on the island itself; `compressHTML: true` keeps spaces around inline maths.

## Workflow

- One branch and PR per milestone; the owner reviews and merges. Never push to `main`.
- Build order: app shell and design system → M3.1–M3.8 as the reviewed test module → M1 → M2 → M4 → M5 → M6 → M7 → M8 → ensembles (M3.9+), M10, M11. M0 refreshers when first linked.
- Fixes to the spec's errors go into the unit files and are listed in the PR description.
