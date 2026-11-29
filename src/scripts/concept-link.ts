/**
 * Formula ↔ figure linking (design rule 3): hovering or focusing a coloured term in a formula
 * (KaTeX \htmlClass{c-est}{…}) or a figure element with data-concept highlights everything of the
 * same concept on the page and dims the rest.
 */
const CONCEPTS = ['data', 'truth', 'est', 'prior', 'lik', 'post', 'constraint'];

function conceptOf(el: Element | null): string | null {
  while (el && el !== document.body) {
    if (el instanceof HTMLElement || el instanceof SVGElement) {
      const c = el.dataset.concept;
      if (c && CONCEPTS.includes(c)) return c;
      for (const k of CONCEPTS) if (el.classList.contains(`c-${k}`)) return k;
    }
    el = el.parentElement;
  }
  return null;
}

function setup() {
  const root = document.querySelector<HTMLElement>('[data-unit]');
  if (!root || root.dataset.linkReady) return;
  root.dataset.linkReady = '1';
  const set = (c: string | null) => {
    if (c) root.dataset.conceptActive = c;
    else delete root.dataset.conceptActive;
  };
  root.addEventListener('pointerover', (e) => {
    const t = e.target as Element;
    // only formula terms and labelled figure parts start a highlight, not whole widgets
    if (t.closest('.katex, [data-concept]')) set(conceptOf(t));
  });
  root.addEventListener('pointerout', (e) => {
    if (!(e.relatedTarget instanceof Element) || !conceptOf(e.relatedTarget)) set(null);
  });
  root.addEventListener('focusin', (e) => set(conceptOf(e.target as Element)));
  root.addEventListener('focusout', () => set(null));
}

document.addEventListener('astro:page-load', setup);

export {};
