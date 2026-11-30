// Die Bühne: eine einzige, festgehaltene Ansicht (Onepager). Beim Scrollen bleibt alles stehen,
// nur der Inhalt wechselt: links der Text, rechts das Board mit Diagramm und Antwort.
// Scrollen, die Kapitelleiste und die Knöpfe Zurück/Weiter führen alle zum selben Schritt.
//
// Zwei Wege: Schritt 0 ist die Vorstellung. Danach folgen die Schritte des gewählten Gletschers.
// Wer ohne Wahl weiterscrollt, ist im Weg des Aletsch. Der Umschalter oben wechselt jederzeit.

import { L, onLang } from './i18n.js';
import { h, clamp, prefersReducedMotion } from './util.js';
import { CHAPTERS } from './story.js';

const STEP_VH = 90; // Scrollweg pro Schritt in svh
const NAMES = { aletsch: 'Aletsch', pizol: 'Pizol' };

export function createStage(section, routes, onStep) {
  const pin = section.querySelector('[data-pin]');
  const rail = section.querySelector('[data-rail]');
  const routeEl = section.querySelector('[data-route]');
  const textEl = section.querySelector('[data-step-text]');
  const prev = section.querySelector('[data-prev]');
  const next = section.querySelector('[data-next]');
  const count = section.querySelector('[data-count]');
  let current = -1;
  let route = null; // null = noch nicht gewählt (zählt als Aletsch)
  let steps = [];

  const routeNow = () => route || 'aletsch';
  function useRoute(slug) {
    steps = [routes.choose, ...routes[slug]];
    section.style.height = `calc(${steps.length} * ${STEP_VH}svh + 100svh)`;
  }

  // ---------- Umschalter Aletsch | Pizol
  function renderRoute() {
    routeEl.replaceChildren(...['aletsch', 'pizol'].map((slug) => {
      const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(routeNow() === slug) });
      b.append(h('span', { class: `mark mark--${slug === 'aletsch' ? 'a' : 'p'}`, 'aria-hidden': 'true' }), document.createTextNode(NAMES[slug]));
      b.addEventListener('click', () => setRoute(slug));
      return b;
    }));
    routeEl.hidden = current <= 0;
  }

  // ---------- Kapitelleiste: ein Feld pro Kapitel, gefüllt je nach Fortschritt
  function renderRail() {
    rail.replaceChildren(...CHAPTERS[routeNow()].map((c, ci) => {
      const idx = steps.map((s, i) => (s.chapter === ci ? i : -1)).filter((i) => i >= 0);
      const b = h('button', { type: 'button', class: 'rail-ch', 'data-ch': String(ci) });
      b.append(h('span', { class: 'rail-num num' }, String(ci + 1).padStart(2, '0')), h('span', { class: 'rail-name' }, L(...c)));
      const bar = h('span', { class: 'rail-bar', 'aria-hidden': 'true' });
      for (const i of idx) bar.append(h('i', { 'data-si': String(i) }));
      b.append(bar);
      b.addEventListener('click', () => go(ci === 0 && current > 0 ? 1 : idx[0]));
      return b;
    }));
    mark();
  }
  function mark() {
    for (const b of rail.querySelectorAll('.rail-ch')) {
      const ci = Number(b.dataset.ch);
      const isCur = steps[current]?.chapter === ci;
      b.toggleAttribute('aria-current', isCur);
      if (isCur) b.setAttribute('aria-current', 'step');
    }
    for (const i of rail.querySelectorAll('[data-si]')) i.classList.toggle('is-done', Number(i.dataset.si) <= current);
  }

  // ---------- Scroll → Schritt
  function travel() { return section.offsetHeight - window.innerHeight; }
  function stepFromScroll() {
    const r = section.getBoundingClientRect();
    const t = travel();
    if (t <= 0) return 0;
    const p = clamp(-r.top / t, 0, 0.9999);
    return Math.floor(p * steps.length);
  }
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const r = section.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      set(stepFromScroll());
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /** Scrollposition für Schritt i (Mitte seines Scrollbereichs) */
  const topFor = (i) => window.scrollY + section.getBoundingClientRect().top + ((i + 0.5) / steps.length) * travel();
  /** Zu Schritt i scrollen */
  function go(i) {
    i = clamp(i, 0, steps.length - 1);
    window.scrollTo({ top: topFor(i), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    set(i);
  }
  /** Ohne Fahrt springen (Wegwechsel: die Sektion ändert ihre Höhe) */
  function jump(i) {
    i = clamp(i, 0, steps.length - 1);
    window.scrollTo({ top: topFor(i), behavior: 'instant' });
    set(i, true);
  }
  prev.addEventListener('click', () => go(current - 1));
  next.addEventListener('click', () => go(current + 1));

  /** Weg wählen. Beim Wechsel mitten in der Geschichte: an den Anfang desselben Kapitels. */
  function setRoute(slug) {
    const ch = current > 0 ? steps[current].chapter : 0;
    const changed = slug !== routeNow();
    route = slug;
    if (!changed && current > 0) { renderRoute(); return; }
    if (changed) useRoute(slug);
    renderRail();
    renderRoute();
    const first = steps.findIndex((s, i) => i > 0 && s.chapter === ch);
    jump(current <= 0 || ch === 0 ? 1 : Math.max(1, first));
  }

  // ---------- Text links: alter Text gleitet weg, neuer kommt
  function renderText(i, dir) {
    const s = steps[i];
    const box = h('div', { class: `step-body ${dir > 0 ? 'from-below' : 'from-above'}` });
    // Kein Kapitel-Obertitel: die Kapitelleiste oben zeigt das Kapitel schon
    box.append(h('h2', { class: 'step-title' }, L(...s.title)));
    box.append(h('p', { class: 'step-text' }, L(...s.text)));
    if (s.voice) {
      const q = h('blockquote', { class: `voice voice--${s.voice.slug}` });
      q.append(h('p', { class: 'voice-name' }, NAMES[s.voice.slug]), h('p', {}, L(...s.voice.text)));
      box.append(q);
    }
    const task = s.quiz?.task || s.task;
    if (task) box.append(h('p', { class: 'step-task' }, L(...task)));
    if (s.talk) {
      const row = h('p', { class: 'step-actions' });
      for (const [to, de, en] of [['aletsch', 'Aletsch fragen', 'Ask the Aletsch'], ['pizol', 'Pizol fragen', 'Ask the Pizol'], ['team', 'Das Team fragen', 'Ask the team']]) {
        const b = h('button', { type: 'button', class: to === 'team' ? 'btn' : 'btn btn--line', 'data-open-chat': to }, L(de, en));
        row.append(b);
      }
      box.append(row);
    }
    const old = [...textEl.children];
    for (const o of old) {
      o.classList.add(dir > 0 ? 'to-above' : 'to-below');
      o.setAttribute('aria-hidden', 'true');
      setTimeout(() => o.remove(), prefersReducedMotion() ? 0 : 420);
    }
    textEl.append(box);
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('is-in')));
  }

  function set(i, force = false) {
    if (i === current && !force) return;
    const dir = i >= current ? 1 : -1;
    current = i;
    if (i > 0 && !route) { route = 'aletsch'; } // weitergescrollt ohne Wahl
    renderText(i, dir);
    prev.disabled = i === 0;
    next.disabled = i === steps.length - 1;
    count.textContent = L(`Schritt ${i + 1} von ${steps.length}`, `Step ${i + 1} of ${steps.length}`);
    mark();
    renderRoute();
    onStep(i, steps[i]);
  }

  useRoute('aletsch');
  renderRail();
  onLang(() => { renderRail(); renderRoute(); if (current >= 0) set(current, true); });
  set(stepFromScroll(), true);

  return {
    go, setRoute, pin,
    get current() { return current; },
    get step() { return steps[current]; },
    get route() { return routeNow(); },
  };
}
