// Kleine Helfer: Zahlenformat, SVG und DOM, Bewegung. Zusammengeführt aus V2 und V3.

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
