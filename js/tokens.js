// Colour tokens for the 3D scene, read from css/tokens.css, plus the theme switch.
// Materials register their colour with bind(); when the theme changes, every
// bound colour is updated in place, so nothing has to be rebuilt.
const NAMES = ['bg', 'plate', 'grid', 'outline', 'mount', 'ink-mute', 'primary', 'accent'];
const camel = s => s.replace(/-(\w)/g, (_, c) => c.toUpperCase());

export const C = {};
NAMES.forEach(n => { C[camel(n)] = new THREE.Color(); });

const bound = [];   // [THREE.Color, tokenKey]
export function bind(color, key) { bound.push([color, key]); color.copy(C[key]); return color; }
export function unbind(colors) {
  const set = new Set(colors);
  for (let i = bound.length - 1; i >= 0; i--) if (set.has(bound[i][0])) bound.splice(i, 1);
}

function read() {
  const css = getComputedStyle(document.documentElement);
  NAMES.forEach(n => C[camel(n)].set(css.getPropertyValue('--c-' + n).trim()));
  bound.forEach(([color, key]) => color.copy(C[key]));
}
read();

// ---------- Theme ----------
const KEY = 'gletscherli-theme';
const listeners = [];
export function onTheme(fn) { listeners.push(fn); }
export function theme() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
export function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem(KEY, t); } catch (e) { /* storage blocked: theme still applies */ }
  read();
  listeners.forEach(fn => fn(t));
}
// initial theme: saved choice, else the system setting
(() => {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  const t = saved || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  document.documentElement.dataset.theme = t;
  read();
})();

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
