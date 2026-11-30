// Kleine Helfer: Zahlenformat, SVG, Bewegung. Übernommen aus V2 (js/util.js), gekürzt.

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
export const signed = (n, digits = 0) => (n < 0 ? '−' : n > 0 ? '+' : '') + nf(digits).format(Math.abs(digits ? n : Math.round(n)));

/** '2005-09-15' -> '15.9.2005' (de) / '15 Sep 2005' (en); ungenaue Daten nur mit Jahr */
export function fmtDate(iso, exact = true) {
  if (!exact) return iso.slice(0, 4);
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return d.toLocaleDateString(L('de-CH', 'en-GB'), { day: 'numeric', month: L('numeric', 'short'), year: 'numeric' });
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SVGNS = 'http://www.w3.org/2000/svg';
/** svgEl('rect', {x: 1}, parent) */
export function svgEl(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (parent) parent.appendChild(el);
  return el;
}

/** Element mit Text (nie innerHTML für Daten) */
export function h(tag, attrs = {}, text) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text != null) el.textContent = text;
  return el;
}
