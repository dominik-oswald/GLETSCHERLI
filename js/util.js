// Kleine Helfer: Zahlenformat, SVG und DOM, Bewegung, Scroll-Fortschritt. Aus V2, V3 und V5.

import { L } from './i18n.js';

const formats = new Map();
function nf(digits) {
  const locale = L('de-CH', 'en-GB');
  const key = `${locale}/${digits}`;
  if (!formats.has(key)) formats.set(key, new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }));
  return formats.get(key);
}

/** 2866 -> "2’866" (de-CH) / "2,866" (en-GB) */
export const fmt = (n, digits = 0) => nf(digits).format(digits ? n : Math.round(n));
/** Vorzeichen mit echtem Minus: −2’866 / +1’030 */
export const signed = (n, digits = 0) => {
  const v = digits ? Number(n.toFixed(digits)) : Math.round(n);
  return (v < 0 ? '−' : v > 0 ? '+' : '') + nf(digits).format(Math.abs(v));
};
/** Meter mit einer Stelle unter 10, sonst ganz: 5.3 m, 126 m */
export const fmtMeters = (m) => `${m < 10 ? fmt(m, 1) : fmt(m)} m`;

/** '2005-09-15' -> '15.9.2005' (de) / '15 Sep 2005' (en); ungenaue Daten nur mit Jahr */
export function fmtDate(iso, exact = true) {
  if (!exact) return iso.slice(0, 4);
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return d.toLocaleDateString(L('de-CH', 'en-GB'), { day: 'numeric', month: L('numeric', 'short'), year: 'numeric' });
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Farbe einer CSS-Variable als [r, g, b] von 0 bis 1 (für WebGL). Der Browser löst die Farbe auf, auch
 *  color-mix() oder Namen. */
export function cssRgb(name) {
  const el = document.createElement('i');
  el.style.cssText = `position:absolute;visibility:hidden;color:var(${name})`;
  document.body.append(el);
  const m = getComputedStyle(el).color.match(/[\d.]+/g) || ['0', '0', '0'];
  el.remove();
  return m.slice(0, 3).map((v) => Number(v) / 255);
}

const SVGNS = 'http://www.w3.org/2000/svg';
/** svgEl('rect', {x: 1}, parent) */
export function svgEl(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (parent) parent.appendChild(el);
  return el;
}
/** SVG-Text ohne innerHTML */
export function svgText(parent, attrs, text) {
  const t = svgEl('text', attrs, parent);
  t.textContent = text;
  return t;
}

/** Element mit Text (nie innerHTML für Daten) */
export function h(tag, attrs = {}, text) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text != null) el.textContent = text;
  return el;
}

/** Quellenliste als <li>, Beschriftung in der aktuellen Sprache (feste Daten aus config.js) */
export const sourceItems = (list) => list
  .map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener">${L(s.label, s.labelEn || s.label)}</a></li>`).join('');

/** '**Fett.** Text' → Absätze mit <strong>, ohne innerHTML */
export function paragraphs(text) {
  return text.split(/\n{2,}/).map((para) => {
    const p = h('p');
    para.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
      if (part.startsWith('**')) p.append(h('strong', {}, part.slice(2, -2)));
      else if (part) p.append(document.createTextNode(part));
    });
    return p;
  });
}

/** Volumen in Worten: unter 1 m³ in Litern, grosse Zahlen in Millionen/Milliarden */
export function fmtVolume(m3) {
  if (m3 >= 1e9) return `${fmt(m3 / 1e9, 1)} ${L('Milliarden', 'billion')} m³`;
  if (m3 >= 1e6) return `${fmt(m3 / 1e6, 1)} ${L('Millionen', 'million')} m³`;
  if (m3 >= 10) return `${fmt(m3)} m³`;
  if (m3 >= 1) return `${fmt(m3, 1)} m³`;
  return `${fmt(m3 * 1000)} ${L('Liter', 'litres')}`;
}

/** Dauer im Dativ: «einem Jahr», «3 Tagen» (aus V2) */
export function fmtDuration(s) {
  const units = [
    [365.25 * 86400, L('einem Jahr', 'one year'), L('Jahren', 'years')],
    [30.44 * 86400, L('einem Monat', 'one month'), L('Monaten', 'months')],
    [7 * 86400, L('einer Woche', 'one week'), L('Wochen', 'weeks')],
    [86400, L('einem Tag', 'one day'), L('Tagen', 'days')],
    [3600, L('einer Stunde', 'one hour'), L('Stunden', 'hours')],
    [60, L('einer Minute', 'one minute'), L('Minuten', 'minutes')],
    [1, L('einer Sekunde', 'one second'), L('Sekunden', 'seconds')],
  ];
  for (const [size, one, many] of units) {
    if (s >= size * 0.999) {
      const v = Math.round(s / size);
      return v === 1 ? one : `${v} ${many}`;
    }
  }
  return L('einer Sekunde', 'one second');
}

// ---------- Scroll-Fortschritt pro Kapitel (aus V2): 0 = Kapitel beginnt, 1 = Bühne wird losgelassen
const watchers = [];
let ticking = false;

export function onScrollProgress(section, fn) {
  const w = { section, fn, last: -1 };
  watchers.push(w);
  requestUpdate();
  return () => { const i = watchers.indexOf(w); if (i >= 0) watchers.splice(i, 1); };
}
function update() {
  ticking = false;
  const vh = window.innerHeight;
  // erst alle Lagen lesen, dann zeichnen: sonst erzwingt jedes Kapitel ein neues Layout
  const due = [];
  for (const w of watchers) {
    const r = w.section.getBoundingClientRect();
    if (r.bottom < -vh || r.top > 2 * vh) continue;
    const travel = r.height - vh;
    const p = travel > 0 ? clamp(-r.top / travel) : clamp((vh - r.top) / vh);
    if (Math.abs(p - w.last) > 0.0005) { w.last = p; due.push([w, p]); }
  }
  for (const [w, p] of due) w.fn(p);
}
export function requestUpdate(force = false) {
  if (force) watchers.forEach((w) => (w.last = -1));
  if (!ticking) { ticking = true; requestAnimationFrame(update); }
}
window.addEventListener('scroll', () => requestUpdate(), { passive: true });
window.addEventListener('resize', () => requestUpdate(true));

/** Text in Wörter zerlegen, jedes Wort gleitet aus einer Maske (Tres Mares). Gibt das Element zurück. */
export function splitWords(el, text) {
  el.replaceChildren();
  el.classList.add('reveal');
  text.trim().split(/\s+/).forEach((w, i) => {
    const o = document.createElement('span'); o.className = 'w';
    const s = document.createElement('span'); s.textContent = w; s.style.setProperty('--i', i);
    o.append(s);
    el.append(o, document.createTextNode(' '));
  });
  return el;
}
