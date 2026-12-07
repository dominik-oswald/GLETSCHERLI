// Info-Spalte (V9, ersetzt das Detail-Panel aus V5–V8). Kein Overlay von der Seite mehr: Die Bühne des Kapitels
// bekommt eine dritte Spalte direkt neben dem Diagramm (.stage.has-info, story.js → sideDom). Darin steht im Stil
// der linken Spalte nur der Kurzbeschrieb: Jahr gross, Titel, zwei, drei Sätze in der Ich-Form. Kennzahlen,
// «Warum?» und Links aus V8 fallen weg. Dieselbe Spalte zeigt «Was zeigt das Diagramm?».
//
// Schliessen per × oder ESC; der Fokus kehrt zum auslösenden Knopf zurück. Verlässt das Kapitel den Bildschirm,
// schliesst main.js die Spalte (story.js → onLeave). Das Diagramm rechnet sich über mountFrame(…, onResize) neu.

import { L } from './i18n.js';
import { h, clamp } from './util.js';
import { hotspotsFor } from './data.js';
import { detail, tag, dustShort } from './answers.js';

export function createInfo(data, hooks) {
  let cur = null;          // { kind: 'point', slug, view, id } | { kind: 'guide', view, text }
  let target = null;       // { el, stage }
  let trigger = null;

  const list = () => hotspotsFor(data, cur.slug, cur.view);

  // V10: Öffnen und Schliessen ohne Springen. Die Spalten tauschen ihre Breite (CSS, drei Spuren), das Diagramm
  // bleibt gleich breit. Beim Schliessen bleibt der Inhalt stehen, bis die Spalte zu ist; erst dann hidden.
  const SLIDE = 680;
  function show(t) {
    if (target && target.el !== t.el) hide(target);
    target = t;
    clearTimeout(t.el._hideT);
    if (!t.stage.classList.contains('has-info')) t.stage._busyUntil = performance.now() + SLIDE;
    t.el.hidden = false;
    t.stage.classList.add('has-info');
    requestAnimationFrame(() => t.el.classList.add('is-in'));
  }
  function hide(t) {
    t.el.classList.remove('is-in');
    if (t.stage.classList.contains('has-info')) t.stage._busyUntil = performance.now() + SLIDE;
    t.stage.classList.remove('has-info');
    clearTimeout(t.el._hideT);
    t.el._hideT = setTimeout(() => {
      if (t.stage.classList.contains('has-info')) return;   // inzwischen wieder geöffnet
      t.el.hidden = true;
      t.el.replaceChildren();
    }, SLIDE);
  }

  function bar(pos, nav) {
    const b = h('div', { class: 'info-bar' });
    if (nav) {
      const prev = h('button', { type: 'button', class: 'info-nav', 'aria-label': L('Vorheriger Punkt', 'Previous point') }, '‹');
      const next = h('button', { type: 'button', class: 'info-nav', 'aria-label': L('Nächster Punkt', 'Next point') }, '›');
      prev.disabled = nav.i <= 0;
      next.disabled = nav.i >= nav.n - 1;
      prev.addEventListener('click', () => step(-1));
      next.addEventListener('click', () => step(1));
      b.append(prev, h('span', { class: 'info-pos' }, pos), next);
    } else b.append(h('span', { class: 'info-pos' }, pos));
    const x = h('button', { type: 'button', class: 'info-close' });
    x.append(h('span', { 'aria-hidden': 'true' }, '×'), document.createTextNode(L('Schliessen', 'Close')));
    x.addEventListener('click', close);
    b.append(x);
    return b;
  }

  function render() {
    const t = hooks.infoOf(cur.view);
    if (!t) return;
    const body = [];
    if (cur.kind === 'guide') {
      body.push(bar(L('Erklärung', 'Explanation')));
      body.push(h('p', { class: 'info-kicker' }, L('So liest du', 'How to read')));
      body.push(h('h3', { class: 'info-title', tabindex: '-1', 'data-info-title': '' }, L('Was zeigt das Diagramm?', 'What does the chart show?')));
      body.push(h('p', { class: 'info-text' }, cur.text));
    } else {
      const all = list();
      const i = all.findIndex((x) => x.id === cur.id);
      const hs = all[i];
      const a = detail(data, cur.slug, cur.view, hs);
      body.push(bar(L(`Punkt ${i + 1} von ${all.length}`, `Point ${i + 1} of ${all.length}`), { i, n: all.length }));
      if (a.pick) body.push(h('p', { class: 'info-kicker info-kicker--num' }, a.pick));
      body.push(h('h3', { class: 'info-title', tabindex: '-1', 'data-info-title': '' }, a.title));
      body.push(h('p', { class: 'info-text' }, a.text));
      if (hs.year === 2022) {
        const d = dustShort();
        body.push(h('p', { class: 'info-text' }, d.text));
        const src = h('p', { class: 'info-src' });
        src.append(document.createTextNode(L('Quelle: ', 'Source: ')), h('a', { href: d.source.url, target: '_blank', rel: 'noopener' }, d.source.label));
        body.push(src);
      }
      t.el.setAttribute('aria-label', tag(data, cur.slug, cur.view, hs));
    }
    t.el.replaceChildren(...body);
    show(t);
  }

  function focusTitle() {
    requestAnimationFrame(() => requestAnimationFrame(() => target?.el.querySelector('[data-info-title]')?.focus({ preventScroll: true })));
  }

  /** Kurzbeschrieb zu einem Punkt */
  function open(slug, view, id, from) {
    cur = { kind: 'point', slug, view, id };
    if (from) trigger = from;
    render();
    focusTitle();
    hooks.onChange?.(cur);
  }
  /** «Was zeigt das Diagramm?» in derselben Spalte */
  function openGuide(view, from, text) {
    if (cur?.kind === 'guide' && cur.view === view) { close(); return; }
    if (cur?.kind === 'point') hooks.onClose?.(cur);
    cur = { kind: 'guide', view, text };
    trigger = from || null;
    render();
    from?.setAttribute('aria-expanded', 'true');
    focusTitle();
  }
  function step(d) {
    const all = list();
    const i = all.findIndex((x) => x.id === cur.id);
    const n = all[clamp(i + d, 0, all.length - 1)];
    if (!n || n.id === cur.id) return;
    trigger = hooks.fallbackFocus?.({ ...cur, id: n.id }) || trigger;
    open(cur.slug, cur.view, n.id);
  }
  function close() {
    if (!cur) return;
    const was = cur;
    const hadFocus = target?.el.contains(document.activeElement);
    if (target) hide(target);
    target = null;
    cur = null;
    if (was.kind === 'guide') trigger?.setAttribute('aria-expanded', 'false');
    if (hadFocus) {
      const back = trigger && document.contains(trigger) ? trigger : hooks.fallbackFocus?.(was);
      back?.focus({ preventScroll: true });
    }
    trigger = null;
    if (was.kind === 'point') hooks.onClose?.(was);
  }

  document.addEventListener('keydown', (e) => {
    if (!cur || e.key !== 'Escape' || e.target.closest?.('.admin, .persona-bubble')) return;
    e.preventDefault();
    close();
  });

  return {
    open, openGuide, close,
    /** Story neu gebaut (Sprache, anderer Gletscher): alte Spalte vergessen */
    reset() { cur = null; target = null; trigger = null; },
    get current() { return cur?.kind === 'point' ? cur : null; },
    get view() { return cur?.view || null; },
    get isOpen() { return !!cur; },
  };
}
