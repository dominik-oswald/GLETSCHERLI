// Kleine Helfer: Zahlenformat, SVG, Scroll-Fortschritt.

import { L } from './i18n.js';

const formats = new Map();
/** Zahlenformat der aktuellen Sprache mit fester Anzahl Nachkommastellen */
function nf(digits) {
  const locale = L('de-CH', 'en-GB');
  const key = `${locale}/${digits}`;
  if (!formats.has(key)) formats.set(key, new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }));
  return formats.get(key);
}

/** 32881234567 -> "32’881’234’567" (Schweizer Schreibweise), englisch "32,881,234,567" */
export const fmt = (n) => nf(0).format(Math.round(n));
export const fmt1 = (n) => nf(1).format(n);
/** Vorzeichen mit echtem Minus */
export const signed = (n, digits = 1) =>
  (n < 0 ? '−' : n > 0 ? '+' : '') + nf(digits).format(Math.abs(n));

/** Lesbare Länge: 1 Kante in m mit sinnvoller Genauigkeit */
export const fmtMeters = (m) => (m < 10 ? fmt1(m) : fmt(m)) + ' m';

/** Volumen in Worten für grosse Zahlen */
export function fmtVolume(m3) {
  if (m3 >= 1e9) return `${fmt1(m3 / 1e9)} ${L('Milliarden', 'billion')} m³`;
  if (m3 >= 1e6) return `${fmt1(m3 / 1e6)} ${L('Millionen', 'million')} m³`;
  return `${fmt(m3)} m³`;
}

export function fmtDuration(s) {
  // Dativ: «in einem Jahr», «in einer Woche», «in 3 Tagen»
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

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Quellenliste als <li>, Beschriftung in der aktuellen Sprache */
export const sourceItems = (list) => list
  .map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener">${L(s.label, s.labelEn || s.label)}</a></li>`).join('');

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SVGNS = 'http://www.w3.org/2000/svg';
/** svgEl('rect', {x: 1}, parent) */
export function svgEl(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (parent) parent.appendChild(el);
  return el;
}

// ---------- Scroll-Fortschritt pro Kapitel (0 = Kapitel beginnt, 1 = Bühne wird losgelassen)
const watchers = [];
let ticking = false;

export function onScrollProgress(section, fn) {
  watchers.push({ section, fn, last: -1 });
  requestUpdate();
}

function update() {
  ticking = false;
  const vh = window.innerHeight;
  for (const w of watchers) {
    const r = w.section.getBoundingClientRect();
    if (r.bottom < -vh || r.top > 2 * vh) continue; // weit weg, nichts tun
    const travel = r.height - vh;
    const p = travel > 0 ? clamp(-r.top / travel) : clamp((vh - r.top) / vh);
    if (Math.abs(p - w.last) > 0.0005) {
      w.last = p;
      w.fn(p);
    }
  }
}
function requestUpdate() {
  if (!ticking) { ticking = true; requestAnimationFrame(update); }
}
window.addEventListener('scroll', requestUpdate, { passive: true });
window.addEventListener('resize', () => { watchers.forEach((w) => (w.last = -1)); requestUpdate(); });
