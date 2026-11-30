// Kleine Animationsmaschine für SVG-Attribute (x, y, width, height, cx, cy, r, x1 …).
// Eine einzige requestAnimationFrame-Schleife für alle Elemente, die nur läuft, solange sich
// etwas bewegt. Farben und Deckkraft laufen über CSS-Übergänge (siehe .m in style.css).
//
//   animate(rect, { x: 10, height: 40 }, { dur: 700, delay: 30 });

import { prefersReducedMotion } from './util.js';

const active = new Map(); // Element -> { from, to, t0, dur, ease }
let raf = 0;

export const ease = {
  out: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t) => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};

const read = (el, k) => {
  const v = parseFloat(el.getAttribute(k));
  return Number.isFinite(v) ? v : 0;
};

/** Zu den Zielwerten animieren. Läuft schon eine Animation, startet die neue an der aktuellen Stelle. */
export function animate(el, to, { dur = 700, delay = 0, easing = ease.out } = {}) {
  if (!el) return;
  if (dur <= 0 || prefersReducedMotion()) {
    active.delete(el);
    for (const [k, v] of Object.entries(to)) el.setAttribute(k, v);
    return;
  }
  const from = {};
  for (const k of Object.keys(to)) from[k] = read(el, k);
  active.set(el, { from, to, t0: performance.now() + delay, dur, easing });
  if (!raf) raf = requestAnimationFrame(tick);
}

/** Sofort setzen und laufende Animation abbrechen */
export function place(el, attrs) {
  active.delete(el);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
}

function tick(now) {
  for (const [el, a] of active) {
    const t = (now - a.t0) / a.dur;
    if (t < 0) continue;
    const e = a.easing(Math.min(1, t));
    for (const k in a.to) {
      const v = a.from[k] + (a.to[k] - a.from[k]) * e;
      el.setAttribute(k, v.toFixed(2));
    }
    if (t >= 1) active.delete(el);
  }
  raf = active.size ? requestAnimationFrame(tick) : 0;
}

/** Einen Wert von 0 bis 1 laufen lassen und bei jedem Bild fn(t) aufrufen (z. B. Achsen neu skalieren) */
export function tweenValue(fn, { dur = 800, easing = ease.inOut } = {}) {
  if (prefersReducedMotion()) { fn(1); return () => {}; }
  const t0 = performance.now();
  let id = 0, stopped = false;
  const step = (now) => {
    if (stopped) return;
    const t = Math.min(1, (now - t0) / dur);
    fn(easing(t));
    if (t < 1) id = requestAnimationFrame(step);
  };
  id = requestAnimationFrame(step);
  return () => { stopped = true; cancelAnimationFrame(id); };
}

/** Zahl im Text hochzählen (z. B. Summen unter den Diagrammen) */
export function countTo(el, to, format, { dur = 900 } = {}) {
  const from = parseFloat(el.dataset.v ?? '0') || 0;
  el.dataset.v = String(to);
  if (prefersReducedMotion()) { el.textContent = format(to); return; }
  const t0 = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    el.textContent = format(from + (to - from) * ease.out(t));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
