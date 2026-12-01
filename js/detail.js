// Detailebene (aus V5, in V6 ohne KI-Knöpfe, wenn kein hooks.ask): ein Panel, das von rechts hereinfährt (auf dem Handy als Blatt von unten).
// Inhalt wie die weissen Boxen aus V4: gewähltes Jahr als eigenes Label, der Gletscher in der Ich-Form
// (ein Farbmarker), Kennzahlen, «Warum?» mit Balken, Links «Hintergrund lesen», «Mehr fragen»,
// «Wie lese ich dieses Diagramm?». Im Panel blättert man durch die Punkte des aktuellen Diagramms.
//
// Schliessen per X, ESC oder Klick daneben. Solange es offen ist, steht die Story still; danach ist
// man an derselben Scrollposition, und der Fokus kehrt zum auslösenden Knopf zurück.

import { L, onLang } from './i18n.js';
import { h, signed, clamp, prefersReducedMotion } from './util.js';
import { nameOf, ROLE, COLOR, WIN, hotspotsFor } from './data.js';
import { detail, GUIDE, tag } from './answers.js';

export function createDetail(dlg, data, hooks) {
  const body = dlg.querySelector('[data-detail-body]');
  const posEl = dlg.querySelector('[data-detail-pos]');
  const prev = dlg.querySelector('[data-detail-prev]');
  const next = dlg.querySelector('[data-detail-next]');
  const closeBtn = dlg.querySelector('[data-detail-close]');
  let cur = null;          // { slug, view, id }
  let trigger = null;      // Knopf, der das Panel geöffnet hat
  let savedY = 0;
  let closing = 0;

  const list = () => hotspotsFor(data, cur.slug, cur.view);

  function open(slug, view, id, from) {
    clearTimeout(closing); closing = 0;
    cur = { slug, view, id };
    if (from) trigger = from;
    render();
    if (!dlg.open) {
      savedY = window.scrollY;
      document.documentElement.classList.add('panel-open');
      dlg.classList.remove('is-closing');
      dlg.showModal();
      body.scrollTop = 0;
      dlg.querySelector('[data-detail-title]')?.focus({ preventScroll: true });
    }
    hooks.onChange?.(cur);
  }

  function close() {
    if (!dlg.open || closing) return;
    const done = () => {
      closing = 0;
      dlg.close();
      dlg.classList.remove('is-closing');
      document.documentElement.classList.remove('panel-open');
      window.scrollTo({ top: savedY, behavior: 'instant' });
      const back = trigger && document.contains(trigger) ? trigger : hooks.fallbackFocus?.(cur);
      back?.focus({ preventScroll: true });
      const was = cur;
      cur = null;
      hooks.onClose?.(was);
    };
    if (prefersReducedMotion()) { done(); return; }
    dlg.classList.add('is-closing');
    closing = setTimeout(done, 260);
  }

  function step(d) {
    const all = list();
    const i = all.findIndex((x) => x.id === cur.id);
    const n = all[clamp(i + d, 0, all.length - 1)];
    if (!n || n.id === cur.id) return;
    trigger = null;
    open(cur.slug, cur.view, n.id);
  }

  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  closeBtn.addEventListener('click', close);
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  dlg.addEventListener('keydown', (e) => {
    if (e.target.closest('textarea, input')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });

  // ---------- Inhalt
  function render() {
    const all = list();
    const i = all.findIndex((x) => x.id === cur.id);
    const hs = all[i];
    posEl.textContent = L(`Punkt ${i + 1} von ${all.length}`, `Point ${i + 1} of ${all.length}`);
    prev.disabled = i <= 0;
    next.disabled = i >= all.length - 1;
    prev.setAttribute('aria-label', i > 0 ? L(`Vorheriger Punkt: ${tag(data, cur.slug, cur.view, all[i - 1])}`, `Previous point: ${tag(data, cur.slug, cur.view, all[i - 1])}`) : L('Vorheriger Punkt', 'Previous point'));
    next.setAttribute('aria-label', i < all.length - 1 ? L(`Nächster Punkt: ${tag(data, cur.slug, cur.view, all[i + 1])}`, `Next point: ${tag(data, cur.slug, cur.view, all[i + 1])}`) : L('Nächster Punkt', 'Next point'));
    const a = detail(data, cur.slug, cur.view, hs);

    const box = h('article', { class: 'd-card' });
    // Kopf: gewähltes Jahr als eigenes Label, darunter die Überschrift
    const top = h('header', { class: 'd-top' });
    if (a.pick) top.append(h('p', { class: 'd-pick num' }, a.pick));
    top.append(h('h2', { class: 'd-title', id: 'detail-title', tabindex: '-1', 'data-detail-title': '' }, a.title));
    box.append(top);
    // Wer spricht: ein Farbmarker
    const who = h('p', { class: 'd-who' });
    const mk = h('span', { class: 'd-mark', 'aria-hidden': 'true' });
    mk.style.background = COLOR[a.slug];
    who.append(mk, h('strong', {}, nameOf(a.slug)), h('span', { class: 'd-role' }, ROLE[a.slug]()));
    box.append(who);
    box.append(h('p', { class: 'd-text' }, a.text));
    // Kennzahlen
    if (a.figures?.length) {
      const dl = h('dl', { class: 'd-figs' });
      for (const f of a.figures) {
        const d = h('div', { class: 'd-fig' });
        d.append(h('dt', {}, f.label), h('dd', { class: 'num' }, f.value));
        dl.append(d);
      }
      box.append(dl);
    }
    if (a.why) box.append(why(a.why));
    // Aktionen
    const act = h('p', { class: 'd-actions' });
    if (a.bg && data.hintergrund?.[a.bg]) {
      const b = h('button', { type: 'button', class: 'link-btn' }, L('Hintergrund lesen', 'Read the background'));
      b.addEventListener('click', () => hooks.openBg(a.bg));
      act.append(b);
    }
    if (a.ask && hooks.ask) {
      const b = h('button', { type: 'button', class: 'link-btn' }, L('Mehr fragen', 'Ask more'));
      b.append(h('span', { class: 'ai-tag' }, 'KI'));
      b.addEventListener('click', () => hooks.ask(a.ask, cur));
      act.append(b);
    }
    const guideBtn = h('button', { type: 'button', class: 'link-btn', 'aria-expanded': 'false', 'aria-controls': 'd-guide' }, L('Wie lese ich dieses Diagramm?', 'How do I read this chart?'));
    act.append(guideBtn);
    box.append(act);
    const guide = h('div', { class: 'd-guide', id: 'd-guide', hidden: '' });
    guide.append(h('p', { class: 'd-guide-who' }, L('Erklärer', 'Explainer')), h('p', {}, L(...GUIDE[cur.view])));
    if (hooks.ask) {
      const own = h('button', { type: 'button', class: 'link-btn' }, L('Eigene Frage zum Diagramm', 'Your own question about the chart'));
      own.append(h('span', { class: 'ai-tag' }, 'KI'));
      own.addEventListener('click', () => hooks.ask({ q: '', to: 'erklaerer', point: null }, cur));
      guide.append(own);
    }
    guideBtn.addEventListener('click', () => {
      const show = guide.hidden;
      guide.hidden = !show;
      guideBtn.setAttribute('aria-expanded', String(show));
      if (show) guide.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
    box.append(guide);
    body.replaceChildren(box);
    body.scrollTop = 0;
    // Balken wachsen nach dem Einblenden
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('is-in')));
  }

  // ---------- «Warum?»
  function why(w) {
    const box = h('section', { class: 'why', 'aria-label': L('Warum?', 'Why?') });
    box.append(h('h3', { class: 'why-title' }, L('Warum?', 'Why?')));
    box.append(h('p', { class: 'why-verdict' }, w.verdict));
    if (w.kind === 'waterfall') box.append(waterfall(w));
    else if (w.kind === 'compare') box.append(compare(w));
    else box.append(bars(w));
    if (w.note) box.append(h('p', { class: 'why-note' }, w.note));
    return box;
  }

  /** Wasserfall: Durchschnittsjahr → ± Winter → ± Sommer → gemessenes Jahr. Jeder Balken beginnt, wo der vorherige endet. */
  function waterfall(w) {
    let run = 0;
    const segs = w.rows.map((r) => {
      let a, b;
      if (r.kind === 'base') { a = 0; b = r.value; run = r.value; }
      else if (r.kind === 'total') { a = 0; b = r.value; }
      else { a = run; b = run + r.value; run = b; }
      return { ...r, a, b };
    });
    const vals = segs.flatMap((s) => [s.a, s.b, 0]);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const pct = (v) => ((v - lo) / ((hi - lo) || 1)) * 100;
    const fill = { base: 'var(--rule-2)', winter: WIN[w.slug], summer: COLOR[w.slug], total: 'var(--ink)' };
    const list = h('div', { class: 'wf', role: 'img', 'aria-label': w.rows.map((r) => `${r.label}: ${signed(r.value)} mm`).join('. ') });
    segs.forEach((s, i) => {
      const row = h('div', { class: `wf-row wf-row--${s.kind}`, 'aria-hidden': 'true' });
      row.append(h('span', { class: 'wf-lab' }, s.label), h('span', { class: 'wf-val num' }, `${signed(s.value)} mm`));
      const track = h('span', { class: 'wf-track' });
      const zero = h('i', { class: 'wf-zero' });
      zero.style.left = `${pct(0)}%`;
      const bar = h('i', { class: 'wf-bar' });
      bar.style.background = fill[s.kind];
      bar.style.setProperty('--l0', `${pct(s.a)}%`);
      bar.style.setProperty('--l', `${pct(Math.min(s.a, s.b))}%`);
      bar.style.setProperty('--w', `${Math.max(0.8, Math.abs(pct(s.b) - pct(s.a)))}%`);
      bar.style.setProperty('--d', `${80 + i * 180}ms`);
      track.append(bar, zero);
      row.append(track);
      list.append(row);
    });
    return list;
  }

  /** Einfache waagrechte Balken (Werte mit Vorzeichen: Balken vom Nullpunkt aus) */
  function bars(w) {
    const vals = w.rows.map((r) => r.value);
    const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
    const pct = (v) => ((v - lo) / ((hi - lo) || 1)) * 100;
    const list = h('div', { class: 'wf', role: 'img', 'aria-label': w.rows.map((r) => `${r.label}: ${r.text}`).join('. ') });
    w.rows.forEach((r, i) => {
      const row = h('div', { class: 'wf-row', 'aria-hidden': 'true' });
      row.append(h('span', { class: 'wf-lab' }, r.label), h('span', { class: 'wf-val num' }, r.text));
      const track = h('span', { class: 'wf-track' });
      const bar = h('i', { class: 'wf-bar' });
      bar.style.background = r.color;
      bar.style.setProperty('--l0', `${pct(0)}%`);
      bar.style.setProperty('--l', `${pct(Math.min(0, r.value))}%`);
      bar.style.setProperty('--w', `${Math.max(0.8, Math.abs(pct(r.value) - pct(0)))}%`);
      bar.style.setProperty('--d', `${80 + i * 140}ms`);
      track.append(bar);
      if (lo < 0 && hi > 0) { const z = h('i', { class: 'wf-zero' }); z.style.left = `${pct(0)}%`; track.append(z); }
      row.append(track);
      list.append(row);
    });
    return list;
  }

  /** Zwei Gletscher nebeneinander: Winter, Sommer, Jahr */
  function compare(w) {
    const tbl = h('div', { class: 'why-cmp' });
    for (const r of w.rows) {
      const max = Math.max(Math.abs(r.a), Math.abs(r.b)) || 1;
      const row = h('div', { class: 'why-cmp-row' });
      row.append(h('p', { class: 'why-lab' }, r.label));
      for (const [s, v] of [[w.a, r.a], [w.b, r.b]]) {
        const line = h('p', { class: 'why-cmp-line' });
        const bar = h('span', { class: 'why-bar' });
        bar.style.setProperty('--w', `${clamp(Math.abs(v) / max, 0.02, 1) * 100}%`);
        bar.style.setProperty('--c', COLOR[s]);
        line.append(h('span', { class: 'why-cmp-name' }, nameOf(s)), bar, h('span', { class: 'why-cmp-val num' }, `${signed(v)} mm`));
        row.append(line);
      }
      tbl.append(row);
    }
    return tbl;
  }

  onLang(() => { if (cur && dlg.open) render(); });

  return {
    open, close,
    get current() { return cur; },
    get isOpen() { return dlg.open; },
  };
}


