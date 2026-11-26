// Sprache: Deutsch (Standard) oder Englisch, umschaltbar ohne Neuladen.
//
// So funktioniert es:
// - Feste Texte stehen auf Deutsch in index.html und tragen data-i18n="schlüssel".
//   Das Englisch dazu steht in js/en.js.
// - Texte, die im Script entstehen, stehen dort nebeneinander: L('Deutsch', 'English').
// - Wer solche Texte zeichnet, meldet sich mit onLang(fn) an und zeichnet nach dem Wechsel neu.

import { EN } from './en.js';

const STORE = 'gletscherli-lang';
const LANGS = ['de', 'en'];

function initialLang() {
  // ?lang=en im Link geht vor, dann die letzte Wahl, sonst Deutsch
  const fromUrl = new URLSearchParams(window.location.search).get('lang');
  if (LANGS.includes(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem(STORE);
    if (LANGS.includes(saved)) return saved;
  } catch { /* privates Fenster ohne Speicher */ }
  return 'de';
}

let lang = initialLang();
const listeners = [];

export const getLang = () => lang;
/** L('Deutsch', 'English') */
export const L = (de, en) => (lang === 'en' ? en : de);
/** fn wird nach jedem Sprachwechsel aufgerufen */
export function onLang(fn) { listeners.push(fn); }

// Gletschernamen aus den Daten, auf Englisch
const NAMES_EN = {
  'Grosser Aletschgletscher': 'Great Aletsch Glacier',
  Griesgletscher: 'Gries Glacier',
  Silvrettagletscher: 'Silvretta Glacier',
};
export const glacierName = (name) => L(name, NAMES_EN[name] || name);

// ---------- Feste Texte aus index.html
const original = new Map(); // Element -> deutsches Original

function applyStatic() {
  document.documentElement.lang = L('de-CH', 'en');
  for (const el of document.querySelectorAll('[data-i18n]')) {
    if (!original.has(el)) original.set(el, el.innerHTML);
    el.innerHTML = lang === 'en' ? EN[el.dataset.i18n] ?? original.get(el) : original.get(el);
  }
  // data-i18n-attr="aria-label:schlüssel; placeholder:schlüssel"
  for (const el of document.querySelectorAll('[data-i18n-attr]')) {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':').map((s) => s.trim());
      const keep = `data-de-${attr}`;
      if (!el.hasAttribute(keep)) el.setAttribute(keep, el.getAttribute(attr));
      el.setAttribute(attr, lang === 'en' ? EN[key] ?? el.getAttribute(keep) : el.getAttribute(keep));
    }
  }
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
}

function setLang(next) {
  if (next === lang || !LANGS.includes(next)) return;
  // Englische und deutsche Texte sind verschieden lang: dieselbe Stelle im Bild behalten
  const anchor = [...document.querySelectorAll('main > section, footer')].find((s) => s.getBoundingClientRect().bottom > 100);
  const before = anchor?.getBoundingClientRect().top;

  lang = next;
  try { localStorage.setItem(STORE, lang); } catch { /* ohne Speicher gilt die Wahl bis zum Neuladen */ }
  const url = new URL(window.location.href);
  if (url.searchParams.has('lang')) {
    url.searchParams.set('lang', lang);
    history.replaceState(null, '', url);
  }
  applyStatic();
  for (const fn of listeners) fn(lang);

  if (anchor && window.scrollY > 0) {
    window.scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: 'instant' });
  }
}

/** Einmal beim Start, bevor die Kapitel zeichnen */
export function initLang() {
  applyStatic();
  for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => setLang(b.dataset.lang));
}
