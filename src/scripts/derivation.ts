/** Progressive reveal for [data-derivation] blocks (see Derivation.astro). */
function setup(root: HTMLElement) {
  if (root.dataset.ready) return;
  root.dataset.ready = '1';
  const steps = [...root.querySelectorAll<HTMLElement>('[data-step]')];
  if (steps.length < 2) return;
  const bar = root.querySelector<HTMLElement>('.derivation-bar')!;
  const count = root.querySelector<HTMLElement>('[data-step-count]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-step-next]')!;
  const prev = root.querySelector<HTMLButtonElement>('[data-step-prev]')!;
  const all = root.querySelector<HTMLButtonElement>('[data-step-all]')!;
  let shown = 1;
  const render = () => {
    steps.forEach((s, i) => {
      const visible = i < shown;
      s.classList.toggle('is-hidden', !visible);
      s.classList.toggle('is-new', i === shown - 1 && shown > 1);
      s.setAttribute('aria-hidden', String(!visible));
    });
    count.textContent = `Step ${shown} of ${steps.length}`;
    next.disabled = shown === steps.length;
    prev.disabled = shown === 1;
    all.hidden = shown === steps.length;
  };
  bar.hidden = false;
  next.addEventListener('click', () => {
    shown = Math.min(steps.length, shown + 1);
    render();
  });
  prev.addEventListener('click', () => {
    shown = Math.max(1, shown - 1);
    render();
  });
  all.addEventListener('click', () => {
    shown = steps.length;
    render();
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      (e.key === 'ArrowRight' ? next : prev).click();
    }
  });
  // "Everything" depth shows all steps at once
  if (document.documentElement.dataset.depth === 'everything') shown = steps.length;
  render();
}

document.addEventListener('astro:page-load', () => document.querySelectorAll<HTMLElement>('[data-derivation]').forEach(setup));

export {};
