// Antwort-Spalte rechts von der Bühne. Drei Zustände:
//  - idle:    Einladung zum Klicken, Vorschläge für diesen Schritt
//  - answer:  Der Gletscher antwortet (wird «getippt»), darunter «Warum?» als kleines Diagramm,
//             Knöpfe für Hintergrund und «Mehr fragen» (KI)
//  - explain: «So liest du das»: Erklärung des Diagramms und Fragen dazu. Kurzantwort sofort,
//             «Das Team fragen» schickt die Frage an Erklärer, Aletsch und Pizol (KI)

import { L, onLang } from './i18n.js';
import { h, fmt, signed, clamp, prefersReducedMotion } from './util.js';
import { nameOf, ROLE } from './data.js';
import { GUIDE, FAQ } from './story.js';

const narrow = window.matchMedia('(max-width: 68rem)');

export function createPanel(root, hooks) {
  const body = root.querySelector('[data-panel-body]');
  const closeBtn = root.querySelector('[data-panel-close]');
  let typing = 0;
  let last = null; // zuletzt gezeigter Zustand, für den Sprachwechsel

  closeBtn.addEventListener('click', () => root.classList.remove('is-open'));

  function open() { root.classList.add('is-open'); }
  function clearTyping() { clearInterval(typing); typing = 0; }

  function who(slug, extra) {
    const p = h('p', { class: `who who--${slug}` });
    p.append(h('span', { class: `mark mark--${slug === 'aletsch' ? 'a' : slug === 'pizol' ? 'p' : 'x'}`, 'aria-hidden': 'true' }), h('strong', {}, nameOf(slug)), h('span', { class: 'who-role' }, extra ?? ROLE[slug]()));
    return p;
  }

  /** Text Zeichen für Zeichen schreiben (bei reduzierter Bewegung sofort) */
  function type(el, text, done) {
    if (prefersReducedMotion()) { el.textContent = text; done?.(); return; }
    let i = 0;
    el.textContent = '';
    el.classList.add('is-typing');
    const step = Math.max(2, Math.round(text.length / 45));
    const id = setInterval(() => {
      i = Math.min(text.length, i + step);
      el.textContent = text.slice(0, i);
      if (i >= text.length) { clearInterval(id); el.classList.remove('is-typing'); done?.(); }
    }, 16);
    typing = id;
  }

  // ---------- Leerlauf: Wer hier antwortet, und wie man ihn dazu bringt
  function idle(step, { onChip, slug = 'aletsch' }) {
    clearTyping();
    last = { mode: 'idle', step, onChip, slug };
    root.classList.remove('is-open');
    const box = h('div', { class: 'panel-idle' });
    // Bei Ansichten mit beiden Gletschern antwortet der, den man anklickt
    const speaker = ['pairs', 'snow', 'length', 'intro'].includes(step.view) ? null : slug;
    if (speaker) box.append(who(speaker, L('antwortet hier', 'answers here')));
    box.append(h('p', { class: 'panel-hint' }, step.view === 'scenario' && slug !== 'pizol'
      ? L('Wähle unter dem Diagramm ein Szenario. Klick auf die Quadrate für eine Erklärung.', 'Pick a scenario below the chart. Click the squares for an explanation.')
      : step.view === 'cum' && step.draw
        ? L('Erst zeichnen, dann auflösen. Danach kannst du jeden Punkt anklicken.', 'Draw first, then reveal. After that you can click any point.')
        : L('Klick auf einen Wert im Diagramm. Der Gletscher antwortet mit seinen Messwerten und zeigt dir, warum.', 'Click any value in the chart. The glacier answers with its measurements and shows you why.')));
    if (step.chips?.length) {
      const row = h('p', { class: 'chips' });
      row.append(h('span', { class: 'chips-label' }, L('Zum Beispiel', 'For example')));
      for (const c of step.chips) {
        const b = h('button', { type: 'button', class: 'chip' }, L(...c.label));
        b.addEventListener('click', () => onChip(c.pick));
        row.append(b);
      }
      box.append(row);
    }
    box.append(explainButton(step.view, slug));
    body.replaceChildren(box);
  }

  function explainButton(view, slug) {
    const b = h('button', { type: 'button', class: 'link-btn panel-explain' }, L('Wie lese ich dieses Diagramm?', 'How do I read this chart?'));
    b.addEventListener('click', () => explain(view, slug));
    return b;
  }

  // ---------- Antwort. Aufbau von oben nach unten:
  //   gewählter Wert als Chip → Gletscher (ein Farbmarker) → Text (höchstens vier Zeilen) → «Warum?» → Aktionszeile
  function answer(ans, view, ref = null, slug = 'aletsch') {
    clearTyping();
    last = { mode: 'answer', ans, view };
    const box = h('div', { class: 'panel-answer' });
    if (ref || ans.ok != null) {
      const pick = h('p', { class: 'ans-pick' });
      if (ref) pick.append(h('span', { class: 'ans-pick-label' }, L('Gewählt', 'Picked')), h('span', { class: 'pick-chip num' }, ref));
      if (ans.ok != null) pick.append(h('span', { class: `say-ok ${ans.ok ? '' : 'say-ok--miss'}` }, ans.ok ? L('✓ Richtig', '✓ Correct') : L('Noch nicht', 'Not yet')));
      box.append(pick);
    }
    const parts = [];
    for (const v of ans.voices) {
      const block = h('div', { class: `say say--${v.slug}` });
      block.append(who(v.slug));
      const p = h('p', { class: 'say-text is-clamped' });
      block.append(p);
      box.append(block);
      parts.push([p, v.text, block]);
    }
    const after = h('div', { class: 'panel-after' });
    if (ans.why) after.append(why(ans.why));
    // Eine ruhige Aktionszeile: alles als Textlink, mit Abstand zum Inhalt
    const actions = h('p', { class: 'panel-actions' });
    if (ans.bg) {
      const b = h('button', { type: 'button', class: 'link-btn' }, L('Hintergrund lesen', 'Read the background'));
      b.addEventListener('click', () => hooks.openBg(ans.bg));
      actions.append(b);
    }
    if (ans.ask) {
      const b = h('button', { type: 'button', class: 'link-btn' }, L('Mehr fragen', 'Ask more'));
      b.append(h('span', { class: 'ai-tag' }, 'KI'));
      b.addEventListener('click', () => hooks.ask(ans.ask));
      actions.append(b);
    }
    if (ans.go) {
      const b = h('button', { type: 'button', class: 'link-btn' }, ans.go.label);
      b.addEventListener('click', () => hooks.route?.(ans.go.slug));
      actions.append(b);
    }
    if (view) actions.append(explainButton(view, slug));
    if (actions.childElementCount) after.append(actions);
    box.append(after);
    body.replaceChildren(box);
    open();
    // nacheinander tippen, danach «Warum» einblenden
    const run = (k) => {
      if (k >= parts.length) { after.classList.add('is-in'); return; }
      const [p, text, block] = parts[k];
      type(p, text, () => { addMore(p, block); run(k + 1); });
    };
    run(0);
    root.scrollTop = 0;
  }

  /** Langer Text: auf vier Zeilen gekürzt, mit «Ganzer Text» zum Aufklappen */
  function addMore(p, block) {
    if (p.scrollHeight <= p.clientHeight + 2) { p.classList.remove('is-clamped'); return; }
    const b = h('button', { type: 'button', class: 'link-btn say-more', 'aria-expanded': 'false' }, L('Ganzer Text', 'Full text'));
    b.addEventListener('click', () => {
      const openNow = p.classList.toggle('is-clamped') === false;
      b.setAttribute('aria-expanded', String(openNow));
      b.textContent = openNow ? L('Weniger', 'Less') : L('Ganzer Text', 'Full text');
    });
    block.append(b);
  }

  // ---------- «Warum?»
  function why(w) {
    const box = h('div', { class: 'why' });
    box.append(h('p', { class: 'why-title' }, L('Warum?', 'Why?')));
    if (w.kind === 'waterfall') {
      box.append(h('p', { class: 'why-verdict' }, w.verdict));
      box.append(waterfall(w));
    } else if (w.kind === 'compare') {
      box.append(h('p', { class: 'why-verdict' }, w.verdict));
      box.append(compare(w));
    } else {
      box.append(h('p', { class: 'why-verdict why-verdict--plain' }, w.text));
    }
    return box;
  }

  /** Wasserfall als waagrechte Balken in HTML (Schrift bleibt in voller Grösse lesbar):
   *  Durchschnittsjahr → ± Winter → ± Sommer → gemessenes Jahr. Jeder Balken beginnt, wo der vorherige endet. */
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
    const fill = { base: 'var(--rule-2)', winter: w.slug === 'pizol' ? 'var(--p-win)' : 'var(--win)', summer: w.slug === 'pizol' ? 'var(--pizol)' : 'var(--aletsch)', total: 'var(--ink)' };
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
      bar.style.setProperty('--d', `${100 + i * 220}ms`);
      track.append(bar, zero);
      row.append(track);
      list.append(row);
    });
    return list;
  }

  /** Aletsch und Pizol nebeneinander: Winter, Sommer, Altschnee */
  function compare(w) {
    const tbl = h('div', { class: 'why-cmp' });
    for (const r of w.rows) {
      const max = Math.max(Math.abs(r.a), Math.abs(r.p)) || 1;
      const row = h('div', { class: 'why-cmp-row' });
      row.append(h('p', { class: 'why-lab' }, r.label));
      for (const [slug, v] of [['aletsch', r.a], ['pizol', r.p]]) {
        const line = h('p', { class: 'why-cmp-line' });
        const bar = h('span', { class: `why-bar why-bar--${slug}` });
        bar.style.setProperty('--w', `${clamp(Math.abs(v) / max, 0.02, 1) * 100}%`);
        line.append(h('span', { class: 'why-cmp-name' }, slug === 'aletsch' ? 'Aletsch' : 'Pizol'), bar, h('span', { class: 'why-cmp-val num' }, r.unit === '%' ? `${fmt(v)} %` : `${signed(v)} mm`));
        row.append(line);
      }
      tbl.append(row);
    }
    requestAnimationFrame(() => requestAnimationFrame(() => tbl.classList.add('is-in')));
    return tbl;
  }

  // ---------- So liest du das
  function explain(view, slug = 'aletsch') {
    clearTyping();
    last = { mode: 'explain', view, slug };
    hooks.onExplain?.(view);
    const box = h('div', { class: 'panel-explain-box' });
    box.append(who('erklaerer', L('So liest du das', 'How to read this')));
    const key = `${view}:${slug}`;
    const g = GUIDE[key] || GUIDE[view];
    if (g) box.append(h('p', { class: 'say-text' }, L(...g)));
    const list = h('div', { class: 'faq' });
    for (const [q, a] of FAQ[key] || FAQ[view] || []) {
      const d = h('details', { class: 'faq-item' });
      d.append(h('summary', {}, L(...q)));
      const inner = h('div', { class: 'faq-body' });
      inner.append(h('p', {}, L(...a)));
      const more = h('button', { type: 'button', class: 'link-btn' }, L('Das Team fragen', 'Ask the team'));
      more.append(h('span', { class: 'ai-tag' }, 'KI'));
      more.addEventListener('click', () => hooks.ask({ q: L(...q), to: 'team', chart: view }));
      inner.append(more);
      d.append(inner);
      list.append(d);
    }
    box.append(list);
    const own = h('button', { type: 'button', class: 'btn btn--line btn--small' }, L('Eigene Frage zum Diagramm', 'Your own question about the chart'));
    own.append(h('span', { class: 'ai-tag' }, 'KI'));
    own.addEventListener('click', () => hooks.ask({ q: '', to: 'erklaerer', chart: view }));
    box.append(h('p', { class: 'panel-actions' }, null));
    box.lastChild.append(own);
    body.replaceChildren(box);
    open();
  }

  onLang(() => {
    if (!last) return;
    if (last.mode === 'idle') idle(last.step, { onChip: last.onChip, slug: last.slug });
    else if (last.mode === 'explain') explain(last.view, last.slug);
    else hooks.reanswer?.();
  });

  return { idle, answer, explain, close: () => root.classList.remove('is-open'), get narrow() { return narrow.matches; } };
}
