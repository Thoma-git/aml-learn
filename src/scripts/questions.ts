import { answers, marks, setMark, type Mark } from '../lib/stores';
import type { Checks } from '../lib/checks/types';
import { createWatcher } from '../lib/figure-check';
import { moduleOf } from '../lib/ids';
import { questionKey } from '../lib/questions';

/** Marks, "show all answers", links to a question, and figure checks (see QuestionFrame.astro). */
const BADGE: Record<Mark, string> = { got: '✓ got it', review: '↻ review' };

/** one file per module, loaded only when the page has a figure question */
const CHECK_FILES = import.meta.glob<{ CHECKS: Checks }>('../lib/checks/m*.ts');

/** newest state of every figure on the page; Widget.svelte publishes it */
const figures = new Map<string, unknown>();
type Watcher = ReturnType<typeof createWatcher<never>>;
let watchers: { figure: string; watcher: Watcher }[] = [];
let cleanup: (() => void)[] = [];

const all = () => [...document.querySelectorAll<HTMLDetailsElement>('[data-question]')];
const answerOf = (q: HTMLElement) => q.querySelector<HTMLDetailsElement>('[data-answer]')!;
const keyOf = (q: HTMLElement) => questionKey(q.closest<HTMLElement>('[data-unit]')?.dataset.unit ?? '', q.dataset.question!);

function renderMarks() {
  const m = marks.get();
  for (const q of all()) {
    const mark = m[keyOf(q)];
    if (mark) q.dataset.marked = mark;
    else delete q.dataset.marked;
    q.querySelector('[data-mark-badge]')!.textContent = mark ? BADGE[mark] : '';
    for (const b of q.querySelectorAll<HTMLButtonElement>('[data-mark]')) b.setAttribute('aria-pressed', String(b.dataset.mark === mark));
  }
}

function applyAnswers(show: boolean) {
  for (const q of all()) {
    q.open = show;
    answerOf(q).open = show;
    if (show) q.querySelector<HTMLButtonElement>('[data-step-all]')?.click();
  }
}

/** A link to a question (…#q3) opens it and everything around it, but not its answer. */
function openLinked() {
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id ? document.getElementById(id) : null;
  if (!target?.matches('[data-question]')) return;
  for (let el: Element | null = target; el; el = el.parentElement) if (el instanceof HTMLDetailsElement) el.open = true;
  target.scrollIntoView({ block: 'start' });
}

async function watchFigure(q: HTMLDetailsElement) {
  const key = keyOf(q);
  const file = `../lib/checks/${moduleOf(key).toLowerCase()}.ts`;
  const check = (await CHECK_FILES[file]?.())?.CHECKS[key];
  if (!check || !q.isConnected) return;
  const answer = answerOf(q);
  const watcher = createWatcher(check.ok, () => {
    q.querySelector('[data-solved]')!.textContent = '✓ That’s it. The answer explains why.';
    setMark(key, 'got');
  });
  const sync = () => (q.open && !answer.open ? watcher.start(figures.get(check.figure) as never) : watcher.stop());
  q.addEventListener('toggle', sync);
  answer.addEventListener('toggle', sync);
  sync();
  watchers.push({ figure: check.figure, watcher });
}

document.addEventListener('aml:figure', (e) => {
  const { name, state } = (e as CustomEvent<{ name: string; state: unknown }>).detail;
  figures.set(name, state);
  for (const w of watchers) if (w.figure === name) w.watcher.update(state as never);
});
document.addEventListener('astro:before-swap', () => {
  for (const w of watchers) w.watcher.stop();
  watchers = [];
  figures.clear();
  for (const f of cleanup) f();
  cleanup = [];
});
document.addEventListener('astro:page-load', () => {
  for (const q of all()) {
    q.querySelector<HTMLElement>('[data-marks]')!.hidden = false;
    for (const b of q.querySelectorAll<HTMLButtonElement>('[data-mark]'))
      b.addEventListener('click', () => {
        const mark = b.dataset.mark as Mark;
        setMark(keyOf(q), marks.get()[keyOf(q)] === mark ? null : mark);
      });
    if (q.dataset.figure) void watchFigure(q);
  }
  renderMarks();
  if (answers.get() === 'show') applyAnswers(true);
  openLinked();
  cleanup = [marks.listen(renderMarks), answers.listen((v) => applyAnswers(v === 'show'))];
});
window.addEventListener('hashchange', openLinked);
