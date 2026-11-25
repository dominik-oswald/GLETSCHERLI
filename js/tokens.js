// Colour tokens for the 3D scene, read from css/tokens.css, plus the theme
// switch and the admin panel's colour overrides (per theme, saved per browser).
// Materials register their colour with bind(); whenever tokens change, every
// bound colour is updated in place, so nothing has to be rebuilt.
export const SCENE_TOKENS = ['bg', 'plate', 'grid', 'outline', 'map-paper', 'map-ink', 'mount', 'glacier', 'ink-mute', 'primary', 'accent', 'ramp-old', 'ramp-new'];
// Tokens the admin panel offers (scene + page)
export const EDITABLE = ['primary', 'accent', 'ramp-old', 'ramp-new', 'glacier', 'mount', 'bg', 'plate', 'map-paper', 'map-ink', 'grid', 'outline', 'surface', 'line', 'ink', 'ink-mute'];

const camel = s => s.replace(/-(\w)/g, (_, c) => c.toUpperCase());
export const C = {};
SCENE_TOKENS.forEach(n => { C[camel(n)] = new THREE.Color(); });

const bound = [];   // [THREE.Color, tokenKey]
export function bind(color, key) { bound.push([color, key]); color.copy(C[key]); return color; }
export function unbind(colors) {
  const set = new Set(colors);
  for (let i = bound.length - 1; i >= 0; i--) if (set.has(bound[i][0])) bound.splice(i, 1);
}

const root = document.documentElement;
const listeners = [];
// called on theme switch and colour edits; returns a function that unsubscribes
export function onTheme(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }
function read() {
  const css = getComputedStyle(root);
  SCENE_TOKENS.forEach(n => C[camel(n)].set(css.getPropertyValue('--c-' + n).trim()));
  bound.forEach(([color, key]) => color.copy(C[key]));
  listeners.forEach(fn => fn(theme()));
}

// ---------- Storage (fails quietly when blocked) ----------
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
export { store };

// ---------- Colour overrides from the admin panel ----------
const OVR = 'gletscherli-colors';
let overrides = store.get(OVR) || { dark: {}, light: {} };
function applyOverrides() {
  EDITABLE.forEach(n => root.style.removeProperty('--c-' + n));
  Object.entries(overrides[theme()] || {}).forEach(([n, v]) => root.style.setProperty('--c-' + n, v));
}
export function tokenValue(name) { return getComputedStyle(root).getPropertyValue('--c-' + name).trim(); }
export function setColor(name, value) {
  (overrides[theme()] ||= {})[name] = value;
  store.set(OVR, overrides);
  root.style.setProperty('--c-' + name, value);
  read();
}
export function resetColors() {
  overrides = { dark: {}, light: {} };
  store.del(OVR);
  applyOverrides(); read();
}
export function colorOverrides() { return overrides; }

// ---------- Theme ----------
const KEY = 'gletscherli-theme';
export function theme() { return root.dataset.theme === 'light' ? 'light' : 'dark'; }
export function setTheme(t) {
  root.dataset.theme = t;
  try { localStorage.setItem(KEY, t); } catch (e) {}
  applyOverrides(); read();
}
// initial theme: saved choice, else the system setting (index.html sets it before paint too)
(() => {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  root.dataset.theme = saved || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  applyOverrides(); read();
})();

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
