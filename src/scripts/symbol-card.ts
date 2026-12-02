/**
 * Symbol cards: hovering a term marked \sym{id}{…} in a formula (or tapping it on a touch screen),
 * or hovering/focusing a symbol in the strip, shows the unit's card for that symbol: what it means,
 * an example and a small picture. Cards are <template id="sym-…"> elements written by Symbols.astro.
 * Escape, a tap elsewhere or moving away closes the card.
 */
const GAP = 8;
/** document- and window-level listeners of the previous page, removed on the next page load */
let pageListeners: AbortController | undefined;

function setup() {
  const root = document.querySelector<HTMLElement>('[data-unit]');
  if (!root || root.dataset.symReady) return;
  root.dataset.symReady = '1';
  pageListeners?.abort();
  if (!document.querySelector('template[id^="sym-"]')) return;
  pageListeners = new AbortController();
  const signal = pageListeners.signal;
  document.getElementById('sym-card')?.remove();
  const card = document.createElement('div');
  card.id = 'sym-card';
  card.setAttribute('role', 'tooltip');
  card.className = 'sym-card';
  card.hidden = true;
  document.body.append(card);

  let anchor: HTMLElement | null = null;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let showTimer: ReturnType<typeof setTimeout> | undefined;

  const idOf = (el: HTMLElement) => el.dataset.sym ?? el.dataset.symTrigger ?? '';

  const place = () => {
    if (!anchor || card.hidden) return;
    const r = anchor.getBoundingClientRect();
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    const left = Math.min(Math.max(GAP, r.left + r.width / 2 - w / 2), window.innerWidth - w - GAP);
    let top = r.bottom + GAP;
    if (top + h > window.innerHeight - GAP && r.top - h - GAP > GAP) top = r.top - h - GAP;
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  };

  const hide = () => {
    clearTimeout(showTimer);
    if (!anchor) return;
    anchor.classList.remove('sym-active');
    anchor.removeAttribute('aria-describedby');
    anchor = null;
    card.hidden = true;
  };

  const show = (el: HTMLElement) => {
    clearTimeout(hideTimer);
    if (anchor === el) return;
    const tpl = document.getElementById(`sym-${idOf(el)}`);
    if (!(tpl instanceof HTMLTemplateElement)) return;
    hide();
    card.replaceChildren(tpl.content.cloneNode(true));
    card.hidden = false;
    anchor = el;
    el.classList.add('sym-active');
    if (el.matches('button')) el.setAttribute('aria-describedby', card.id);
    place();
  };

  const later = (fn: () => void, ms: number) => setTimeout(fn, ms);
  const termOf = (t: EventTarget | null) =>
    t instanceof Element ? t.closest<HTMLElement>('.katex [data-sym], [data-sym-trigger]') : null;

  root.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const el = termOf(e.target);
    if (!el) return;
    clearTimeout(hideTimer);
    clearTimeout(showTimer);
    showTimer = later(() => show(el), anchor ? 0 : 120);
  });
  root.addEventListener('pointerout', (e) => {
    const el = termOf(e.target);
    if (e.pointerType === 'touch' || !el) return;
    clearTimeout(showTimer);
    // leaving a term closes only its own card, not one opened meanwhile by keyboard focus
    if (el !== anchor) return;
    if (e.relatedTarget instanceof Node && card.contains(e.relatedTarget)) return;
    hideTimer = later(hide, 200);
  });
  card.addEventListener('pointerenter', () => clearTimeout(hideTimer));
  card.addEventListener('pointerleave', () => (hideTimer = later(hide, 200)));

  // tap (or click) on a formula term toggles its card
  root.addEventListener('click', (e) => {
    const el = termOf(e.target);
    if (el && !el.matches('button')) {
      if (anchor === el) hide();
      else show(el);
    }
  });
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (anchor && e.target instanceof Node && !card.contains(e.target) && !termOf(e.target)) hide();
    },
    { signal },
  );

  root.addEventListener('focusin', (e) => {
    const el = termOf(e.target);
    if (el) show(el);
  });
  root.addEventListener('focusout', (e) => {
    if (termOf(e.target)) hide();
  });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && hide(), { signal });
  window.addEventListener('scroll', place, { passive: true, signal });
  window.addEventListener('resize', place, { signal });
  document.addEventListener('astro:before-swap', hide, { once: true, signal });
}

document.addEventListener('astro:page-load', setup);

export {};
