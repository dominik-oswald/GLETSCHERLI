// Scrollytelling wie in V2: Die Abschnitte fliessen beim Scrollen vorbei, das Diagramm bleibt daneben
// stehen (sticky) und verändert sich zum Abschnitt, der gerade auf Lesehöhe ist.
// Oben eine Leiste: Gletscher wechseln und Kapitel-Navigation mit Fortschritt (keine Kapitelzeile
// über den Headlines). Fakten im Text sind Knöpfe, die das Detail-Panel öffnen.

import { L, onLang } from './i18n.js';
import { h, clamp, prefersReducedMotion } from './util.js';
import { SLUGS, NAME, ROLE, hotspotsFor } from './data.js';
import { CHAPTERS, buildStory, parseFacts } from './story.js';

const mobile = window.matchMedia('(max-width: 52rem)');

export function createScrolly(root, data, hooks) {
  const stepsEl = root.querySelector('[data-steps]');
  const railEl = root.querySelector('[data-rail]');
  const switchEl = root.querySelector('[data-switch]');
  const endEl = root.querySelector('[data-end-actions]');
  const bar = root.querySelector('[data-story-bar]');
  const fig = root.querySelector('.scrolly-fig');
  const chart = hooks.chart;
  let slug = null, steps = [], active = -1;

  // Höhe der Leiste als CSS-Variable: das Diagramm klebt darunter, mit Abstand
  new ResizeObserver(() => document.documentElement.style.setProperty('--bar-h', `${bar.offsetHeight}px`)).observe(bar);

  function setGlacier(s, { chapter = null } = {}) {
    slug = s;
    steps = buildStory(data, slug);
    renderSteps();
    renderSwitch();
    renderRail();
    renderEnd();
    active = -1;
    const first = chapter != null ? Math.max(0, steps.findIndex((st) => st.chapter >= chapter)) : 0;
    show(first, true);
    hooks.onGlacier?.(slug);
    return first;
  }

  // ---------- Abschnitte
  function renderSteps() {
    stepsEl.replaceChildren(...steps.map((st, i) => {
      const art = h('article', { class: 'step', 'data-i': String(i), 'data-chapter': String(st.chapter) });
      art.append(h('h2', { class: 'step-title' }, L(...st.title)));
      const p = h('p', { class: 'step-text' });
      const ids = new Set(hotspotsFor(data, slug, st.view).map((x) => x.id));
      for (const part of parseFacts(L(...st.text))) {
        if (part.id && ids.has(part.id)) {
          const b = h('button', { type: 'button', class: 'fact', 'data-view': st.view, 'data-id': part.id, 'aria-haspopup': 'dialog' }, part.text);
          b.addEventListener('click', () => {
            if (chart.view !== st.view || chart.slug !== slug) chart.show(slug, st.view, st.params);
            hooks.onFact?.(st.view, part.id, b);
          });
          p.append(b);
        } else p.append(document.createTextNode(part.text));
      }
      art.append(p);
      return art;
    }));
  }

  // ---------- Gletscher wechseln
  function renderSwitch() {
    switchEl.replaceChildren(...SLUGS.map((s) => {
      const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(s === slug), title: `${NAME[s]}, ${ROLE[s]()}` });
      b.append(h('i', { class: `mark mark--${s}`, 'aria-hidden': 'true' }), h('span', {}, NAME[s]));
      b.addEventListener('click', () => { if (s !== slug) hooks.onSwitch?.(s, currentChapter()); });
      return b;
    }));
  }
  switchEl.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const next = SLUGS[(SLUGS.indexOf(slug) + d + SLUGS.length) % SLUGS.length];
    hooks.onSwitch?.(next, currentChapter());
    requestAnimationFrame(() => switchEl.querySelector('[aria-checked="true"]')?.focus());
  });

  // ---------- Kapitel-Navigation mit Fortschritt
  function renderRail() {
    railEl.replaceChildren(...CHAPTERS.map((c, ci) => {
      const idx = steps.map((st, i) => (st.chapter === ci ? i : -1)).filter((i) => i >= 0);
      const b = h('button', { type: 'button', class: 'rail-ch', 'data-ch': String(ci) });
      b.append(h('span', { class: 'rail-name' }, L(...c.name)));
      const bars = h('span', { class: 'rail-bar', 'aria-hidden': 'true' });
      for (const i of idx) bars.append(h('i', { 'data-si': String(i) }));
      b.append(bars);
      b.addEventListener('click', () => goChapter(ci));
      return b;
    }));
    markRail();
  }
  function markRail() {
    const ch = steps[active]?.chapter ?? -1;
    for (const b of railEl.querySelectorAll('.rail-ch')) {
      const cur = Number(b.dataset.ch) === ch;
      if (cur) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    }
    for (const i of railEl.querySelectorAll('[data-si]')) i.classList.toggle('is-done', Number(i.dataset.si) <= active);
    // Auf schmalen Bildschirmen scrollt die Leiste waagrecht mit (nie die Seite)
    const cur = railEl.querySelector('[aria-current]');
    if (cur && railEl.scrollWidth > railEl.clientWidth) railEl.scrollLeft = cur.offsetLeft - railEl.clientWidth / 2 + cur.offsetWidth / 2;
  }
  const currentChapter = () => steps[Math.max(0, active)]?.chapter ?? 0;

  function renderEnd() {
    endEl.replaceChildren(...SLUGS.filter((s) => s !== slug).map((s) => {
      const b = h('button', { type: 'button', class: 'btn btn--line' });
      b.append(h('i', { class: `mark mark--${s}`, 'aria-hidden': 'true' }), document.createTextNode(`${NAME[s]}, ${ROLE[s]()}`));
      b.addEventListener('click', () => hooks.onSwitch?.(s, 0));
      return b;
    }));
    const ask = h('button', { type: 'button', class: 'btn', 'data-open-chat': 'team' }, L('Das Team fragen', 'Ask the team'));
    ask.append(h('span', { class: 'ai-tag' }, 'KI'));
    endEl.append(ask);
  }

  // ---------- Scroll → aktiver Abschnitt
  /** Lesehöhe: Desktop etwas über der Mitte; Handy in der Mitte des Bereichs unter dem Diagramm */
  function trigger() {
    if (mobile.matches) {
      const fb = fig.getBoundingClientRect().bottom;
      return fb + (window.innerHeight - fb) * 0.5;
    }
    return window.innerHeight * 0.62;
  }
  function fromScroll() {
    const t = trigger();
    let idx = 0;
    for (const el of stepsEl.children) if (el.getBoundingClientRect().top < t) idx = Number(el.dataset.i);
    return idx;
  }
  function show(i, force = false) {
    if (i === active && !force) return;
    active = i;
    for (const el of stepsEl.children) el.classList.toggle('is-active', Number(el.dataset.i) === i);
    const st = steps[i];
    chart.show(slug, st.view, st.params || {});
    markRail();
    hooks.onStep?.(i, st);
  }
  let ticking = false;
  function onScroll() {
    if (ticking || document.documentElement.classList.contains('panel-open')) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; if (slug) show(fromScroll()); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /** Scrollposition, bei der Abschnitt i auf Lesehöhe liegt */
  function topFor(i) {
    const el = stepsEl.children[i];
    if (!el) return window.scrollY;
    const r = el.getBoundingClientRect();
    // Titel auf etwa 40 % der Höhe (Handy: knapp unter dem Diagramm), sicher über der Lesehöhe
    const target = mobile.matches ? fig.getBoundingClientRect().bottom + 24 : window.innerHeight * 0.4;
    return window.scrollY + r.top - target;
  }
  function scrollToStep(i, behavior = prefersReducedMotion() ? 'auto' : 'smooth') {
    i = clamp(i, 0, steps.length - 1);
    window.scrollTo({ top: topFor(i), behavior });
    if (behavior !== 'smooth') show(i);
  }
  /** An den Anfang der Story: Leiste direkt unter dem Kopf, erster Abschnitt auf Lesehöhe */
  function scrollToStart(behavior = 'instant') {
    const navH = document.querySelector('.nav').offsetHeight;
    window.scrollTo({ top: window.scrollY + root.getBoundingClientRect().top - navH, behavior });
    if (behavior !== 'smooth') show(0);
  }
  function goChapter(ci) {
    const i = steps.findIndex((st) => st.chapter === ci);
    if (i >= 0) scrollToStep(i);
  }

  onLang(() => {
    if (!slug) return;
    renderSteps(); renderSwitch(); renderRail(); renderEnd();
    for (const el of stepsEl.children) el.classList.toggle('is-active', Number(el.dataset.i) === active);
  });

  return {
    setGlacier, scrollToStep, scrollToStart, goChapter,
    get slug() { return slug; },
    get step() { return steps[active]; },
    get steps() { return steps; },
    firstStepOf: (view) => steps.findIndex((st) => st.view === view),
  };
}
