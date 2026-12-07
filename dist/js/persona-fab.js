// Sticky-Icon unten links (V9): Statt Sprecher-Badges in jeder Bühne (V8) steht nur noch das Persona-Icon des
// gewählten Gletschers unten links. Ein Klick öffnet eine Sprechblase mit dem Zitat zum Abschnitt, der gerade in
// der Bildmitte steht: Übersicht → personaLine, Kapitel → voice() (js/personas.js). Wechselt der Abschnitt bei
// offener Blase, wechselt das Zitat mit. Schliessen per Klick daneben, × oder ESC.

import { L } from './i18n.js';
import { h } from './util.js';
import { NAME, ROLE } from './data.js';
import { personaIcon, personaLine, voice } from './personas.js';

export function createFab(data) {
  const wrap = h('div', { class: 'pfab', hidden: '' });
  const btn = h('button', { type: 'button', class: 'pfab-btn', 'aria-expanded': 'false', 'aria-controls': 'pfab-bubble' });
  const bubble = h('div', { class: 'persona-bubble', id: 'pfab-bubble', role: 'status', hidden: '' });
  const who = h('p', { class: 'pb-who' });
  const quote = h('p', { class: 'pb-quote' });
  const x = h('button', { type: 'button', class: 'pb-x', 'aria-label': 'Schliessen' }, '×');
  bubble.append(who, quote, x);
  wrap.append(btn, bubble);
  document.body.append(wrap);

  let slug = null, section = 'intro', open = false;

  function quoteOf() {
    if (!slug) return '';
    return section === 'intro' || !section ? personaLine(data, slug) : voice(data, slug, section) || personaLine(data, slug);
  }
  function paint() {
    if (!slug) return;
    btn.innerHTML = personaIcon(slug);
    btn.setAttribute('aria-label', L(`Was sagt der ${NAME[slug]} dazu?`, `What does the ${NAME[slug]} say?`));
    who.replaceChildren(h('b', {}, NAME[slug]), document.createTextNode(` · ${ROLE[slug]()}`));
    const q = `«${quoteOf()}»`;
    if (quote.textContent !== q) {
      quote.textContent = q;
      if (open) { bubble.classList.remove('is-swap'); void bubble.offsetWidth; bubble.classList.add('is-swap'); }
    }
    x.setAttribute('aria-label', L('Schliessen', 'Close'));
  }
  function setOpen(on) {
    open = on;
    bubble.hidden = !on;
    btn.setAttribute('aria-expanded', String(on));
    wrap.classList.toggle('is-open', on);
  }
  btn.addEventListener('click', () => { paint(); setOpen(!open); });
  x.addEventListener('click', () => { setOpen(false); btn.focus(); });
  document.addEventListener('pointerdown', (e) => { if (open && !e.target.closest('.pfab')) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (open && e.key === 'Escape') { setOpen(false); btn.focus(); } });

  return {
    setGlacier(s) { slug = s; section = 'intro'; setOpen(false); paint(); },
    setSection(key) { if (key && key !== section) { section = key; paint(); } },
    show(on) {
      const v = !!on && !!slug;
      if (wrap.hidden === !v) return;
      wrap.hidden = !v;
      if (!v) setOpen(false);
    },
    repaint: paint,
  };
}
